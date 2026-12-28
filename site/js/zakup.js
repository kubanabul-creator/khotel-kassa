// Раздел «Закуп»: заявки отделов, список «Купить», чеки с фото, приёмка, обсуждение позиций, подотчёт и контроль.
// Данные — таблицы zakup_* (supabase/zakup.sql). Пишет сайт только через функции zakup_*, права проверяет база.
// Права: zakup — заявки и приёмка; zakup_buy — закупщик; zakup_ctrl — контроль и деньги; владелец — всё.
(() => {
  const api = window.kxZk; if (!api) return;
  const C = window.kxCan || {};
  const BUY = !!C.zakupBuy, CTRL = !!C.zakupCtrl, STAFF = !!C.zakupStaff;
  // Закупщик в работе: владелец видит его списки, но галочки, чек и кнопки закупщика — только у самого закупщика
  const BUYER = BUY && window.kxRole !== 'owner';
  const ME = api.me();
  const tab = document.getElementById('tab-zakup'), body = document.getElementById('zk-body'), nav = document.getElementById('zk-nav');
  if (!tab || !body || !nav) return;

  // ---------- Справочники ----------
  const DEPTS = [['kitchen', 'Кухня'], ['bar', 'Платный бар'], ['hk', 'Housekeeping'], ['tech', 'Техслужба'], ['office', 'Ресепшен и офис'], ['other', 'Другое']];
  const DN = new Map(DEPTS);
  const NEED = [['next', 'С ближайшей закупкой'], ['urgent', 'Срочно'], ['later', 'Не срочно']];
  const NN = new Map(NEED);
  const SVG = {
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19l8-8"/>',
    meat: '<ellipse cx="13" cy="10" rx="7" ry="5.5"/><path d="M8 14l-4 5M6.5 18.5l-2-1"/>',
    jar: '<rect x="6" y="7" width="12" height="14" rx="2.5"/><path d="M7.5 3.5h9V7h-9z"/><path d="M9 12h6"/>',
    bread: '<path d="M5 11a7 5 0 0 1 14 0v8H5z"/><path d="M9 11v3M12 10v4M15 11v3"/>',
    bottle: '<path d="M10 2.5h4V6l1.5 2.5V20a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 8.5 20V8.5L10 6z"/><path d="M8.5 12h7"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
    tool: '<path d="M13 4.5l6.5 6.5-2.5 2.5L10.5 7z"/><path d="M12 8.5l-8.5 8.5a1.8 1.8 0 0 0 2.5 2.5l8.5-8.5"/>',
    clip: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M9 10h6M9 14h6"/>',
    box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    cart: '<path d="M3 4h2.2l2.3 11h10.8l2-8H6.3"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
    send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>', list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6z"/>', receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    wallet: '<path d="M19 7V5.5A1.5 1.5 0 0 0 17.5 4H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6"/><path d="M16.5 14h.01"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-6"/>', alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    cam: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', truck: '<path d="M3 6h11v10H3zM14 9h4l3 3.5V16h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    hist: '<path d="M12 8v4l3 2"/><path d="M3.05 11a9 9 0 1 1 .5 4"/><path d="M3 4v5h5"/>', people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5A6.5 6.5 0 0 1 21.5 20"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>', coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.5 0-2.6.8-2.6 2s1.1 1.6 2.6 2 2.6.8 2.6 2-1.1 2-2.6 2c-1.1 0-2-.4-2.5-1.2M12 6.5v11"/>'
  };
  const GRP = {dairy: ['drop', 'var(--sky)', 'Молочное и яйца'], meat: ['meat', 'var(--red)', 'Мясо и птица'], veg: ['leaf', 'var(--green)', 'Овощи и зелень'],
    fruit: ['leaf', 'var(--orange)', 'Фрукты'], grocery: ['jar', 'var(--amber)', 'Бакалея'], bread: ['bread', 'var(--orange)', 'Хлеб'], drinks: ['bottle', 'var(--sky)', 'Напитки'],
    bar: ['bottle', 'var(--amber)', 'Платный бар'], hk: ['spark', 'var(--violet)', 'Хозтовары'], tech: ['tool', 'var(--blue)', 'Техника и ремонт'],
    office: ['clip', 'var(--grey)', 'Офис'], other: ['box', 'var(--grey)', 'Другое']};
  const ST = {new: ['Новая', 'info'], take: ['В работе', 'warn'], ask: ['Обсуждение', 'ask'], no: ['Не покупать', 'info'], none: ['Нет в наличии', 'bad'],
    bought: ['Куплено, ждёт приёмки', 'ok'], got: ['Получили', 'ok'], missing: ['Не пришло', 'bad'], wrong: ['Не тот товар', 'warn'], cancel: ['Отменено', 'info']};
  const OPEN = ['new', 'take', 'ask', 'none', 'missing', 'wrong'];
  const UNITS = ['шт', 'кг', 'л', 'пачка', 'упаковка', 'блок', 'коробка', 'банка', 'ведро', 'лоток', 'пучок', 'м'];

  // ---------- Помощники ----------
  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    if (attrs) Object.entries(attrs).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.setAttribute('style', v); else if (k === 'value') e.value = v; else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
    });
    kids.flat(9).forEach((c) => { if (c == null || c === false) return; e.append(c instanceof Node ? c : document.createTextNode(String(c))); });
    return e;
  };
  const ic = (name, cls) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'i' + (cls ? ' ' + cls : '')); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = SVG[name] || ''; return s; };
  const gIcon = (grp) => { const g = GRP[grp] || GRP.other; return h('span', {class: 'zk-gi', style: '--c:' + g[1], title: g[2]}, ic(g[0])); };
  const pill = (st) => h('span', {class: 'pill ' + (ST[st] || ST.new)[1]}, (ST[st] || ST.new)[0]);
  const num = (v) => { const n = Math.round(+v * 100) / 100; return Number.isInteger(n) ? String(n) : String(n).replace('.', ','); };
  const som = (v) => Math.round(+v || 0).toLocaleString('ru-RU').replace(/ | /g, ' ') + ' сом';
  const p2 = (n) => String(n).padStart(2, '0');
  const day = (iso) => { if (!iso) return ''; const d = new Date(iso); return p2(d.getDate()) + '.' + p2(d.getMonth() + 1); };
  const dayTime = (iso) => { if (!iso) return ''; const d = new Date(iso); return day(iso) + ', ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').trim();
  const short = (name) => String(name || '').split(',')[0].trim();
  const fail = (e) => { console.error(e); alert('Не получилось: ' + (e && e.message ? e.message : 'нет связи') + '.'); };
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('kx-zk-' + k) || 'null'); localStorage.setItem('kx-zk-' + k, JSON.stringify(v)); } catch (e) { return null; } return v; };
  const toast = (text) => { const t = h('div', {class: 'zk-toast', role: 'status'}, ic('check'), text); document.getElementById('app').append(t); setTimeout(() => t.remove(), 2600); };

  // ---------- Данные ----------
  let D = {products: [], requests: [], items: [], comments: [], receipts: [], money: [], settings: null, events: []};
  let status = 'loading', reqById = new Map(), prodById = new Map();
  const load = async () => {
    try {
      const money = BUY || CTRL;
      const [products, requests, items, comments, settings, events, receipts, mon] = await Promise.all([
        api.all('zakup_products', ['name']), api.all('zakup_requests', ['id']), api.all('zakup_items', ['id']), api.all('zakup_comments', ['id']),
        api.all('zakup_settings', ['org']), api.recent('zakup_events', 300),
        money ? api.all('zakup_receipts', ['id']) : [], money ? api.all('zakup_money', ['id']) : []]);
      D = {products, requests, items, comments, settings: settings[0] || null, events, receipts, money: mon};
      reqById = new Map(requests.map((r) => [r.id, r])); prodById = new Map(products.map((p) => [p.id, p]));
      items.forEach((i) => { i.req = reqById.get(i.request_id) || {}; i.prod = prodById.get(i.product_id) || null; });
      status = 'ok';
    } catch (e) { console.error(e); status = 'error'; }
    badges();
  };
  const run = async (fn, args, ok) => {
    try { await api.rpc(fn, args); } catch (e) { fail(e); return false; }
    await load(); render(); if (ok) toast(ok); return true;
  };

  // ---------- Расчёты ----------
  const myDepts = () => new Set(D.requests.filter((r) => r.author === ME.email).map((r) => r.dept));
  const estimate = (i) => { const p = i.prod ? (i.prod.last_price ?? i.prod.price) : null; return p != null ? p * (+i.qty) : null; };
  const toBuy = () => D.items.filter((i) => OPEN.includes(i.status));
  const toRecv = (all) => { const md = myDepts(); return D.items.filter((i) => i.status === 'bought' && (all || !md.size || md.has(i.req.dept))); };
  const balance = () => {
    const given = D.money.reduce((s, m) => s + (+m.amount), 0), spent = D.receipts.reduce((s, r) => s + (+r.total), 0);
    return {given, spent, left: given - spent, notHanded: D.receipts.filter((r) => !r.handed)};
  };
  const priceJump = (i) => (i.prod && i.prod.price && i.price != null && +i.price > +i.prod.price * 1.1) ? Math.round((i.price / i.prod.price - 1) * 100) : 0;
  const attention = () => {
    const out = [];
    D.items.forEach((i) => {
      if (i.status === 'ask') out.push([i, 'Обсуждение: ждут ответа', 'ask']);
      else if (i.status === 'wrong' || i.status === 'missing') out.push([i, ST[i.status][0] + (i.got_note ? ': ' + i.got_note : ''), 'bad']);
      else if (i.status === 'none') out.push([i, 'Нет в наличии — нужна замена или «не покупать»', 'bad']);
      else if (i.bought_at && Date.now() - new Date(i.bought_at) < 14 * 864e5 && priceJump(i)) out.push([i, 'Цена ' + som(i.price) + ' — дороже списка (' + som(i.prod.price) + ') на ' + priceJump(i) + '%', 'warn']);
    });
    return out;
  };

  // ---------- Значки на вкладке ----------
  const badges = () => {
    const nb = toBuy().filter((i) => i.status !== 'no').length, nr = toRecv(false).length, na = attention().length;
    const cnt = {buy: BUYER ? nb : 0, recv: nr, ctrl: na};
    nav.querySelectorAll('[data-zk]').forEach((b) => { const s = b.querySelector('.zk-cnt'); const n = cnt[b.dataset.zk] || 0; if (s) { s.textContent = n; s.hidden = !n; } });
    const total = CTRL ? na : BUYER ? nb : nr;
    const tb = document.getElementById('zk-badge'); if (tb) { tb.textContent = total; tb.hidden = !total; }
  };

  // ---------- Вкладки раздела ----------
  const VIEWS = [['ctrl', 'Контроль', 'chart', CTRL], ['buy', 'Купить', 'cart', BUY || CTRL], ['money', 'Деньги и чеки', 'wallet', BUY || CTRL],
    ['new', 'Новая заявка', 'plus', STAFF], ['mine', 'Мои заявки', 'list', STAFF], ['recv', 'Приёмка', 'inbox', STAFF], ['list', 'Список продуктов', 'box', BUY || CTRL]].filter((v) => v[3]);
  let view = store('view');
  if (!VIEWS.some((v) => v[0] === view)) view = VIEWS.length ? VIEWS[0][0] : null;
  const COLORS = {ctrl: 'var(--violet)', buy: 'var(--green)', money: 'var(--amber)', new: 'var(--blue)', mine: 'var(--sky)', recv: 'var(--orange)', list: 'var(--grey)'};
  nav.replaceChildren(...VIEWS.map(([id, label, icon]) => h('button', {type: 'button', 'data-zk': id, 'aria-pressed': String(id === view), onclick: () => { view = id; store('view', id); render(); }},
    h('span', {class: 'sni', style: '--c:' + COLORS[id]}, ic(icon)), label, h('span', {class: 'zk-cnt', hidden: true}))));

  // ---------- Ближайшая закупка ----------
  const tripBox = () => {
    const s = D.settings, box = h('div', {class: 'zk-trip'}, ic('truck'));
    if (s && s.next_trip) {
      const d = new Date(s.next_trip + 'T12:00:00'), past = d < new Date(new Date().toDateString());
      box.append(h('span', null, h('b', null, (past ? 'Последняя закупка была: ' : 'Ближайшая закупка: ') + WD[d.getDay()] + ', ' + day(d)), s.trip_note ? ' · ' + s.trip_note : ''));
      if (past) box.classList.add('old');
    } else box.append(h('span', null, 'Дата ближайшей закупки ещё не назначена.'));
    if (BUY || CTRL) box.append(h('button', {type: 'button', class: 'link', onclick: tripEdit}, 'Изменить'));
    return box;
  };
  const tripEdit = () => dialog('Ближайшая закупка', (dlg, close) => {
    const d = h('input', {type: 'date', value: (D.settings && D.settings.next_trip) || ''});
    const n = h('input', {type: 'text', placeholder: 'например: списки до 20:00 понедельника', value: (D.settings && D.settings.trip_note) || '', maxlength: 120});
    dlg.append(field('Дата поездки', d), field('Пояснение', n),
      h('div', {class: 'zk-act'}, h('button', {type: 'button', class: 'btn primary', onclick: async () => { if (await run('zakup_trip', {p_date: d.value || null, p_note: n.value}, 'Сохранено')) close(); }}, 'Сохранить')));
  });

  // ---------- Окно ----------
  const dialog = (title, build, cls) => {
    const d = h('dialog', {class: 'zk-dlg' + (cls ? ' ' + cls : '')});
    const close = () => { d.close(); d.remove(); };
    d.append(h('div', {class: 'zk-dh'}, h('h3', null, title), h('button', {type: 'button', class: 'zk-x', 'aria-label': 'Закрыть', onclick: close}, ic('x'))));
    const inner = h('div', {class: 'zk-db'}); d.append(inner);
    build(inner, close);
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    document.getElementById('app').append(d); d.showModal();
    return {d, close};
  };
  const field = (label, el, hint) => h('label', {class: 'zk-f'}, h('span', null, label), el, hint ? h('small', null, hint) : null);
  const chips = (opts, cur, onPick, cls) => h('div', {class: 'zk-chips' + (cls ? ' ' + cls : '')}, opts.map(([k, l]) => h('button', {type: 'button', class: 'zk-chip' + (k === cur ? ' on' : ''), onclick: () => onPick(k)}, l)));

  // ---------- Позиция: обсуждение и действия ----------
  const openItem = (i) => dialog(i.name, (box, close) => {
    const r = i.req;
    box.append(h('p', {class: 'zk-sub'}, num(i.qty) + ' ' + i.unit + ' · ' + (DN.get(r.dept) || '') + ', ' + short(r.author_name) + ' · ' + (NN.get(r.need) || '') + ' · ' + dayTime(r.created_at)));
    if (i.detail) box.append(h('p', {class: 'zk-detail'}, i.detail));
    const kv = h('div', {class: 'zk-kv'});
    kv.append(h('div', null, h('span', null, 'Статус'), pill(i.status)));
    if (i.prod && i.prod.price != null) kv.append(h('div', null, h('span', null, 'Цена по списку'), h('b', null, som(i.prod.price) + ' / ' + i.prod.unit)));
    if (i.prod && i.prod.last_price != null) kv.append(h('div', null, h('span', null, 'Прошлая покупка'), h('b', null, som(i.prod.last_price) + (i.prod.last_at ? ' · ' + day(i.prod.last_at) : ''))));
    if (i.total != null && ['bought', 'got', 'missing', 'wrong'].includes(i.status)) kv.append(h('div', null, h('span', null, 'Куплено'), h('b', null, num(i.bought_qty) + ' ' + i.unit + ' × ' + som(i.price) + ' = ' + som(i.total))));
    if (i.got_by) kv.append(h('div', null, h('span', null, 'Приёмка'), h('b', null, short(i.got_by) + ' · ' + dayTime(i.got_at) + (i.got_note ? ' · ' + i.got_note : ''))));
    box.append(kv);
    const msgs = h('div', {class: 'zk-msgs'});
    const cm = D.comments.filter((c) => c.item_id === i.id);
    if (!cm.length) msgs.append(h('p', {class: 'zk-empty'}, 'Комментариев пока нет. Здесь можно задать вопрос или дать ответ.'));
    cm.forEach((c) => msgs.append(h('div', {class: 'zk-msg' + (c.author === ME.email ? ' me' : '') + (c.kind !== 'text' ? ' k-' + c.kind : '')},
      h('div', {class: 'zk-mw'}, h('b', null, c.author === ME.email ? 'Вы' : short(c.author_name)), h('em', null, dayTime(c.created_at))), c.body)));
    box.append(h('div', {class: 'zk-ht'}, 'Обсуждение'), msgs);
    const act = h('div', {class: 'zk-qa'});
    const closed = ['got', 'cancel'].includes(i.status), bought = i.status === 'bought';
    if (CTRL && !closed && !bought) {
      act.append(h('button', {type: 'button', class: 'zk-q g', onclick: () => say('ok')}, ic('check'), 'Можно покупать'),
        h('button', {type: 'button', class: 'zk-q r', onclick: () => say('no')}, ic('x'), 'Не покупать'),
        h('button', {type: 'button', class: 'zk-q o', onclick: () => say('cheaper')}, ic('coin'), 'Найти дешевле'),
        h('button', {type: 'button', class: 'zk-q', onclick: () => say('why')}, 'Зачем?'));
    }
    if (BUYER && !closed && !bought) {
      if (i.status !== 'take') act.append(h('button', {type: 'button', class: 'zk-q', onclick: () => set('take')}, 'Беру в работу'));
      if (i.status !== 'none') act.append(h('button', {type: 'button', class: 'zk-q r', onclick: () => say('none')}, 'Нет в наличии'));
      if (i.status !== 'new') act.append(h('button', {type: 'button', class: 'zk-q', onclick: () => set('new')}, 'Вернуть в новые'));
    }
    if (bought) act.append(h('button', {type: 'button', class: 'zk-q g', onclick: () => recv(i, 'got', close)}, ic('check'), 'Получили'),
      h('button', {type: 'button', class: 'zk-q r', onclick: () => recv(i, 'missing', close)}, 'Не пришло'),
      h('button', {type: 'button', class: 'zk-q o', onclick: () => recv(i, 'wrong', close)}, 'Не тот товар'));
    if (r.author === ME.email && ['new', 'ask', 'none'].includes(i.status)) act.append(h('button', {type: 'button', class: 'zk-q', onclick: async () => { if (confirm('Отменить позицию «' + i.name + '»?') && await run('zakup_set', {p_item: i.id, p_status: 'cancel'}, 'Позиция отменена')) close(); }}, 'Отменить позицию'));
    if (act.childElementCount) box.append(act);
    const t = h('textarea', {rows: 2, placeholder: 'Комментарий…', maxlength: 1000});
    const send = async () => { if (!t.value.trim()) return; if (await run('zakup_comment', {p_item: i.id, p_kind: 'text', p_body: t.value})) { close(); openItem(D.items.find((x) => x.id === i.id) || i); } };
    if (!closed) box.append(h('div', {class: 'zk-input'}, t, h('button', {type: 'button', class: 'zk-snd', 'aria-label': 'Отправить', onclick: send}, ic('send'))));
    async function say(kind) {
      const txt = kind === 'text' ? '' : t.value;
      if (await run('zakup_comment', {p_item: i.id, p_kind: kind, p_body: txt})) { close(); openItem(D.items.find((x) => x.id === i.id) || i); }
    }
    async function set(st) { if (await run('zakup_set', {p_item: i.id, p_status: st})) { close(); openItem(D.items.find((x) => x.id === i.id) || i); } }
  });
  const recv = async (i, res, after) => {
    let note = '';
    if (res !== 'got') { note = prompt(res === 'missing' ? 'Что не пришло? (можно оставить пустым)' : 'Что не так? Например: «маленькие рулоны, нужны для диспенсера»', ''); if (note === null) return; }
    if (await run('zakup_receive', {p_item: i.id, p_result: res, p_note: note}, res === 'got' ? 'Отмечено: получили' : 'Позиция вернулась закупщику') && after) after();
  };

  // ---------- Строка позиции ----------
  const itemRow = (i, opts) => {
    const o = opts || {};
    const row = h('div', {class: 'zk-row' + (o.sel && o.sel.has(i.id) ? ' sel' : '')});
    if (o.sel) {
      const can = i.status !== 'no';
      row.append(h('button', {type: 'button', class: 'zk-cb' + (o.sel.has(i.id) ? ' on' : ''), disabled: !can, 'aria-label': 'Выбрать', title: can ? 'Выбрать для чека' : 'Владелец сказал «не покупать»',
        onclick: () => { if (o.sel.has(i.id)) o.sel.delete(i.id); else o.sel.add(i.id); render(); }}, o.sel.has(i.id) ? ic('check') : null));
    }
    row.append(gIcon(i.prod ? i.prod.grp : 'other'));
    const t = h('div', {class: 'zk-t'}, h('b', null, i.name, h('span', {class: 'zk-q1'}, num(i.qty) + ' ' + i.unit)),
      h('span', null, (o.noDept ? '' : (DN.get(i.req.dept) || '') + ' · ') + short(i.req.author_name) + ' · ' + day(i.req.created_at) + (o.showNeed ? ' · ' + (NN.get(i.req.need) || '') : '')));
    if (i.detail) t.append(h('span', {class: 'zk-det'}, i.detail));
    if (i.last_comment) t.append(h('span', {class: 'zk-lc'}, ic('chat'), i.last_comment));
    row.append(t);
    if (o.price) { const e = estimate(i); row.append(h('span', {class: 'zk-est'}, e != null ? '≈ ' + som(e) : '')); }
    if (i.status !== 'new' || o.always) row.append(pill(i.status));
    row.append(h('button', {type: 'button', class: 'zk-ib' + (i.comments ? ' has' : ''), title: 'Подробно и обсуждение', 'aria-label': 'Подробно и обсуждение', onclick: () => openItem(i)}, ic('chat'), i.comments ? h('i', null, i.comments) : null));
    return row;
  };

  // ---------- Вид «Новая заявка» ----------
  let draft = store('draft') || {dept: store('dept') || 'kitchen', need: 'next', note: '', items: []};
  const saveDraft = () => store('draft', draft);
  let query = '';
  const addToDraft = (p, extra) => {
    const key = p.id ? 'p' + p.id : 'n' + norm(p.name);
    const ex = draft.items.find((x) => x.key === key);
    if (ex) { if (extra && extra.qty) ex.qty = extra.qty; } else draft.items.push(Object.assign({key, product_id: p.id || null, name: p.name, unit: p.unit || 'шт', grp: p.grp || 'other', qty: 1, detail: ''}, extra || {}));
    saveDraft();
  };
  const usualSet = () => {
    const since = Date.now() - 60 * 864e5, reqs = D.requests.filter((r) => r.dept === draft.dept && new Date(r.created_at) > since);
    const ids = new Set(reqs.map((r) => r.id)), m = new Map();
    D.items.filter((i) => ids.has(i.request_id) && i.status !== 'cancel').forEach((i) => {
      const k = i.product_id || norm(i.name); const v = m.get(k) || {i, reqs: new Set(), q: []}; v.reqs.add(i.request_id); v.q.push(+i.qty); m.set(k, v);
    });
    return [...m.values()].filter((v) => v.reqs.size >= 2).sort((a, b) => b.reqs.size - a.reqs.size).slice(0, 25)
      .map((v) => { const q = v.q.sort((a, b) => a - b); return {i: v.i, qty: q[Math.floor(q.length / 2)]}; });
  };
  const viewNew = () => {
    const wrap = h('div', {class: 'zk-new'});
    const top = h('div', {class: 'card zk-card'});
    top.append(h('div', {class: 'zk-ht'}, 'Отдел'), chips(DEPTS, draft.dept, (k) => { draft.dept = k; store('dept', k); saveDraft(); render(); }));
    top.append(h('div', {class: 'zk-ht'}, 'Когда нужно'), chips(NEED, draft.need, (k) => { draft.need = k; saveDraft(); render(); }, 'need'));
    top.append(h('div', {class: 'zk-two'},
      h('button', {type: 'button', class: 'btn', onclick: () => {
        const u = usualSet();
        if (!u.length) { alert('Обычный набор появится, когда у отдела «' + DN.get(draft.dept) + '» наберётся 2–3 заявки. Пока добавьте продукты через поиск.'); return; }
        u.forEach(({i, qty}) => addToDraft(i.prod || {name: i.name, unit: i.unit}, {qty, detail: i.detail || ''})); render(); toast('Добавлен обычный набор: ' + u.length + ' поз.');
      }}, ic('star'), 'Обычный набор'),
      h('button', {type: 'button', class: 'btn', onclick: () => {
        const last = D.requests.filter((r) => r.dept === draft.dept).sort((a, b) => b.id - a.id)[0];
        if (!last) { alert('У отдела «' + DN.get(draft.dept) + '» ещё не было заявок.'); return; }
        const its = D.items.filter((i) => i.request_id === last.id && i.status !== 'cancel');
        its.forEach((i) => addToDraft(i.prod || {name: i.name, unit: i.unit}, {qty: +i.qty, detail: i.detail || ''})); render(); toast('Скопирована заявка от ' + day(last.created_at));
      }}, ic('copy'), 'Как в прошлый раз')));
    wrap.append(top);
    // Поиск по списку
    const sc = h('div', {class: 'card zk-card'});
    const inp = h('input', {type: 'search', class: 'zk-search', placeholder: 'Найти: помидоры, кефир…', value: query, autocomplete: 'off', enterkeyhint: 'done'});
    const res = h('div', {class: 'zk-res'});
    const fill = () => {
      res.replaceChildren(); const q = norm(inp.value); query = inp.value; if (!q) return;
      const found = D.products.filter((p) => p.active && norm(p.name).includes(q)).sort((a, b) => norm(a.name).indexOf(q) - norm(b.name).indexOf(q)).slice(0, 8);
      found.forEach((p) => res.append(h('button', {type: 'button', class: 'zk-opt', onclick: () => { addToDraft(p); query = ''; render(); focusLast(); }}, gIcon(p.grp), h('span', null, p.name), h('small', null, p.unit))));
      if (!found.some((p) => norm(p.name) === q)) {
        const unit = h('select', {class: 'zk-unit', onclick: (e) => e.stopPropagation()}, UNITS.map((u) => h('option', {value: u}, u)));
        res.append(h('div', {class: 'zk-opt new'}, gIcon('other'), h('span', null, 'Новый продукт: «' + inp.value.trim() + '»'), unit,
          h('button', {type: 'button', class: 'btn sm', onclick: () => { addToDraft({name: inp.value.trim().replace(/^./, (c) => c.toUpperCase()), unit: unit.value, grp: 'other'}); query = ''; render(); focusLast(); }}, 'Добавить')));
      }
    };
    inp.addEventListener('input', fill);
    sc.append(h('div', {class: 'zk-sw'}, ic('search'), inp), res); fill();
    wrap.append(sc);
    // Позиции
    const list = h('div', {class: 'card zk-card zk-draft'});
    if (!draft.items.length) list.append(h('p', {class: 'zk-empty'}, 'Найдите продукты через поиск или нажмите «Обычный набор» / «Как в прошлый раз».'));
    draft.items.forEach((it, k) => {
      const q = h('input', {type: 'text', inputmode: 'decimal', class: 'zk-qty', value: num(it.qty), 'aria-label': 'Количество',
        onchange: () => { const v = parseFloat(q.value.replace(',', '.')); it.qty = v > 0 ? v : 1; q.value = num(it.qty); saveDraft(); }});
      const step = (d) => { it.qty = Math.max(d < 0 ? 0.5 : 1, Math.round((+it.qty + d) * 10) / 10); q.value = num(it.qty); saveDraft(); };
      const det = h('input', {type: 'text', class: 'zk-detin', value: it.detail || '', placeholder: 'уточнение: марка, вкус, размер', maxlength: 200, onchange: () => { it.detail = det.value; saveDraft(); }});
      list.append(h('div', {class: 'zk-drow'}, gIcon(it.grp),
        h('div', {class: 'zk-t'}, h('b', null, it.name), it.product_id ? null : h('span', {class: 'zk-newp'}, 'новый продукт, добавится в список'), det),
        h('div', {class: 'zk-step'}, h('button', {type: 'button', 'aria-label': 'Меньше', onclick: () => step(-1)}, '−'), q, h('span', null, it.unit), h('button', {type: 'button', 'aria-label': 'Больше', onclick: () => step(1)}, '+')),
        h('button', {type: 'button', class: 'zk-ib', 'aria-label': 'Убрать', title: 'Убрать из заявки', onclick: () => { draft.items.splice(k, 1); saveDraft(); render(); }}, ic('x'))));
    });
    const note = h('textarea', {rows: 2, class: 'zk-note', placeholder: 'Комментарий к заявке (необязательно)', maxlength: 500, value: draft.note || '', onchange: () => { draft.note = note.value; saveDraft(); }});
    list.append(note);
    wrap.append(list);
    const sendBtn = h('button', {type: 'button', class: 'btn primary zk-send', disabled: !draft.items.length}, ic('send'), 'Отправить закупщику' + (draft.items.length ? ' · ' + draft.items.length + ' поз.' : ''));
    sendBtn.onclick = async () => {
      sendBtn.disabled = true;
      const ok = await run('zakup_create', {p_dept: draft.dept, p_need: draft.need, p_note: draft.note || '', p_items: draft.items.map((x) => ({product_id: x.product_id, name: x.name, unit: x.unit, qty: x.qty, detail: x.detail || ''}))}, 'Заявка отправлена');
      if (ok) { draft = {dept: draft.dept, need: 'next', note: '', items: []}; saveDraft(); view = 'mine'; store('view', view); render(); } else sendBtn.disabled = false;
    };
    wrap.append(h('div', {class: 'zk-bar noprint'}, sendBtn));
    return wrap;
  };
  const focusLast = () => setTimeout(() => { const q = body.querySelectorAll('.zk-qty'); if (q.length) q[q.length - 1].select(); }, 30);

  // ---------- Вид «Мои заявки» ----------
  const viewMine = () => {
    const wrap = h('div');
    const reqs = D.requests.filter((r) => r.author === ME.email).sort((a, b) => b.id - a.id).slice(0, 40);
    if (!reqs.length) wrap.append(h('div', {class: 'card'}, h('p', {class: 'zk-empty'}, 'Вы ещё не писали заявок. Откройте «Новая заявка».')));
    reqs.forEach((r) => {
      const its = D.items.filter((i) => i.request_id === r.id);
      const done = its.filter((i) => ['bought', 'got'].includes(i.status)).length, live = its.filter((i) => i.status !== 'cancel').length;
      const card = h('div', {class: 'card zk-card'});
      card.append(h('div', {class: 'zk-rh'}, h('div', null, h('b', null, 'Заявка от ' + dayTime(r.created_at)), h('span', null, (DN.get(r.dept) || '') + ' · ' + (NN.get(r.need) || '') + (r.note ? ' · ' + r.note : ''))),
        h('span', {class: 'pill ' + (live && done === live ? 'ok' : done ? 'warn' : 'info')}, 'куплено ' + done + ' из ' + live)));
      its.forEach((i) => card.append(itemRow(i, {noDept: true, always: true})));
      wrap.append(card);
    });
    return wrap;
  };

  // ---------- Вид «Приёмка» ----------
  let recvAll = false;
  const viewRecv = () => {
    const wrap = h('div');
    const md = myDepts();
    if (md.size) wrap.append(chips([['mine', 'Мои отделы'], ['all', 'Все отделы']], recvAll ? 'all' : 'mine', (k) => { recvAll = k === 'all'; render(); }));
    const its = toRecv(recvAll);
    const card = h('div', {class: 'card zk-card'});
    card.append(h('p', {class: 'zk-sub'}, 'Закупщик купил. Проверьте и отметьте: «Получили», «Не пришло» или «Не тот товар». Последние два вернут позицию закупщику.'));
    if (!its.length) card.append(h('p', {class: 'zk-empty'}, 'Сейчас нечего принимать.'));
    its.sort((a, b) => (a.req.dept || '').localeCompare(b.req.dept || '') || a.id - b.id).forEach((i) => {
      card.append(h('div', {class: 'zk-recv'},
        h('div', {class: 'zk-rtop'}, gIcon(i.prod ? i.prod.grp : 'other'), h('div', {class: 'zk-t'}, h('b', null, i.name, h('span', {class: 'zk-q1'}, num(i.bought_qty || i.qty) + ' ' + i.unit)),
          h('span', null, (DN.get(i.req.dept) || '') + ' · заказ ' + short(i.req.author_name) + ' · куплено ' + dayTime(i.bought_at)), i.detail ? h('span', {class: 'zk-det'}, i.detail) : null),
          h('button', {type: 'button', class: 'zk-ib' + (i.comments ? ' has' : ''), 'aria-label': 'Подробно', onclick: () => openItem(i)}, ic('chat'), i.comments ? h('i', null, i.comments) : null)),
        h('div', {class: 'zk-rseg'}, h('button', {type: 'button', class: 'g', onclick: () => recv(i, 'got')}, ic('check'), 'Получили'),
          h('button', {type: 'button', onclick: () => recv(i, 'missing')}, 'Не пришло'), h('button', {type: 'button', onclick: () => recv(i, 'wrong')}, 'Не тот товар'))));
    });
    wrap.append(card);
    return wrap;
  };

  // ---------- Вид «Купить» ----------
  const sel = new Set();
  let buyDept = 'all';
  const viewBuy = () => {
    const wrap = h('div');
    const all = toBuy();
    [...sel].forEach((id) => { if (!all.some((i) => i.id === id && i.status !== 'no')) sel.delete(id); });
    const depts = DEPTS.filter(([k]) => all.some((i) => i.req.dept === k));
    if (depts.length > 1) wrap.append(chips([['all', 'Все отделы']].concat(depts), buyDept, (k) => { buyDept = k; render(); }));
    const list = all.filter((i) => buyDept === 'all' || i.req.dept === buyDept);
    const groups = [['urgent', 'Срочно', 'alert', (i) => i.req.need === 'urgent' || ['missing', 'wrong'].includes(i.status)],
      ['next', 'С ближайшей закупкой', 'truck', (i) => i.req.need === 'next'], ['later', 'Не срочно', 'hist', (i) => i.req.need === 'later']];
    const used = new Set();
    if (!list.length) wrap.append(h('div', {class: 'card'}, h('p', {class: 'zk-empty'}, 'Покупать сейчас нечего. Новые заявки появятся здесь.')));
    groups.forEach(([k, label, icon, test]) => {
      const g = list.filter((i) => !used.has(i.id) && test(i)); g.forEach((i) => used.add(i.id));
      if (!g.length) return;
      g.sort((a, b) => (a.req.dept || '').localeCompare(b.req.dept || '') || a.id - b.id);
      const sum = g.reduce((s, i) => s + (estimate(i) || 0), 0);
      const card = h('div', {class: 'card zk-card' + (k === 'urgent' ? ' urgent' : '')},
        h('div', {class: 'zk-gh'}, ic(icon), label, h('span', null, g.length + ' поз.' + (sum ? ' · ≈ ' + som(sum) : ''))));
      g.forEach((i) => card.append(itemRow(i, {sel: BUYER ? sel : null, price: true})));
      wrap.append(card);
    });
    if (BUYER && sel.size) {
      const chosen = list.filter((i) => sel.has(i.id)), sum = chosen.reduce((s, i) => s + (estimate(i) || 0), 0);
      wrap.append(h('div', {class: 'zk-bar zk-selbar noprint'}, h('span', null, h('b', null, 'Выбрано: ' + sel.size), sum ? h('small', null, '≈ ' + som(sum)) : null),
        h('button', {type: 'button', class: 'btn', onclick: async () => { for (const id of sel) { try { await api.rpc('zakup_set', {p_item: id, p_status: 'take'}); } catch (e) { fail(e); break; } } await load(); render(); toast('Взято в работу'); }}, 'Беру в работу'),
        h('button', {type: 'button', class: 'btn primary', onclick: () => receiptDialog(chosen)}, ic('receipt'), 'Внести чек')));
    }
    return wrap;
  };

  // ---------- Чек ----------
  // Фото чека: уменьшаем до 1600 точек и сжимаем в JPEG. Через data: — так разрешает защита страницы (CSP), blob: она не пускает.
  const shrink = (file) => new Promise((ok, bad) => {
    const fr = new FileReader();
    fr.onerror = () => bad(new Error('Не удалось прочитать фото'));
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const preview = c.toDataURL('image/jpeg', 0.5);
        c.toBlob((b) => (b ? ok({blob: b, preview}) : bad(new Error('Фото не обработалось'))), 'image/jpeg', 0.82);
      };
      img.onerror = () => bad(new Error('Не удалось открыть фото. Снимите чек ещё раз'));
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
  const receiptDialog = (items) => dialog('Чек', (box, close) => {
    let photo = null;
    const shops = [...new Set(D.receipts.slice().reverse().map((r) => r.shop).filter(Boolean))].slice(0, 4);
    const shop = h('input', {type: 'text', placeholder: 'например, Ошский рынок', maxlength: 80, list: 'zk-shops'});
    const dl = h('datalist', {id: 'zk-shops'}, shops.map((s) => h('option', {value: s})));
    const pf = h('input', {type: 'file', accept: 'image/*', capture: 'environment', hidden: true});
    const prev = h('button', {type: 'button', class: 'zk-photo', onclick: () => pf.click()}, ic('cam'), h('span', null, 'Сфотографировать чек'));
    pf.onchange = async () => {
      if (!pf.files[0]) return;
      try { photo = await shrink(pf.files[0]); prev.replaceChildren(h('img', {src: photo.preview, alt: 'Фото чека'}), h('span', null, 'Фото чека готово · заменить')); prev.classList.add('done'); } catch (e) { fail(e); }
    };
    box.append(prev, pf);
    const lines = h('div', {class: 'zk-lines'});
    const totalEl = h('b'), rows = [];
    const recalc = () => { let t = 0; rows.forEach((r) => { const v = r.q() * r.p(); r.sum.textContent = r.p() > 0 ? som(v) : '—'; t += v || 0; r.hint(); }); totalEl.textContent = som(t); };
    items.forEach((i) => {
      const last = i.prod ? i.prod.last_price : null, list = i.prod ? i.prod.price : null;
      const q = h('input', {type: 'text', inputmode: 'decimal', value: num(i.qty), class: 'zk-qty', 'aria-label': 'Сколько купил'});
      const p = h('input', {type: 'text', inputmode: 'decimal', value: last != null ? num(last) : list != null ? num(list) : '', class: 'zk-qty zk-pr', placeholder: 'цена', 'aria-label': 'Цена за единицу'});
      const sum = h('span', {class: 'zk-lsum'}), hint = h('small', {class: 'zk-lh'});
      const r = {i, q: () => parseFloat(q.value.replace(',', '.')) || 0, p: () => parseFloat(p.value.replace(',', '.')) || 0, sum,
        hint: () => {
          const v = r.p(), base = last != null ? last : list;
          hint.className = 'zk-lh';
          if (!v || base == null) { hint.textContent = r.q() < +i.qty ? 'остаток ' + num(+i.qty - r.q()) + ' ' + i.unit + ' останется в «Купить»' : ''; return; }
          const d = Math.round((v / base - 1) * 100);
          hint.textContent = (d > 3 ? 'дороже ' + (last != null ? 'прошлой покупки' : 'списка') + ' (' + num(base) + ') на ' + d + '%' : d < -3 ? 'дешевле ' + (last != null ? 'прошлой покупки' : 'списка') + ' (' + num(base) + ')' : 'как ' + (last != null ? 'в прошлый раз' : 'по списку'))
            + (r.q() < +i.qty ? ' · остаток ' + num(+i.qty - r.q()) + ' ' + i.unit + ' останется в «Купить»' : '');
          if (d > 3) hint.classList.add('up'); else if (d < -3) hint.classList.add('down');
        }};
      q.oninput = recalc; p.oninput = recalc; rows.push(r);
      lines.append(h('div', {class: 'zk-line'}, h('div', {class: 'zk-t'}, h('b', null, i.name), h('span', null, (DN.get(i.req.dept) || '') + ' · просили ' + num(i.qty) + ' ' + i.unit), hint),
        h('label', {class: 'zk-lq'}, q, h('span', null, i.unit)), h('span', {class: 'zk-x2'}, '×'), h('label', {class: 'zk-lq'}, p, h('span', null, 'сом')), sum));
    });
    box.append(lines, h('div', {class: 'zk-total'}, h('span', null, 'Итого по чеку'), totalEl), field('Где купил', shop), dl);
    const b = balance();
    box.append(h('p', {class: 'zk-sub'}, 'Сумма спишется с подотчёта. Сейчас на руках: ' + som(b.left) + '.'));
    recalc();
    const save = h('button', {type: 'button', class: 'btn primary'}, ic('check'), 'Сохранить чек');
    save.onclick = async () => {
      const bad = rows.find((r) => r.q() <= 0 || r.p() <= 0);
      if (bad) { alert('Проверьте количество и цену: ' + bad.i.name); return; }
      if (!photo && !confirm('Сохранить без фото чека? Бухгалтеру нужен чек.')) return;
      save.disabled = true; save.textContent = 'Сохраняем…';
      let path = null;
      try { if (photo) path = await api.upload(photo.blob); } catch (e) { save.disabled = false; save.textContent = 'Сохранить чек'; fail(e); return; }
      const ok = await run('zakup_receipt', {p_shop: shop.value, p_money: 'advance', p_photo: path, p_lines: rows.map((r) => ({item: r.i.id, qty: r.q(), price: r.p()}))}, 'Чек сохранён');
      if (ok) { sel.clear(); close(); render(); } else { save.disabled = false; save.textContent = 'Сохранить чек'; }
    };
    box.append(h('div', {class: 'zk-act'}, save));
  }, 'wide');

  // ---------- Вид «Деньги и чеки» ----------
  const WAY = {transfer: 'Перевод от бухгалтера', cash: 'Наличные', return: 'Возврат остатка'};
  const viewMoney = () => {
    const wrap = h('div'), b = balance();
    const nh = b.notHanded.reduce((s, r) => s + (+r.total), 0);
    wrap.append(h('div', {class: 'zk-kpis'},
      kpi('wallet', 'var(--violet)', 'На руках у закупщика', som(b.left), 'выдано ' + som(b.given) + ', по чекам ' + som(b.spent)),
      kpi('receipt', 'var(--orange)', 'Чеки не сданы бухгалтеру', String(b.notHanded.length), b.notHanded.length ? 'на ' + som(nh) : 'все сданы')));
    if (CTRL) wrap.append(h('div', {class: 'zk-tools noprint'}, h('button', {type: 'button', class: 'btn primary', onclick: moneyDialog}, ic('plus'), 'Выдать деньги или принять возврат')));
    const rc = h('div', {class: 'card zk-card'}, h('div', {class: 'zk-gh'}, ic('receipt'), 'Чеки', h('span', null, D.receipts.length + ' шт.')));
    if (!D.receipts.length) rc.append(h('p', {class: 'zk-empty'}, 'Чеков пока нет. Закупщик вносит их в «Купить» → «Внести чек».'));
    D.receipts.slice().sort((a, b) => b.id - a.id).slice(0, 60).forEach((r) => {
      const n = D.items.filter((i) => i.receipt_id === r.id).length;
      const hb = CTRL ? h('label', {class: 'chk zk-hand', title: 'Бумажный чек получен бухгалтером'}, h('input', {type: 'checkbox', checked: r.handed, onchange: (e) => run('zakup_handed', {p_receipt: r.id, p_value: e.target.checked})}), h('span', null, 'сдан'))
        : h('span', {class: 'pill ' + (r.handed ? 'ok' : 'warn')}, r.handed ? 'сдан' : 'не сдан');
      rc.append(h('div', {class: 'zk-row'}, h('span', {class: 'zk-gi', style: '--c:var(--orange)'}, ic('receipt')),
        h('div', {class: 'zk-t'}, h('b', null, som(r.total), h('span', {class: 'zk-q1'}, r.shop || '')), h('span', null, dayTime(r.created_at) + ' · ' + short(r.buyer_name) + ' · ' + n + ' поз.')),
        r.photo ? h('button', {type: 'button', class: 'btn sm', onclick: async () => { try { window.open(await api.photo(r.photo), '_blank', 'noopener'); } catch (e) { fail(e); } }}, ic('cam'), 'Фото') : h('span', {class: 'pill bad'}, 'без фото'),
        hb, h('button', {type: 'button', class: 'zk-ib', 'aria-label': 'Позиции чека', title: 'Позиции чека', onclick: () => receiptView(r)}, ic('list'))));
    });
    wrap.append(rc);
    const mc = h('div', {class: 'card zk-card'}, h('div', {class: 'zk-gh'}, ic('wallet'), 'Выдано закупщику'));
    if (!D.money.length) mc.append(h('p', {class: 'zk-empty'}, CTRL ? 'Записей пока нет. Нажмите «Выдать деньги», когда переведёте или выдадите деньги на закуп.' : 'Записей пока нет.'));
    D.money.slice().sort((a, b) => b.id - a.id).slice(0, 60).forEach((m) => mc.append(h('div', {class: 'zk-row'},
      h('span', {class: 'zk-gi', style: '--c:' + (m.amount < 0 ? 'var(--grey)' : 'var(--violet)')}, ic(m.way === 'cash' ? 'coin' : 'wallet')),
      h('div', {class: 'zk-t'}, h('b', null, (m.amount > 0 ? '+ ' : '− ') + som(Math.abs(m.amount)), h('span', {class: 'zk-q1'}, WAY[m.way])), h('span', null, dayTime(m.at) + ' · ' + short(m.author_name) + (m.note ? ' · ' + m.note : ''))))));
    wrap.append(mc);
    return wrap;
  };
  const kpi = (icon, color, label, value, sub) => h('div', {class: 'zk-kpi'}, h('span', {class: 'zk-gi big', style: '--c:' + color}, ic(icon)), h('div', null, h('small', null, label), h('b', null, value), h('span', null, sub)));
  const receiptView = (r) => dialog('Чек от ' + dayTime(r.created_at), (box) => {
    box.append(h('p', {class: 'zk-sub'}, (r.shop || 'магазин не указан') + ' · ' + short(r.buyer_name)));
    D.items.filter((i) => i.receipt_id === r.id).forEach((i) => box.append(h('div', {class: 'zk-row'}, gIcon(i.prod ? i.prod.grp : 'other'),
      h('div', {class: 'zk-t'}, h('b', null, i.name), h('span', null, num(i.bought_qty) + ' ' + i.unit + ' × ' + som(i.price) + ' · ' + (DN.get(i.req.dept) || ''))), h('b', null, som(i.total)), pill(i.status))));
    box.append(h('div', {class: 'zk-total'}, h('span', null, 'Итого'), h('b', null, som(r.total))));
  });
  const moneyDialog = () => dialog('Подотчёт закупщика', (box, close) => {
    let way = 'transfer';
    const a = h('input', {type: 'text', inputmode: 'decimal', placeholder: 'сумма, сом'});
    const n = h('input', {type: 'text', placeholder: 'например: на закуп 29.12', maxlength: 200});
    const ch = () => chips([['transfer', 'Перевод'], ['cash', 'Наличные'], ['return', 'Возврат остатка']], way, (k) => { way = k; cw.replaceWith(cw = ch()); });
    let cw = ch();
    box.append(field('Как', cw), field('Сумма', a), field('Пояснение', n),
      h('div', {class: 'zk-act'}, h('button', {type: 'button', class: 'btn primary', onclick: async () => {
        const v = parseFloat(a.value.replace(',', '.').replace(/\s/g, ''));
        if (!(v > 0)) { alert('Введите сумму.'); return; }
        if (await run('zakup_money_add', {p_amount: v, p_way: way, p_note: n.value}, 'Записано')) close();
      }}, 'Записать')));
  });

  // ---------- Вид «Контроль» ----------
  const viewCtrl = () => {
    const wrap = h('div'), b = balance(), open = toBuy().filter((i) => i.status !== 'no');
    const wk = Date.now() - 7 * 864e5, bought = D.items.filter((i) => i.bought_at && new Date(i.bought_at) > wk);
    wrap.append(h('div', {class: 'zk-kpis k4'},
      kpi('list', 'var(--blue)', 'Ждут покупки', open.length + ' поз.', 'срочных ' + open.filter((i) => i.req.need === 'urgent').length),
      kpi('check', 'var(--green)', 'Куплено за 7 дней', som(bought.reduce((s, i) => s + (+i.total || 0), 0)), bought.length + ' поз.'),
      kpi('wallet', 'var(--violet)', 'У закупщика на руках', som(b.left), 'выдано ' + som(b.given)),
      kpi('receipt', 'var(--orange)', 'Чеки не сданы', String(b.notHanded.length), b.notHanded.length ? 'на ' + som(b.notHanded.reduce((s, r) => s + (+r.total), 0)) : 'все сданы')));
    const att = attention();
    const ac = h('div', {class: 'card zk-card'}, h('div', {class: 'zk-gh'}, ic('alert'), 'Требует внимания', h('span', null, String(att.length))));
    if (!att.length) ac.append(h('p', {class: 'zk-empty'}, 'Всё спокойно.'));
    att.forEach(([i, why, kind]) => ac.append(h('button', {type: 'button', class: 'zk-row zk-att', onclick: () => openItem(i)}, gIcon(i.prod ? i.prod.grp : 'other'),
      h('div', {class: 'zk-t'}, h('b', null, i.name + ' · ' + num(i.qty) + ' ' + i.unit), h('span', null, (DN.get(i.req.dept) || '') + ', ' + short(i.req.author_name)), h('span', {class: 'zk-lc ' + kind}, why)), pill(i.status))));
    const mon = Date.now() - 30 * 864e5, byDept = new Map();
    D.items.filter((i) => i.bought_at && new Date(i.bought_at) > mon).forEach((i) => byDept.set(i.req.dept, (byDept.get(i.req.dept) || 0) + (+i.total || 0)));
    const max = Math.max(1, ...byDept.values());
    const dc = h('div', {class: 'card zk-card'}, h('div', {class: 'zk-gh'}, ic('people'), 'По отделам за 30 дней'));
    if (!byDept.size) dc.append(h('p', {class: 'zk-empty'}, 'Покупок за 30 дней пока нет.'));
    [...byDept.entries()].sort((a, b) => b[1] - a[1]).forEach(([k, v]) => dc.append(h('div', {class: 'zk-bar1'}, h('div', null, h('span', null, DN.get(k) || k), h('b', null, som(v))), h('i', null, h('u', {style: 'width:' + Math.round(v / max * 100) + '%'})))));
    const hc = h('div', {class: 'card zk-card'}, h('div', {class: 'zk-gh'}, ic('hist'), 'История', h('span', null, 'кто, что и когда')));
    if (!D.events.length) hc.append(h('p', {class: 'zk-empty'}, 'Пока пусто.'));
    D.events.slice(0, 60).forEach((e) => hc.append(h('div', {class: 'zk-ev'}, h('em', null, dayTime(e.at)), h('b', null, short(e.actor_name)), h('span', {class: 'zk-ea'}, e.action), h('span', null, e.body || ''))));
    wrap.append(h('div', {class: 'zk-cols'}, h('div', null, ac, dc), hc));
    return wrap;
  };

  // ---------- Вид «Список продуктов» ----------
  let listQ = '';
  const viewList = () => {
    const wrap = h('div');
    const q = h('input', {type: 'search', class: 'zk-search', placeholder: 'Найти в списке…', value: listQ, oninput: () => { listQ = q.value; draw(); }});
    wrap.append(h('div', {class: 'zk-tools noprint'}, h('div', {class: 'zk-sw'}, ic('search'), q), h('button', {type: 'button', class: 'btn primary', onclick: () => prodDialog(null)}, ic('plus'), 'Добавить')));
    const card = h('div', {class: 'card zk-card'}); wrap.append(card);
    const draw = () => {
      card.replaceChildren(h('p', {class: 'zk-sub'}, 'Цена по списку — ориентир для заявок и проверки чеков. Цена последней покупки обновляется сама из чеков.'));
      const nq = norm(listQ);
      Object.keys(GRP).forEach((g) => {
        const ps = D.products.filter((p) => p.grp === g && (!nq || norm(p.name).includes(nq))).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
        if (!ps.length) return;
        card.append(h('div', {class: 'zk-gh sm'}, gIcon(g), GRP[g][2], h('span', null, ps.length + ' поз.')));
        ps.forEach((p) => card.append(h('div', {class: 'zk-row' + (p.active ? '' : ' off')}, h('div', {class: 'zk-t'}, h('b', null, p.name, h('span', {class: 'zk-q1'}, p.unit)),
          h('span', null, (p.price != null ? 'по списку ' + som(p.price) : 'цены в списке нет') + (p.last_price != null ? ' · последняя покупка ' + som(p.last_price) + ' (' + day(p.last_at) + ')' : '') + (p.active ? '' : ' · скрыт'))),
          h('button', {type: 'button', class: 'zk-ib', 'aria-label': 'Изменить', title: 'Изменить', onclick: () => prodDialog(p)}, ic('edit')))));
      });
    };
    draw();
    return wrap;
  };
  const prodDialog = (p) => dialog(p ? 'Продукт' : 'Новый продукт', (box, close) => {
    const n = h('input', {type: 'text', value: p ? p.name : '', maxlength: 120});
    const u = h('input', {type: 'text', value: p ? p.unit : 'шт', maxlength: 20, list: 'zk-units'});
    const ul = h('datalist', {id: 'zk-units'}, UNITS.map((x) => h('option', {value: x})));
    const g = h('select', null, Object.entries(GRP).map(([k, v]) => h('option', {value: k, selected: p ? p.grp === k : k === 'other'}, v[2])));
    const pr = h('input', {type: 'text', inputmode: 'decimal', value: p && p.price != null ? num(p.price) : '', placeholder: 'сом за единицу'});
    const act = h('input', {type: 'checkbox', checked: p ? p.active : true});
    box.append(field('Название', n), field('Единица', u), ul, field('Группа', g), field('Цена по списку', pr),
      h('label', {class: 'chk zk-f1'}, act, h('span', null, 'Показывать в поиске заявок')),
      h('div', {class: 'zk-act'}, h('button', {type: 'button', class: 'btn primary', onclick: async () => {
        const v = pr.value.trim() ? parseFloat(pr.value.replace(',', '.')) : null;
        if (await run('zakup_product_save', {p_id: p ? p.id : null, p_name: n.value, p_unit: u.value, p_grp: g.value, p_price: v, p_active: act.checked}, 'Сохранено')) close();
      }}, 'Сохранить')));
  });

  // ---------- Отрисовка ----------
  const render = () => {
    nav.querySelectorAll('[data-zk]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.zk === view)));
    const head = document.getElementById('zk-trip'); if (head) head.replaceChildren(tripBox());
    if (status === 'loading') { body.replaceChildren(h('div', {class: 'card'}, h('p', {class: 'zk-empty'}, 'Загрузка…'))); return; }
    if (status === 'error') { body.replaceChildren(h('div', {class: 'card'}, h('p', {class: 'zk-empty'}, 'Не удалось загрузить данные закупа. Проверьте интернет и обновите страницу.'))); return; }
    if (!view) { body.replaceChildren(h('div', {class: 'card'}, h('p', {class: 'zk-empty'}, 'Нет доступа к разделу.'))); return; }
    const y = window.scrollY;
    body.replaceChildren(({new: viewNew, mine: viewMine, recv: viewRecv, buy: viewBuy, money: viewMoney, ctrl: viewCtrl, list: viewList})[view]());
    window.scrollTo(0, y);
    badges();
  };
  const visible = () => !tab.hidden && document.visibilityState === 'visible';
  window.kxZakupOpen = async () => { render(); await load(); render(); };
  // Свежие данные: раз в минуту, пока раздел открыт; значки — раз в 3 минуты
  let tick = 0;
  setInterval(async () => {
    tick++;
    const dlgOpen = document.querySelector('dialog.zk-dlg[open]'), typing = view === 'new' && body.contains(document.activeElement);
    if (visible() && !dlgOpen && !typing) { await load(); render(); } else if (tick % 3 === 0 && document.visibilityState === 'visible') await load();
  }, 60000);
  load().then(() => { if (!tab.hidden) render(); });
  if (!tab.hidden) render();
})();
