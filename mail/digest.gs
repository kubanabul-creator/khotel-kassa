/**
 * Почта отеля → сводка для отчёта K Hotel (блок «Почта отеля», виден только владельцу).
 *
 * Скрипт привязан к Google-таблице «Почта отеля — сводка» в аккаунте khotel.bishkek@gmail.com.
 * Права: почта ТОЛЬКО НА ЧТЕНИЕ (gmail.readonly) и только эта таблица (spreadsheets.currentonly).
 * Ничего не отправляет, не удаляет, не помечает прочитанным.
 *
 * В таблицу попадает только суть: номера карт, CVV, коды, пароли, ссылки и адреса внутри текста вырезаются.
 * Тексты писем не сохраняются. Раз в час (setup() включает запуск) лист «digest» перезаписывается целиком:
 * колонки kind | id | data (JSON). Загрузчик портала забирает лист в базу, где его читает только владелец.
 */

const CFG = {
  HOTEL: ['khotel.bishkek@gmail.com'],   // адреса отеля: письма от них = ответ отеля
  DAYS: 14,                              // переписки за сколько дней смотреть
  MAX_THREADS: 500,
  SHEET: 'digest'
};

// Каналы и их настоящие домены. Поддомены подходят (guest.booking.com → Booking).
// Местных агентов допишите в AGENTS: 'Название': ['домен.kg'].
const CHANNELS = {
  'Exely': ['exely.com', 'travelline.ru', 'travelline.pro'],
  'ETG/Островок': ['ostrovok.ru', 'emergingtravel.com', 'ratehawk.com', 'zenhotels.com'],
  'Booking': ['booking.com'],
  'Agoda': ['agoda.com', 'agoda-messaging.com', 'agoda.net'],
  'Expedia': ['expedia.com', 'expediapartnercentral.com', 'expediagroup.com', 'hotels.com'],
  'Trip.com': ['trip.com', 'ctrip.com'],
  'Airbnb': ['airbnb.com'],
  '2ГИС': ['2gis.ru', '2gis.com', '2gis.kg'],
  'Google': ['google.com'],
  'Tripadvisor': ['tripadvisor.com', 'tripadvisor.ru']
};
const AGENTS = {
  // 'Агентство Пример': ['example.kg'],
};
// Слова-бренды: если они есть в домене или имени отправителя, а домен не из списка — письмо подозрительное.
const BRANDS = ['booking', 'agoda', 'expedia', 'exely', 'ostrovok', 'ratehawk', 'airbnb', 'tripadvisor', 'travelline'];
const FREE_MAIL = ['gmail.com', 'mail.ru', 'yandex.ru', 'ya.ru', 'inbox.ru', 'list.ru', 'bk.ru', 'outlook.com', 'hotmail.com', 'icloud.com', 'yahoo.com'];

/* ---------- запуск ---------- */

function setup() {
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === 'run') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('run').timeBased().everyHours(1).create();
  run();
}

function run() {
  const now = Date.now(), H24 = now - 24 * 3600e3, D7 = now - 7 * 24 * 3600e3;
  const known = knownDomains();
  const counts = {};            // '24h|Booking' → {new, cancel, modify}
  const promo = {h24: 0, d7: 0};
  const waiting = [], suspicious = [];
  let seen = 0, pageToken;

  do {
    const page = Gmail.Users.Threads.list('me', {q: 'newer_than:' + CFG.DAYS + 'd', maxResults: 100, pageToken});
    pageToken = page.nextPageToken;
    (page.threads || []).forEach((t) => {
      if (seen >= CFG.MAX_THREADS) return;
      seen++;
      const th = Gmail.Users.Threads.get('me', t.id, {format: 'full'});
      const msgs = (th.messages || []).map(parseMsg).sort((a, b) => a.at - b.at);
      if (!msgs.length) return;

      // рассылки: только счётчик
      msgs.forEach((m) => {
        if (m.promo && !m.fromHotel) { if (m.at >= D7) promo.d7++; if (m.at >= H24) promo.h24++; }
      });
      if (msgs.every((m) => m.promo || m.fromHotel)) return;

      // брони, отмены, изменения
      msgs.forEach((m) => {
        if (m.fromHotel || m.promo || m.at < D7) return;
        const ev = bookingEvent(m, known);
        if (!ev) return;
        ['7d', '24h'].forEach((p) => {
          if (p === '24h' && m.at < H24) return;
          const k = p + '|' + ev.channel;
          counts[k] = counts[k] || {period: p, channel: ev.channel, new: 0, cancel: 0, modify: 0};
          counts[k][ev.type]++;
        });
      });

      // подозрительные письма
      msgs.forEach((m) => {
        if (m.fromHotel || m.at < D7) return;
        const why = suspicion(m, known);
        if (why.length) suspicious.push({id: m.id, at: iso(m.at), from_name: m.fromName, from_addr: m.from, reasons: why, gist: gist(m)});
      });

      // ждёт ответа отеля?
      const item = needsReply(msgs, known);
      if (item) waiting.push(Object.assign({id: t.id}, item));
    });
  } while (pageToken && seen < CFG.MAX_THREADS);

  const rows = [['kind', 'id', 'data']];
  rows.push(['meta', 'meta', JSON.stringify({updated_at: iso(now), threads: seen, days: CFG.DAYS, promo_24h: promo.h24, promo_7d: promo.d7})]);
  Object.keys(counts).forEach((k) => rows.push(['sum', k, JSON.stringify(counts[k])]));
  waiting.forEach((w) => rows.push(['wait', w.id, JSON.stringify(w)]));
  suspicious.forEach((s) => rows.push(['sus', s.id, JSON.stringify(s)]));

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(CFG.SHEET) || ss.insertSheet(CFG.SHEET);
  sh.clearContents();
  sh.getRange(1, 1, rows.length, 3).setValues(rows);
}

/* ---------- разбор письма ---------- */

function parseMsg(m) {
  const h = {};
  (m.payload.headers || []).forEach((x) => { h[x.name.toLowerCase()] = x.value; });
  const fromRaw = h['from'] || '', replyRaw = h['reply-to'] || '';
  const from = addrOf(fromRaw), labels = m.labelIds || [];
  return {
    id: m.id, at: +m.internalDate, labels,
    from, fromName: nameOf(fromRaw), domain: domainOf(from),
    replyDomain: replyRaw ? domainOf(addrOf(replyRaw)) : '',
    subject: h['subject'] || '', snippet: decodeEntities(m.snippet || ''),
    body: bodyText(m.payload),
    fromHotel: labels.indexOf('SENT') >= 0 || CFG.HOTEL.indexOf(from) >= 0,
    promo: labels.indexOf('CATEGORY_PROMOTIONS') >= 0 || labels.indexOf('SPAM') >= 0,
    noreply: /no-?reply|do-?not-?reply|notification|mailer-daemon|postmaster|news(letter)?@/i.test(from),
    hasAttach: hasAttachment(m.payload)
  };
}

function needsReply(msgs, known) {
  // последнее письмо отеля в переписке и внешние письма после него
  let lastHotel = null;
  msgs.forEach((m) => { if (m.fromHotel) lastHotel = m; });
  const ext = msgs.filter((m) => !m.fromHotel && !m.promo);
  if (!ext.length) return null;
  const pending = ext.filter((m) => !lastHotel || m.at > lastHotel.at);
  const base = pending.length ? pending[0] : ext[ext.length - 1];
  const cat = category(base, known);
  if (!cat) return null;
  const replied = !pending.length;
  return {
    since: iso(base.at), from_name: base.fromName, from_addr: base.from, channel: channelOf(base.domain, known) || '',
    category: cat, gist: gist(base),
    status: cat === 'Отзыв' ? 'ответ на площадке' : (replied ? 'ответили' : 'ждёт ответа'),
    replied_at: replied && lastHotel ? iso(lastHotel.at) : null,
    count: pending.length || 0,
    suspicious: suspicion(base, known).length > 0
  };
}

function category(m, known) {
  const t = (m.subject + ' ' + m.snippet).toLowerCase(), ch = channelOf(m.domain, known);
  if ((ch === '2ГИС' || ch === 'Google' || ch === 'Tripadvisor' || ch === 'Booking') && /отзыв|review|оцен|rating/.test(t)) return 'Отзыв';
  if (/запрашивает доступ|запрос доступа|requests? access|access request|хочет получить доступ/.test(t)) return 'Запрос доступа к файлу';
  if (/подпис|договор|contract|sign(ature)?\b|docusign|акт /.test(t)) return 'Документы на подпись';
  if (/оплат|сч[её]т|invoice|payment|сверк|reconcil|задолж|долг|предоплат|deposit/.test(t)) return 'Оплата и сверка';
  if (/guest\.booking\.com$|agoda-messaging|airbnb\.com$|expedia/.test(m.domain) && /сообщени|message|вопрос|question|request/.test(t)) return 'Вопрос гостя';
  if (/подтверд|confirm|запрос.{0,20}(брон|номер|мест)|availability|наличи|group request|групп/.test(t) && !m.noreply) return 'Подтверждение брони';
  if (FREE_MAIL.indexOf(m.domain) >= 0 && /\?|вопрос|подскаж|можно ли|сколько|how|price|цена|стоимост/.test(t)) return 'Вопрос гостя';
  if (!m.noreply && !ch) return 'Другое';
  return null;
}

function bookingEvent(m, known) {
  const ch = channelOf(m.domain, known);
  if (!ch || ch === '2ГИС' || ch === 'Google' || ch === 'Tripadvisor') return null;
  const t = (m.subject + ' ' + m.snippet).toLowerCase();
  if (/отмен|cancel/.test(t)) return {channel: ch, type: 'cancel'};
  if (/измен|modif|change|amend/.test(t)) return {channel: ch, type: 'modify'};
  if (/нов(ое|ая|ый) (брон|заказ|reservation)|new (booking|reservation)|бронирование подтвержд|booking confirm|reservation confirm|подтверждение брон|новое бронирование/.test(t)) return {channel: ch, type: 'new'};
  return null;
}

function suspicion(m, known) {
  const why = [], ch = channelOf(m.domain, known), d = m.domain;
  const label = d.split('.').slice(-2, -1)[0] || '';
  const norm = (x) => x.toLowerCase().replace(/0/g, 'o').replace(/[1!|]/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/[^a-z]/g, '');
  const brandInName = BRANDS.find((b) => m.fromName.toLowerCase().indexOf(b) >= 0);
  const brandInDomain = BRANDS.find((b) => norm(label).indexOf(b) >= 0 || norm(d).indexOf(b) >= 0);
  if (!ch) {
    if (brandInDomain) why.push('домен похож на партнёра, но не настоящий: ' + d);
    else {
      const near = known.find((k) => { const kl = k.split('.')[0]; return kl.length >= 5 && lev(norm(label), kl) > 0 && lev(norm(label), kl) <= 2; });
      if (near) why.push('домен похож на ' + near + ': ' + d);
    }
    if (brandInName && !brandInDomain) why.push('в имени «' + m.fromName + '», а пишет с ' + d);
  }
  if (ch && m.replyDomain && !channelOf(m.replyDomain, known) && FREE_MAIL.indexOf(m.replyDomain) < 0 && m.replyDomain !== d)
    why.push('ответ уходит на другой домен: ' + m.replyDomain);
  if (hasCard(m.subject + ' ' + m.snippet + ' ' + m.body)) why.push('в письме данные банковской карты');
  return why;
}

/* ---------- очистка текста ---------- */

function gist(m) {
  const s = clean(m.subject), sn = clean(m.snippet);
  return (s + (sn && sn !== s ? ' — ' + sn : '')).slice(0, 220) + (m.hasAttach ? ' [есть вложение]' : '');
}

function clean(s) {
  return String(s || '')
    .replace(/https?:\/\/\S+|www\.\S+/gi, '[ссылка]')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[адрес]')
    .replace(/(?:\d[ \-]?){13,19}/g, '[номер скрыт]')
    .replace(/(^|[^A-Za-zА-Яа-яЁё])(cvv2?|cvc2?|код[а-я]*|code|pin|пин|пароль|password|otp|смс-код)\s*[:№#\-–]?\s*\S+/gi, '$1$2 [скрыто]')
    .replace(/\s+/g, ' ').trim();
}

function hasCard(text) {
  if (/\b(cvv2?|cvc2?)\b|card number|номер карты|данные карты|срок действия карты|card holder|cardholder|virtual card|виртуальн\w* карт/i.test(text)) return true;
  const re = /(?:\d[ \-]?){13,19}/g; let x;
  while ((x = re.exec(text))) { if (luhn(x[0].replace(/\D/g, ''))) return true; }
  return false;
}

function luhn(n) {
  if (n.length < 13 || n.length > 19) return false;
  let s = 0, alt = false;
  for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; }
  return s % 10 === 0;
}

/* ---------- помощники ---------- */

function knownDomains() {
  const out = [];
  [CHANNELS, AGENTS].forEach((o) => Object.keys(o).forEach((k) => o[k].forEach((d) => out.push(d))));
  return out;
}
function channelOf(domain, known) {
  if (!domain) return null;
  const all = Object.assign({}, CHANNELS, AGENTS);
  for (const k in all) if (all[k].some((d) => domain === d || domain.endsWith('.' + d))) return k;
  return null;
}
function addrOf(v) { const m = String(v).match(/<([^>]+)>/); return (m ? m[1] : String(v)).trim().toLowerCase(); }
function nameOf(v) { const m = String(v).match(/^\s*"?([^"<]*?)"?\s*</); return m ? m[1].trim() : ''; }
function domainOf(a) { return (String(a).split('@')[1] || '').toLowerCase().replace(/[>\s]/g, ''); }
function iso(ms) { return new Date(ms).toISOString(); }
function decodeEntities(s) { return s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'); }
function hasAttachment(p) { if (!p) return false; if (p.filename && p.body && p.body.attachmentId) return true; return (p.parts || []).some(hasAttachment); }

function bodyText(payload) {
  let plain = '', html = '';
  (function walk(p) {
    if (!p) return;
    if (p.body && p.body.data) {
      const txt = Utilities.newBlob(Utilities.base64DecodeWebSafe(p.body.data)).getDataAsString();
      if (p.mimeType === 'text/plain') plain += txt + '\n';
      else if (p.mimeType === 'text/html') html += txt + '\n';
    }
    (p.parts || []).forEach(walk);
  })(payload);
  const t = plain || html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ');
  return decodeEntities(t).slice(0, 20000);
}

function lev(a, b) {
  const m = a.length, n = b.length, d = [];
  for (let i = 0; i <= m; i++) { d[i] = [i]; }
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
