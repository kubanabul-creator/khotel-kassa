// Раздел «Закуп», версия 2 (макеты v4, 29.12.2026).
// Повара и сотрудники: «Заказать» (весь список галочками, внизу «Отправить») и «Мои заказы» (замок, приёмка).
// Отправленный заказ менять нельзя. Есть некупленный заказ — новый будет «дозаказом» с обязательной причиной.
// Закупщик: «Купить» (одинаковые продукты сложены) и «Чеки и деньги». Владелец и бухгалтер: «Заявки» и «Деньги».
// Данные — таблицы zakup_* (supabase/zakup.sql, zakup_v2.sql). Пишет сайт только через функции zakup_*, права проверяет база.
(() => {
  const api = window.kxZk; if (!api) return;
  const C = window.kxCan || {};
  const BUY = !!C.zakupBuy, CTRL = !!C.zakupCtrl;
  // Закупщик в работе: у владельца есть все права, но чек и кнопки закупщика — только у самого закупщика
  const BUYER = BUY && window.kxRole !== 'owner';
  const MODE = BUYER ? 'buyer' : CTRL ? 'ctrl' : 'staff';
  const ME = api.me();
  const tab = document.getElementById('tab-zakup'), body = document.getElementById('zk-body'), nav = document.getElementById('zk-nav'), top = document.getElementById('zk-trip');
  if (!tab || !body || !nav || !top) return;

  // ---------- Справочники ----------
  const NEED = [['next', 'С ближайшей закупкой'], ['urgent', 'Срочно'], ['later', 'Не срочно']];
  const NN = new Map(NEED);
  const SVG = {
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>', list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    wallet: '<path d="M19 7V5.5A1.5 1.5 0 0 0 17.5 4H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6"/><path d="M16.5 14h.01"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    cam: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', truck: '<path d="M3 6h11v10H3zM14 9h4l3 3.5V16h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    hist: '<path d="M12 8v4l3 2"/><path d="M3.05 11a9 9 0 1 1 .5 4"/><path d="M3 4v5h5"/>', box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>', lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>', chevr: '<path d="M9 6l6 6-6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>', help: '<path d="M9.2 9a3 3 0 1 1 4.3 2.7c-.9.5-1.5 1.2-1.5 2.3M12 17.5h.01"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>', back: '<path d="M15 5l-7 7 7 7"/>'
  };
  const GRP = {dairy: 'Молочное и яйца', meat: 'Мясо и птица', veg: 'Овощи и зелень', fruit: 'Фрукты', grocery: 'Бакалея', bread: 'Хлеб', drinks: 'Напитки',
    bar: 'Платный бар', hk: 'Хозтовары', tech: 'Техника и ремонт', office: 'Офис', other: 'Другое'};
  const GORD = Object.keys(GRP);
  const PEND = ['new', 'take', 'ask'];                                   // отправлено, ещё не куплено
  const BUYABLE = ['new', 'take', 'ask', 'none', 'missing', 'wrong'];    // в списке закупщика
  const UNITS = ['шт', 'кг', 'л', 'уп.', 'пачка', 'банка', 'пучок'];
  const BIG = 5000;                                                      // «крупная сумма» для блока «Посмотрите»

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
  const num = (v) => { const n = Math.round(+v * 100) / 100; return Number.isInteger(n) ? String(n) : String(n).replace('.', ','); };
  const som = (v) => Math.round(+v || 0).toLocaleString('ru-RU').replace(/ | /g, ' ') + ' сом';
  const sum0 = (v) => Math.round(+v || 0).toLocaleString('ru-RU').replace(/ | /g, ' ');
  const p2 = (n) => String(n).padStart(2, '0');
  const day = (iso) => { if (!iso) return ''; const d = new Date(iso); return p2(d.getDate()) + '.' + p2(d.getMonth() + 1); };
  const hm = (iso) => { const d = new Date(iso); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const dayLabel = (iso) => {
    if (!iso) return ''; const d = new Date(iso), t = new Date(); t.setHours(0, 0, 0, 0);
    const diff = Math.round((new Date(d.toDateString()) - t) / 864e5);
    return (diff === 0 ? 'Сегодня' : diff === -1 ? 'Вчера' : day(iso)) + ', ' + hm(iso);
  };
  const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').trim();
  const short = (name) => String(name || '').split(',')[0].trim() || '—';
  const unitShort = (u) => { const w = String(u || 'шт').split(' ')[0]; return ({пучок: 'пуч.', упаковка: 'уп.', коробка: 'кор.'})[w] || w; };
  const fail = (e) => { console.error(e); alert('Не получилось: ' + (e && e.message ? e.message : 'нет связи') + '.'); };
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('kx-zk-' + k) || 'null'); localStorage.setItem('kx-zk-' + k, JSON.stringify(v)); } catch (e) { return null; } return v; };
  const toast = (text) => { document.querySelectorAll('.zk-toast').forEach((x) => x.remove()); const t = h('div', {class: 'zk-toast', role: 'status'}, ic('check'), text); document.getElementById('app').append(t); setTimeout(() => t.remove(), 2600); };
  const P = (kind, text) => h('span', {class: 'zk-p ' + kind}, text);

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
  const mine = (i) => i.req.author === ME.email;
  const myPending = () => D.items.filter((i) => mine(i) && PEND.includes(i.status));
  const bought = (own) => D.items.filter((i) => i.status === 'bought' && (own ? mine(i) : !mine(i)));
  const estimate = (i) => { const p = i.prod ? (i.prod.last_price ?? i.prod.price) : null; return p != null ? p * (+i.qty) : null; };
  const balance = () => {
    const given = D.money.reduce((s, m) => s + (+m.amount), 0), spent = D.receipts.reduce((s, r) => s + (+r.total), 0);
    return {given, spent, left: given - spent, notHanded: D.receipts.filter((r) => !r.handed)};
  };
  const priceJump = (i) => (i.prod && i.prod.price && i.price != null && +i.price > +i.prod.price * 1.1) ? Math.round((i.price / i.prod.price - 1) * 100) : 0;
  const tripDate = () => { const s = D.settings; if (!s || !s.next_trip) return null; const d = new Date(s.next_trip + 'T12:00:00'); return d < new Date(new Date().toDateString()) ? null : d; };
  // Одинаковые продукты складываем в одну строку: «Яйца 60 шт: Наргиза 30, Кыял 30»
  const needOf = (i) => i.status === 'none' ? 'none' : (i.req.need === 'urgent' || ['missing', 'wrong'].includes(i.status)) ? 'urgent' : (i.req.need || 'next');
  const NEEDG = [['urgent', 'Срочно', 'alert'], ['next', 'С ближайшей закупкой', 'truck'], ['later', 'Не срочно', 'hist'], ['none', 'Не было в наличии', 'x']];
  const merge = (items) => {
    const m = new Map();
    items.forEach((i) => {
      const k = needOf(i) + '|' + (i.product_id || norm(i.name)) + '|' + i.unit;
      let g = m.get(k); if (!g) m.set(k, g = {key: k, need: needOf(i), name: i.name, unit: i.unit, prod: i.prod, items: []});
      g.items.push(i);
    });
    const out = [...m.values()];
    out.forEach((g) => { g.items.sort((a, b) => a.id - b.id); g.qty = g.items.reduce((s, i) => s + (+i.qty), 0); });
    const gi = (g) => GORD.indexOf(g.prod ? g.prod.grp : 'other');
    return out.sort((a, b) => gi(a) - gi(b) || a.name.localeCompare(b.name, 'ru'));
  };
  const whoLine = (g) => {
    if (g.items.length === 1) { const i = g.items[0]; return short(i.req.author_name) + (i.detail ? ' · ' + i.detail : ''); }
    const by = new Map(); g.items.forEach((i) => by.set(short(i.req.author_name), (by.get(short(i.req.author_name)) || 0) + (+i.qty)));
    return [...by.entries()].map(([n, q]) => n + ' ' + num(q)).join(' · ');
  };
  const flags = (g) => {
    const out = [];
    g.items.forEach((i) => {
      if (i.req.extra) out.push(h('small', {class: 'or'}, ic('alert'), 'Дозаказ · ' + short(i.req.author_name) + ': ' + (i.req.reason || '')));
      if (i.status === 'ask') out.push(h('small', {class: 'bl'}, ic('chat'), 'Обсуждение' + (i.last_comment ? ': ' + i.last_comment : '')));
      if (i.status === 'missing' || i.status === 'wrong') out.push(h('small', {class: 'rd'}, ic('alert'), (i.status === 'missing' ? 'Не пришло' : 'Не тот товар') + (i.got_note ? ': ' + i.got_note : '')));
    });
    return out;
  };
  const extraCount = (author) => { const wk = Date.now() - 7 * 864e5; return D.requests.filter((r) => r.author === author && r.extra && new Date(r.created_at) > wk).length; };
  const attention = () => {
    const out = [], seen = new Set();
    const add = (i, title, sub, kind) => { if (seen.has(i.id)) return; seen.add(i.id); out.push({i, title, sub, kind}); };
    D.items.forEach((i) => { if (i.status === 'ask') add(i, i.name + ' — обсуждение', i.last_comment || 'ждут ответа', 'bl'); });
    D.items.forEach((i) => { if (i.status === 'missing' || i.status === 'wrong') add(i, i.name + ' — ' + (i.status === 'missing' ? 'не пришло' : 'не тот товар'), short(i.got_by || i.req.author_name) + (i.got_note ? ': «' + i.got_note + '»' : ''), 'or'); });
    D.items.forEach((i) => {
      if (!PEND.includes(i.status) || !i.req.extra) return;
      const n = extraCount(i.req.author);
      add(i, 'Дозаказ: ' + i.name + ' — ' + num(i.qty) + ' ' + unitShort(i.unit), short(i.req.author_name) + ': «' + (i.req.reason || '') + '»' + (n > 1 ? ' · ' + n + '-й дозаказ за неделю' : ''), 'or');
    });
    D.items.forEach((i) => { const j = priceJump(i); if (j && i.bought_at && Date.now() - new Date(i.bought_at) < 14 * 864e5) add(i, i.name + ' — ' + som(i.price) + '/' + unitShort(i.unit), 'дороже списка на ' + j + '%', 'or'); });
    D.items.forEach((i) => { if (PEND.includes(i.status)) { const e = estimate(i); if (e != null && e >= BIG) add(i, i.name + ' — ' + num(i.qty) + ' ' + unitShort(i.unit), short(i.req.author_name) + ' · ≈ ' + som(e), ''); } });
    D.items.forEach((i) => { if (i.status === 'none') add(i, i.name + ' — нет в наличии', 'нужна замена или «не покупать»', ''); });
    return out;
  };
  const buyGroups = () => merge(D.items.filter((i) => BUYABLE.includes(i.status)));

  // ---------- Значки ----------
  const counts = () => {
    if (MODE === 'staff') return {mine: bought(true).length};
    if (MODE === 'buyer') return {buy: buyGroups().filter((g) => g.need !== 'none').length};
    return {req: attention().length};
  };
  const badges = () => {
    const c = counts();
    nav.querySelectorAll('[data-zk]').forEach((b) => { const s = b.querySelector('em'); const n = c[b.dataset.zk] || 0; if (s) { s.textContent = n; s.hidden = !n; } });
    const total = Object.values(c).reduce((s, n) => s + n, 0);
    const tb = document.getElementById('zk-badge'); if (tb) { tb.textContent = total; tb.hidden = !total; }
  };

  // ---------- Вкладки раздела: у каждого две, остальное — в «⋯» ----------
  const MAIN = {staff: [['order', 'Заказать'], ['mine', 'Мои заказы']], buyer: [['buy', 'Купить'], ['money', 'Чеки и деньги']], ctrl: [['req', 'Заявки'], ['money', 'Деньги']]}[MODE];
  const EXTRA = MODE === 'staff' ? [] : [['order', 'Новый заказ', 'plus'], ['mine', 'Мои заказы', 'list'], ['list', 'Список продуктов', 'box']].concat(CTRL ? [['hist', 'История', 'hist']] : []);
  const EXN = new Map(EXTRA.map((e) => [e[0], e[1]]));
  let view = store('view2');
  if (!MAIN.some((v) => v[0] === view) && !EXN.has(view)) view = MAIN[0][0];
  const go = (v) => { view = v; store('view2', v); render(); window.scrollTo(0, 0); };
  nav.replaceChildren(...MAIN.map(([id, label]) => h('button', {type: 'button', 'data-zk': id, 'aria-pressed': String(id === view), onclick: () => go(id)}, label, h('em', {hidden: true}))));

  // ---------- Шапка: ближайшая закупка и «⋯» ----------
  const topBox = () => {
    const d = tripDate(), s = D.settings;
    const txt = h('span', null, d ? 'Ближайшая закупка: ' + WD[d.getDay()] + ', ' + day(d) + (s.trip_note ? ' · ' + s.trip_note : '') : 'Дата закупки не назначена');
    if (BUYER || CTRL) txt.append(' ', h('button', {type: 'button', class: 'link noprint', onclick: tripEdit}, 'изменить'));
    const line = h('div', {class: 'zk-trip'}, ic('truck'), txt);
    const row = h('div', {class: 'zk-toprow'}, line);
    if (EXTRA.length) row.append(h('button', {type: 'button', class: 'zk-mo noprint', 'aria-label': 'Ещё', title: 'Ещё', onclick: moreMenu}, ic('dots')));
    return row;
  };
  const tripEdit = () => dialog('Ближайшая закупка', (dlg, close) => {
    const d = h('input', {type: 'date', value: (D.settings && D.settings.next_trip) || ''});
    const n = h('input', {type: 'text', placeholder: 'например: списки до 20:00 понедельника', value: (D.settings && D.settings.trip_note) || '', maxlength: 120});
    dlg.append(field('Дата поездки', d), field('Пояснение', n),
      h('button', {type: 'button', class: 'zk-bt', onclick: async () => { if (await run('zakup_trip', {p_date: d.value || null, p_note: n.value}, 'Сохранено')) close(); }}, 'Сохранить'));
  });
  const moreMenu = () => dialog('Ещё', (box, close) => {
    const list = h('div', {class: 'zk-card zk-menu'});
    EXTRA.forEach(([id, label, icon]) => list.append(h('button', {type: 'button', class: 'zk-r tap', onclick: () => { close(); go(id); }}, h('span', {class: 'zk-mi'}, ic(icon)), h('span', {class: 'zk-n'}, h('b', null, label)), ic('chevr', 'zk-chev'))));
    list.append(h('button', {type: 'button', class: 'zk-r tap', onclick: () => { close(); const b = document.getElementById('zk-print'); if (b) b.click(); else window.print(); }}, h('span', {class: 'zk-mi'}, ic('print')), h('span', {class: 'zk-n'}, h('b', null, 'Печать')), ic('chevr', 'zk-chev')));
    box.append(list);
  });

  // ---------- Окно (на телефоне — лист снизу) ----------
  const dialog = (title, build, cls) => {
    const d = h('dialog', {class: 'zk-dlg' + (cls ? ' ' + cls : '')});
    const close = () => { d.close(); d.remove(); };
    d.append(h('div', {class: 'zk-grab', 'aria-hidden': 'true'}), h('div', {class: 'zk-dh'}, h('h3', null, title), h('button', {type: 'button', class: 'zk-x', 'aria-label': 'Закрыть', onclick: close}, ic('x'))));
    const inner = h('div', {class: 'zk-db'}); d.append(inner);
    build(inner, close);
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    d.addEventListener('click', (e) => { if (e.target === d) close(); });
    document.getElementById('app').append(d); d.showModal();
    return {d, close};
  };
  const field = (label, el, hint) => h('label', {class: 'zk-f'}, h('span', null, label), el, hint ? h('small', null, hint) : null);
  const card = (...kids) => h('div', {class: 'zk-card'}, ...kids);
  const gh = (text, icon, cls) => h('div', {class: 'zk-gh' + (cls ? ' ' + cls : '')}, icon ? ic(icon) : null, text);
  const empty = (text) => h('p', {class: 'zk-empty'}, text);

  // ---------- Позиция: обсуждение и действия ----------
  const STP = {new: ['отправлено', 'b'], take: ['в работе', 'k'], ask: ['обсуждение', 'b'], no: ['не покупать', 'rd'], none: ['нет в наличии', 'rd'],
    bought: ['куплено', 'g'], got: ['получено', 'g'], missing: ['не пришло', 'or'], wrong: ['не тот товар', 'or'], cancel: ['отменено', 'k']};
  const stPill = (st) => P((STP[st] || STP.new)[1], (STP[st] || STP.new)[0]);
  const openItem = (i) => dialog(i.name + ' · ' + num(i.qty) + ' ' + unitShort(i.unit), (box, close) => {
    const r = i.req;
    box.append(h('p', {class: 'zk-sub'}, short(r.author_name) + ' · ' + dayLabel(r.created_at) + ' · ' + (NN.get(r.need) || '').toLowerCase()));
    if (r.extra) box.append(h('p', {class: 'zk-warn sm'}, ic('alert'), h('span', null, h('b', null, 'Дозаказ. '), r.reason || '')));
    if (i.detail) box.append(h('p', {class: 'zk-detail'}, ic('chat'), i.detail));
    const kv = card();
    kv.append(h('div', {class: 'zk-kv'}, h('span', null, 'Статус'), stPill(i.status)));
    if (i.prod && i.prod.price != null) kv.append(h('div', {class: 'zk-kv'}, h('span', null, 'Цена по списку'), h('b', null, som(i.prod.price) + ' / ' + unitShort(i.prod.unit))));
    if (i.prod && i.prod.last_price != null) kv.append(h('div', {class: 'zk-kv'}, h('span', null, 'Прошлая покупка'), h('b', null, som(i.prod.last_price) + (i.prod.last_at ? ' · ' + day(i.prod.last_at) : ''))));
    if (i.total != null && ['bought', 'got', 'missing', 'wrong'].includes(i.status)) kv.append(h('div', {class: 'zk-kv'}, h('span', null, 'Куплено'), h('b', null, num(i.bought_qty) + ' ' + unitShort(i.unit) + ' × ' + som(i.price) + ' = ' + som(i.total))));
    if (i.got_by) kv.append(h('div', {class: 'zk-kv'}, h('span', null, 'Приёмка'), h('b', null, short(i.got_by) + ' · ' + dayLabel(i.got_at) + (i.got_note ? ' · ' + i.got_note : ''))));
    box.append(kv);
    const closed = ['got', 'cancel'].includes(i.status), isBought = i.status === 'bought';
    if (CTRL && !closed && !isBought) {
      const qb = (kind, color, icon, label) => h('button', {type: 'button', class: 'zk-gb', onclick: () => say(kind)}, h('span', {class: 'zk-gbi', style: '--c:' + color}, ic(icon)), label);
      box.append(h('div', {class: 'zk-grid2'}, qb('ok', 'var(--green)', 'check', 'Можно покупать'), qb('no', 'var(--red)', 'x', 'Не покупать'),
        qb('cheaper', 'var(--orange)', 'down', 'Найти дешевле'), qb('why', 'var(--blue)', 'help', 'Зачем?')));
    }
    if (BUYER && BUYABLE.includes(i.status)) {
      box.append(h('div', {class: 'zk-row2'}, i.status === 'none'
        ? h('button', {type: 'button', class: 'zk-bt sec', onclick: () => setSt('new')}, 'Вернуть в список')
        : h('button', {type: 'button', class: 'zk-bt sec', onclick: () => say('none')}, 'Нет в наличии')));
    }
    if (isBought) box.append(recvActs(i, close));
    const msgs = h('div', {class: 'zk-msgs'});
    const cm = D.comments.filter((c) => c.item_id === i.id);
    cm.forEach((c) => msgs.append(h('div', {class: 'zk-msg' + (c.author === ME.email ? ' me' : '') + (c.kind !== 'text' ? ' k-' + c.kind : '')},
      h('small', null, (c.author === ME.email ? 'Вы' : short(c.author_name)) + ' · ' + dayLabel(c.created_at)), c.body)));
    if (cm.length) box.append(msgs);
    if (!closed) {
      const t = h('textarea', {rows: 1, placeholder: cm.length ? 'Написать…' : 'Вопрос или ответ…', maxlength: 1000});
      const send = async () => { if (!t.value.trim()) return; if (await run('zakup_comment', {p_item: i.id, p_kind: 'text', p_body: t.value})) reopen(); };
      box.append(h('div', {class: 'zk-input'}, t, h('button', {type: 'button', class: 'zk-snd', 'aria-label': 'Отправить', onclick: send}, ic('send'))));
    }
    function reopen() { close(); const x = D.items.find((y) => y.id === i.id); if (x) openItem(x); }
    async function say(kind) { if (await run('zakup_comment', {p_item: i.id, p_kind: kind, p_body: ''})) reopen(); }
    async function setSt(st) { if (await run('zakup_set', {p_item: i.id, p_status: st})) reopen(); }
  });
  // Несколько человек заказали одно и то же — сначала выбрать, чей заказ открыть
  const openGroup = (g) => {
    if (g.items.length === 1) { openItem(g.items[0]); return; }
    dialog(g.name + ' · ' + num(g.qty) + ' ' + unitShort(g.unit), (box, close) => {
      const c = card();
      g.items.forEach((i) => c.append(h('button', {type: 'button', class: 'zk-r tap', onclick: () => { close(); openItem(i); }},
        h('span', {class: 'zk-n'}, h('b', null, short(i.req.author_name)), h('small', null, dayLabel(i.req.created_at) + (i.detail ? ' · ' + i.detail : '')), i.req.extra ? h('small', {class: 'or'}, ic('alert'), 'Дозаказ: ' + (i.req.reason || '')) : null),
        h('span', {class: 'zk-q'}, num(i.qty), h('i', null, unitShort(i.unit))), i.comments ? h('span', {class: 'zk-cm'}, ic('chat'), i.comments) : null, ic('chevr', 'zk-chev'))));
      box.append(c);
    });
  };
  const recvActs = (i, after) => h('div', {class: 'zk-acts'},
    h('button', {type: 'button', class: 'zk-ab g', onclick: () => recv(i, 'got', after)}, 'Получили'),
    h('button', {type: 'button', class: 'zk-ab', onclick: () => recv(i, 'missing', after)}, 'Не пришло'),
    h('button', {type: 'button', class: 'zk-ab', onclick: () => recv(i, 'wrong', after)}, 'Не тот товар'));
  const recv = async (i, res, after) => {
    let note = '';
    if (res !== 'got') { note = prompt(res === 'missing' ? 'Что не пришло? Можно оставить пустым.' : 'Что не так? Например: «маленькие пачки»', ''); if (note === null) return; }
    if (await run('zakup_receive', {p_item: i.id, p_result: res, p_note: note}, res === 'got' ? 'Отмечено: получили' : 'Позиция вернулась закупщику') && after) after();
  };

  // ---------- «Заказать»: весь список галочками ----------
  let draft = store('draft2') || {need: 'next', reason: '', items: []};
  const saveDraft = () => store('draft2', draft);
  let query = '';
  const dkey = (p) => p.id ? 'p' + p.id : 'n' + norm(p.name);
  const inDraft = (k) => draft.items.find((x) => x.key === k);
  const lastQty = (p) => { const its = D.items.filter((i) => mine(i) && i.product_id === p.id).sort((a, b) => b.id - a.id); return its.length ? +its[0].qty : 1; };
  const toggle = (p) => {
    const k = dkey(p), ex = inDraft(k);
    if (ex) draft.items = draft.items.filter((x) => x !== ex);
    else draft.items.push({key: k, product_id: p.id || null, name: p.name, unit: p.unit || 'шт', grp: p.grp || 'other', qty: p.qty || (p.id ? lastQty(p) : 1), detail: ''});
    saveDraft();
  };
  const detailEdit = (it) => { const v = prompt('Уточнение для «' + it.name + '»: марка, вкус, размер', it.detail || ''); if (v === null) return; it.detail = v.trim().slice(0, 200); saveDraft(); render(); };
  let updBar = () => {};
  const stepper = (it) => {
    const q = h('input', {type: 'text', inputmode: 'decimal', class: 'zk-sq', value: num(it.qty), 'aria-label': 'Количество', onclick: (e) => e.stopPropagation(),
      onchange: () => { const v = parseFloat(q.value.replace(',', '.')); if (v > 0) it.qty = Math.round(v * 100) / 100; q.value = num(it.qty); saveDraft(); }});
    const step = (d) => {
      const v = Math.round((+it.qty + d) * 100) / 100;
      if (v <= 0) { draft.items = draft.items.filter((x) => x !== it); saveDraft(); render(); return; }
      it.qty = v; q.value = num(v); saveDraft();
    };
    return h('span', {class: 'zk-st', onclick: (e) => e.stopPropagation()}, h('button', {type: 'button', 'aria-label': 'Меньше', onclick: () => step(-1)}, '−'), q,
      h('i', null, unitShort(it.unit)), h('button', {type: 'button', 'aria-label': 'Больше', onclick: () => step(1)}, '+'));
  };
  const pRow = (p) => {
    const it = inDraft(dkey(p));
    return h('div', {class: 'zk-r tap' + (it ? ' on' : ''), onclick: () => { if (it) detailEdit(it); else { toggle(p); render(); } }},
      h('button', {type: 'button', class: 'zk-cb' + (it ? ' on' : ''), 'aria-label': it ? 'Убрать «' + p.name + '» из заказа' : 'Добавить «' + p.name + '» в заказ', onclick: (e) => { e.stopPropagation(); toggle(p); render(); }}, it ? ic('check') : null),
      h('span', {class: 'zk-n'}, h('b', null, p.name), it ? (it.detail ? h('small', {class: 'bl'}, ic('chat'), it.detail) : h('small', {class: 'mu'}, '+ уточнение')) : null),
      it ? stepper(it) : h('span', {class: 'zk-u'}, unitShort(p.unit)));
  };
  const viewOrder = () => {
    const wrap = h('div', {class: 'zk-order'});
    const extra = myPending().length > 0;
    if (extra) {
      const d = tripDate();
      wrap.append(h('div', {class: 'zk-warn'}, ic('alert'), h('span', null, h('b', null, 'У вас уже есть заказ' + (d ? ' на ' + day(d) : '') + ', его ещё не купили. '), 'Новый будет дозаказом — напишите, почему это не вошло в общий заказ.')));
    }
    const inp = h('input', {type: 'search', class: 'zk-search', placeholder: 'Найти продукт', value: query, autocomplete: 'off', enterkeyhint: 'search', 'aria-label': 'Найти продукт'});
    wrap.append(h('label', {class: 'zk-srch'}, ic('search'), inp));
    const listBox = h('div');
    wrap.append(listBox);
    const drawList = () => {
      const q = norm(query), lc = card();
      listBox.replaceChildren(lc);
      const prods = D.products.filter((p) => p.active);
      if (q) {
        const found = prods.filter((p) => norm(p.name).includes(q)).sort((a, b) => norm(a.name).indexOf(q) - norm(b.name).indexOf(q) || a.name.localeCompare(b.name, 'ru')).slice(0, 40);
        if (found.length) { lc.append(gh(found.some((p) => norm(p.name) === q) ? 'Найдено' : 'Похоже в списке')); found.forEach((p) => lc.append(pRow(p))); }
        if (!found.some((p) => norm(p.name) === q)) lc.append(newProduct(query.trim()));
        return;
      }
      // Новые продукты, которые человек добавил сам
      const fresh = draft.items.filter((x) => !x.product_id);
      if (fresh.length) { lc.append(gh('Добавлено вами', 'plus')); fresh.forEach((x) => lc.append(pRow({id: null, name: x.name, unit: x.unit, grp: 'other'}))); }
      // Часто заказываю: что этот человек заказывал за 90 дней
      const since = Date.now() - 90 * 864e5, cnt = new Map();
      D.items.forEach((i) => { if (mine(i) && i.product_id && new Date(i.req.created_at) > since) cnt.set(i.product_id, (cnt.get(i.product_id) || 0) + 1); });
      const fav = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => prodById.get(id)).filter((p) => p && p.active);
      const favIds = new Set(fav.map((p) => p.id));
      if (fav.length) { lc.append(gh('Часто заказываю', 'star')); fav.forEach((p) => lc.append(pRow(p))); }
      GORD.forEach((g) => {
        const ps = prods.filter((p) => p.grp === g && !favIds.has(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
        if (!ps.length) return;
        lc.append(gh(GRP[g])); ps.forEach((p) => lc.append(pRow(p)));
      });
      if (!prods.length && !fresh.length) lc.append(empty('Список продуктов пуст. Напишите название в поиске и добавьте.'));
    };
    inp.addEventListener('input', () => { query = inp.value; drawList(); });
    drawList();
    // Нижняя панель: срок, причина дозаказа, «Отправить»
    const bar = h('div', {class: 'zk-bar noprint'});
    let why = null;
    if (extra) {
      why = h('textarea', {rows: 1, maxlength: 300, value: draft.reason || '', placeholder: 'например: банкет на 20 человек, узнали сегодня', oninput: () => { draft.reason = why.value; saveDraft(); updBar(); }});
      bar.append(h('label', {class: 'zk-why'}, h('small', null, 'Почему не в общий заказ? Обязательно'), why));
    }
    const need = h('div', {class: 'zk-need'}, NEED.map(([k, l]) => h('button', {type: 'button', class: k === draft.need ? 'on' + (k === 'urgent' ? ' rd' : '') : '', 'data-need': k,
      onclick: () => { draft.need = k; saveDraft(); need.querySelectorAll('button').forEach((b) => { b.className = b.dataset.need === k ? 'on' + (k === 'urgent' ? ' rd' : '') : ''; }); }}, l)));
    const send = h('button', {type: 'button', class: 'zk-bt' + (extra ? ' or' : '')});
    updBar = () => {
      const n = draft.items.length, noWhy = extra && !(draft.reason || '').trim();
      send.disabled = !n || noWhy;
      send.replaceChildren(...[ic('send'), extra ? 'Отправить дозаказ' : 'Отправить закупщику', n ? h('em', null, n) : null].filter(Boolean));
      send.title = !n ? 'Отметьте продукты галочками' : noWhy ? 'Напишите причину дозаказа' : '';
    };
    updBar();
    send.onclick = async () => {
      if (send.disabled) return;
      send.disabled = true;
      const ok = await run('zakup_create', {p_need: draft.need, p_note: '', p_reason: extra ? draft.reason : null,
        p_items: draft.items.map((x) => ({product_id: x.product_id, name: x.name, unit: x.unit, qty: x.qty, detail: x.detail || ''}))}, extra ? 'Дозаказ отправлен' : 'Заказ отправлен');
      if (ok) { draft = {need: 'next', reason: '', items: []}; saveDraft(); query = ''; go('mine'); } else updBar();
    };
    bar.append(need, send);
    wrap.append(bar);
    return wrap;
  };
  const newProduct = (name) => {
    let unit = 'шт', qty = 1;
    const nm = name.replace(/^./, (c) => c.toUpperCase());
    const units = h('div', {class: 'zk-units'});
    const drawUnits = () => units.replaceChildren(...UNITS.map((u) => h('button', {type: 'button', class: u === unit ? 'on' : '', onclick: () => { unit = u; drawUnits(); }}, u)));
    drawUnits();
    const qv = h('b', null, num(qty));
    const st = h('span', {class: 'zk-st'}, h('button', {type: 'button', 'aria-label': 'Меньше', onclick: () => { qty = Math.max(1, qty - 1); qv.textContent = num(qty); }}, '−'), qv,
      h('button', {type: 'button', 'aria-label': 'Больше', onclick: () => { qty += 1; qv.textContent = num(qty); }}, '+'));
    return h('div', {class: 'zk-np'},
      h('div', {class: 'zk-nph'}, ic('plus'), '«' + nm + '» — нет в списке'),
      h('p', null, 'Добавьте сами. Продукт попадёт в общий список, в следующий раз его найдут все.'),
      h('div', {class: 'zk-npl'}, units, st),
      h('button', {type: 'button', class: 'zk-bt', onclick: () => {
        const k = 'n' + norm(nm);
        if (!inDraft(k)) draft.items.push({key: k, product_id: null, name: nm, unit, grp: 'other', qty, detail: ''});
        saveDraft(); query = ''; render(); toast('Добавлено: ' + nm);
      }}, ic('plus'), 'Добавить в заказ'));
  };

  // ---------- «Мои заказы»: замок, приёмка, полученное ----------
  let showOthers = false;
  const viewMine = () => {
    const wrap = h('div');
    const mineBought = bought(true), others = bought(false);
    if (mineBought.length || others.length) {
      const c = card(mineBought.length ? h('div', {class: 'zk-ch'}, h('b', null, 'Закупщик купил — проверьте'), P('or', mineBought.length)) : null);
      const rowB = (i, who) => [h('div', {class: 'zk-r two tap', onclick: () => openItem(i)}, h('span', {class: 'zk-n'}, h('b', null, i.name),
        h('small', null, (who ? short(i.req.author_name) + ' · ' : '') + 'куплено ' + day(i.bought_at) + (i.detail ? ' · ' + i.detail : ''))), h('span', {class: 'zk-q'}, num(i.bought_qty || i.qty), h('i', null, unitShort(i.unit)))), recvActs(i)];
      mineBought.forEach((i) => c.append(...rowB(i, false)));
      if (others.length) {
        c.append(h('button', {type: 'button', class: 'zk-foot link' + (mineBought.length ? '' : ' first'), onclick: () => { showOthers = !showOthers; render(); }}, (showOthers ? 'Скрыть купленное для других' : 'Купленное для других: ' + others.length)));
        if (showOthers) others.forEach((i) => c.append(...rowB(i, true)));
      }
      wrap.append(c);
    }
    const reqs = D.requests.filter((r) => r.author === ME.email).sort((a, b) => b.id - a.id);
    const OPENST = BUYABLE.concat('no');
    reqs.forEach((r) => {
      const its = D.items.filter((i) => i.request_id === r.id && OPENST.includes(i.status));
      if (!its.length) return;
      const c = card(h('div', {class: 'zk-ch'}, h('b', null, dayLabel(r.created_at)), r.extra ? P('or', 'Дозаказ') : P('b', 'Отправлено')));
      if (r.extra && r.reason) c.append(h('p', {class: 'zk-reason'}, 'Причина: ' + r.reason));
      its.forEach((i) => c.append(h('div', {class: 'zk-r tap', onclick: () => openItem(i)}, h('span', {class: 'zk-n'}, h('b', null, i.name), i.detail ? h('small', null, i.detail) : null,
        i.last_comment ? h('small', {class: 'bl'}, ic('chat'), i.last_comment) : null),
        h('span', {class: 'zk-q'}, num(i.qty), h('i', null, unitShort(i.unit))), i.status === 'new' ? h('span', {class: 'zk-lk', title: 'Отправлено, менять нельзя'}, ic('lock')) : stPill(i.status))));
      c.append(h('div', {class: 'zk-foot'}, ic('lock'), 'Отправлено — менять нельзя. Забыли — новый заказ с причиной'));
      wrap.append(c);
    });
    const since = Date.now() - 14 * 864e5;
    const got = D.items.filter((i) => mine(i) && i.status === 'got' && new Date(i.got_at) > since).sort((a, b) => new Date(b.got_at) - new Date(a.got_at)).slice(0, 12);
    if (got.length) {
      const c = card(h('div', {class: 'zk-ch'}, h('b', null, 'Получено'), h('small', null, 'за 2 недели')));
      got.forEach((i) => c.append(h('div', {class: 'zk-r dim tap', onclick: () => openItem(i)}, h('span', {class: 'zk-n'}, h('b', null, i.name), h('small', null, day(i.got_at))),
        h('span', {class: 'zk-q'}, num(i.bought_qty || i.qty), h('i', null, unitShort(i.unit))), h('span', {class: 'zk-lk'}, ic('lock')))));
      wrap.append(c);
    }
    if (!wrap.childElementCount) wrap.append(card(empty('Вы ещё ничего не заказывали. Откройте «' + (MODE === 'staff' ? 'Заказать' : 'Новый заказ') + '».')));
    return wrap;
  };

  // ---------- «Купить» (закупщик) ----------
  const sel = new Set();
  const groupRow = (g, withCb) => {
    const on = withCb && sel.has(g.key);
    const r = h('div', {class: 'zk-r tap' + (on ? ' on' : ''), onclick: () => openGroup(g)});
    if (withCb) r.append(h('button', {type: 'button', class: 'zk-cb' + (on ? ' on' : ''), 'aria-label': on ? 'Снять отметку' : 'Отметить купленным', onclick: (e) => { e.stopPropagation(); if (sel.has(g.key)) sel.delete(g.key); else sel.add(g.key); render(); }}, on ? ic('check') : null));
    const cm = g.items.reduce((s, i) => s + (i.comments || 0), 0);
    r.append(h('span', {class: 'zk-n'}, h('b', null, g.name), h('small', null, whoLine(g)), flags(g)));
    if (!withCb && g.need === 'urgent') r.append(P('rd', 'срочно'));
    if (cm) r.append(h('span', {class: 'zk-cm', title: 'Комментарии'}, ic('chat'), cm));
    r.append(h('span', {class: 'zk-q'}, num(g.qty), h('i', null, unitShort(g.unit))));
    return r;
  };
  const viewBuy = () => {
    const wrap = h('div', {class: 'zk-buy'});
    const groups = buyGroups();
    [...sel].forEach((k) => { if (!groups.some((g) => g.key === k)) sel.delete(k); });
    if (!groups.length) { wrap.append(card(empty('Покупать сейчас нечего. Новые заказы появятся здесь.'))); return wrap; }
    const c = card();
    NEEDG.forEach(([k, label, icon]) => {
      const gs = groups.filter((g) => g.need === k); if (!gs.length) return;
      c.append(gh(label, icon, k === 'urgent' ? 'rd' : ''));
      gs.forEach((g) => c.append(groupRow(g, BUYER)));
    });
    wrap.append(c);
    if (BUYER) {
      const chosen = groups.filter((g) => sel.has(g.key));
      wrap.append(h('div', {class: 'zk-bar noprint'}, h('div', {class: 'zk-btns'},
        h('button', {type: 'button', class: 'zk-bt sec', disabled: !chosen.length, onclick: async () => {
          const its = chosen.flatMap((g) => g.items).filter((i) => i.status !== 'none');
          if (!its.length || !confirm('Отметить «нет в наличии»: ' + chosen.length + ' поз.?')) return;
          for (const i of its) { try { await api.rpc('zakup_set', {p_item: i.id, p_status: 'none'}); } catch (e) { fail(e); break; } }
          sel.clear(); await load(); render(); toast('Отмечено: нет в наличии');
        }}, 'Нет в наличии'),
        h('button', {type: 'button', class: 'zk-bt', disabled: !chosen.length, onclick: () => receiptDialog(chosen)}, ic('receipt'), 'Внести чек', chosen.length ? h('em', null, chosen.length) : null))));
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
  const receiptDialog = (groups) => dialog('Чек', (box, close) => {
    let photo = null;
    box.append(h('p', {class: 'zk-sub'}, groups.length + ' поз. Купил меньше — исправьте количество, остаток останется в «Купить».'));
    const pf = h('input', {type: 'file', accept: 'image/*', capture: 'environment', hidden: true});
    const prev = h('button', {type: 'button', class: 'zk-photo', onclick: () => pf.click()}, ic('cam'), h('span', null, 'Сфотографировать чек'));
    pf.onchange = async () => {
      if (!pf.files[0]) return;
      try { photo = await shrink(pf.files[0]); prev.replaceChildren(h('img', {src: photo.preview, alt: 'Фото чека'}), h('span', null, 'Фото готово · заменить')); prev.classList.add('done'); } catch (e) { fail(e); }
    };
    box.append(prev, pf);
    const shops = [...new Set(D.receipts.slice().reverse().map((r) => r.shop).filter(Boolean))].slice(0, 5);
    const shop = h('input', {type: 'text', placeholder: 'например, Ошский рынок', maxlength: 80, list: 'zk-shops', class: 'zk-shop'});
    box.append(field('Магазин', shop), h('datalist', {id: 'zk-shops'}, shops.map((s) => h('option', {value: s}))));
    const lines = card(), rows = [], totalEl = h('b');
    const recalc = () => { let t = 0; rows.forEach((r) => { t += r.q() * r.p() || 0; r.hint(); }); totalEl.textContent = som(t); };
    groups.forEach((g) => {
      const last = g.prod ? g.prod.last_price : null, list = g.prod ? g.prod.price : null, base = last != null ? last : list;
      const q = h('input', {type: 'text', inputmode: 'decimal', value: num(g.qty), class: 'zk-in zk-lq', 'aria-label': 'Сколько купил: ' + g.name});
      const p = h('input', {type: 'text', inputmode: 'decimal', value: base != null ? num(base) : '', class: 'zk-in zk-pr', placeholder: 'цена', 'aria-label': 'Цена за единицу: ' + g.name});
      const hint = h('small');
      const r = {g, q: () => parseFloat(q.value.replace(',', '.')) || 0, p: () => parseFloat(p.value.replace(',', '.')) || 0,
        hint: () => {
          const v = r.p(), parts = [];
          hint.className = '';
          if (v && base != null) {
            const d = Math.round((v / base - 1) * 100);
            parts.push(d > 3 ? (last != null ? 'прошлый раз ' : 'по списку ') + num(base) + ' · дороже на ' + d + '%' : d < -3 ? (last != null ? 'прошлый раз ' : 'по списку ') + num(base) + ' · дешевле' : (last != null ? 'прошлый раз ' : 'по списку ') + num(base));
            if (d > 3) hint.className = 'or';
          } else if (base == null) parts.push('цены раньше не было');
          if (r.q() > 0 && r.q() < g.qty) parts.push('остаток ' + num(g.qty - r.q()) + ' останется');
          hint.textContent = parts.join(' · ');
        }};
      q.oninput = recalc; p.oninput = recalc; rows.push(r);
      lines.append(h('div', {class: 'zk-r zk-line'}, h('span', {class: 'zk-n'}, h('b', null, g.name), h('small', {class: 'mu'}, 'просили ' + num(g.qty) + ' ' + unitShort(g.unit)), hint),
        h('label', {class: 'zk-lbl'}, q, h('i', null, unitShort(g.unit))), h('label', {class: 'zk-lbl'}, p, h('i', null, 'сом'))));
    });
    lines.append(h('div', {class: 'zk-sum'}, h('span', null, 'Итого'), totalEl));
    box.append(lines);
    const b = balance();
    box.append(h('p', {class: 'zk-sub'}, 'Сумма спишется с подотчёта. Сейчас на руках: ' + som(b.left) + '.'));
    recalc();
    const save = h('button', {type: 'button', class: 'zk-bt'}, ic('check'), 'Сохранить чек');
    save.onclick = async () => {
      const bad = rows.find((r) => r.q() <= 0 || r.p() <= 0);
      if (bad) { alert('Проверьте количество и цену: ' + bad.g.name); return; }
      if (!photo && !confirm('Сохранить без фото чека? Бухгалтеру нужен чек.')) return;
      save.disabled = true; save.textContent = 'Сохраняем…';
      let path = null;
      try { if (photo) path = await api.upload(photo.blob); } catch (e) { save.disabled = false; save.textContent = 'Сохранить чек'; fail(e); return; }
      // Купленное количество раскладываем по заказам: сначала самые ранние
      const out = [];
      rows.forEach((r) => {
        let rem = r.q();
        r.g.items.forEach((i, k) => {
          const last = k === r.g.items.length - 1, a = last ? rem : Math.min(rem, +i.qty);
          if (a > 0) out.push({item: i.id, qty: Math.round(a * 1000) / 1000, price: r.p()});
          rem = Math.round((rem - a) * 1000) / 1000;
        });
      });
      const ok = await run('zakup_receipt', {p_shop: shop.value, p_money: 'advance', p_photo: path, p_lines: out}, 'Чек сохранён');
      if (ok) { sel.clear(); close(); render(); } else { save.disabled = false; save.textContent = 'Сохранить чек'; }
    };
    box.append(save);
  }, 'wide');

  // ---------- «Чеки и деньги» / «Деньги» ----------
  const WAY = {transfer: 'Перевод', cash: 'Наличные', return: 'Возврат остатка'};
  const viewMoney = () => {
    const wrap = h('div'), b = balance();
    wrap.append(h('div', {class: 'zk-big'}, h('small', null, MODE === 'buyer' ? 'У вас на руках' : 'У закупщика на руках'), h('b', null, som(b.left)),
      h('div', {class: 'zk-kv'}, h('span', null, 'Выдано всего'), h('b', null, som(b.given))),
      h('div', {class: 'zk-kv'}, h('span', null, 'По чекам'), h('b', null, som(b.spent)))));
    if (CTRL) wrap.append(h('div', {class: 'zk-btns zk-mb noprint'}, h('button', {type: 'button', class: 'zk-bt', onclick: () => moneyDialog('transfer')}, ic('plus'), 'Выдать деньги'),
      h('button', {type: 'button', class: 'zk-bt sec', onclick: () => moneyDialog('return')}, 'Возврат')));
    const rc = card(gh('Чеки' + (b.notHanded.length ? ' · не сдано ' + b.notHanded.length : ''), 'receipt'));
    if (!D.receipts.length) rc.append(empty('Чеков пока нет.'));
    D.receipts.slice().sort((a, b2) => b2.id - a.id).slice(0, 60).forEach((r) => {
      const n = D.items.filter((i) => i.receipt_id === r.id).length;
      const row = h('div', {class: 'zk-r tap' + (CTRL && r.handed ? ' on' : ''), onclick: () => receiptView(r)});
      if (CTRL) row.append(h('button', {type: 'button', class: 'zk-cb' + (r.handed ? ' on' : ''), 'aria-label': r.handed ? 'Чек сдан — снять отметку' : 'Отметить: бумажный чек сдан', title: 'Бумажный чек получен',
        onclick: (e) => { e.stopPropagation(); run('zakup_handed', {p_receipt: r.id, p_value: !r.handed}, r.handed ? 'Отметка снята' : 'Чек сдан'); }}, r.handed ? ic('check') : null));
      else row.append(h('span', {class: 'zk-mi'}, ic('receipt')));
      row.append(h('span', {class: 'zk-n'}, h('b', null, r.shop || 'Магазин не указан'), h('small', null, dayLabel(r.created_at) + ' · ' + n + ' поз.' + (r.photo ? ' · фото' : ' · без фото') + (CTRL && r.handed ? ' · сдан' : ''))),
        h('span', {class: 'zk-q'}, sum0(r.total)));
      if (!CTRL) row.append(r.handed ? P('g', 'сдан') : P('or', 'не сдан'));
      rc.append(row);
    });
    if (CTRL && D.receipts.length) rc.append(h('div', {class: 'zk-foot'}, ic('check'), 'Галочка — бумажный чек получен. Нажмите на чек — фото и позиции.'));
    wrap.append(rc);
    const mc = card(gh(MODE === 'buyer' ? 'Деньги от бухгалтера' : 'Выдано закупщику', 'wallet'));
    if (!D.money.length) mc.append(empty(CTRL ? 'Записей пока нет. Нажмите «Выдать деньги», когда переведёте или выдадите деньги на закуп.' : 'Записей пока нет.'));
    D.money.slice().sort((a, b2) => b2.id - a.id).slice(0, 60).forEach((m) => mc.append(h('div', {class: 'zk-r'}, h('span', {class: 'zk-mi'}, ic('wallet')),
      h('span', {class: 'zk-n'}, h('b', null, WAY[m.way]), h('small', null, short(m.author_name) + ' · ' + day(m.at) + (m.note ? ' · ' + m.note : ''))),
      h('span', {class: 'zk-q' + (m.amount < 0 ? ' neg' : '')}, (m.amount < 0 ? '− ' : '') + sum0(Math.abs(m.amount))))));
    wrap.append(mc);
    return wrap;
  };
  const receiptView = (r) => dialog((r.shop || 'Чек') + ' · ' + dayLabel(r.created_at), (box) => {
    box.append(h('p', {class: 'zk-sub'}, short(r.buyer_name) + (r.handed ? ' · бумажный чек сдан' : ' · бумажный чек не сдан')));
    if (r.photo) box.append(h('button', {type: 'button', class: 'zk-bt sec', onclick: async () => { try { window.open(await api.photo(r.photo), '_blank', 'noopener'); } catch (e) { fail(e); } }}, ic('cam'), 'Открыть фото чека'));
    const c = card();
    D.items.filter((i) => i.receipt_id === r.id).forEach((i) => c.append(h('div', {class: 'zk-r'}, h('span', {class: 'zk-n'}, h('b', null, i.name),
      h('small', null, num(i.bought_qty) + ' ' + unitShort(i.unit) + ' × ' + som(i.price) + ' · ' + short(i.req.author_name))), h('span', {class: 'zk-q'}, sum0(i.total)))));
    c.append(h('div', {class: 'zk-sum'}, h('span', null, 'Итого'), h('b', null, som(r.total))));
    box.append(c);
  });
  const moneyDialog = (start) => dialog('Подотчёт закупщика', (box, close) => {
    let way = start || 'transfer';
    const a = h('input', {type: 'text', inputmode: 'decimal', placeholder: 'сумма, сом', class: 'zk-amount'});
    const n = h('input', {type: 'text', placeholder: 'например: на закуп 29.12', maxlength: 200});
    const ways = h('div', {class: 'zk-need'});
    const drawWays = () => ways.replaceChildren(...[['transfer', 'Перевод'], ['cash', 'Наличные'], ['return', 'Возврат']].map(([k, l]) => h('button', {type: 'button', class: k === way ? 'on' : '', onclick: () => { way = k; drawWays(); }}, l)));
    drawWays();
    box.append(field('Как', ways), field('Сумма', a), field('Пояснение', n),
      h('button', {type: 'button', class: 'zk-bt', onclick: async () => {
        const v = parseFloat(a.value.replace(',', '.').replace(/\s/g, ''));
        if (!(v > 0)) { alert('Введите сумму.'); return; }
        if (await run('zakup_money_add', {p_amount: v, p_way: way, p_note: n.value}, 'Записано')) close();
      }}, 'Записать'));
  });

  // ---------- «Заявки» (владелец, бухгалтер) ----------
  const viewReq = () => {
    const wrap = h('div'), b = balance();
    const waiting = D.items.filter((i) => ['new', 'take', 'ask', 'missing', 'wrong'].includes(i.status)).length;
    wrap.append(h('div', {class: 'zk-tiles'},
      h('div', {class: 'zk-tile'}, h('b', null, waiting), h('small', null, 'ждут покупки')),
      h('div', {class: 'zk-tile'}, h('b', null, sum0(b.left)), h('small', null, 'сом у закупщика')),
      h('div', {class: 'zk-tile' + (b.notHanded.length ? ' or' : '')}, h('b', null, b.notHanded.length), h('small', null, 'чеков не сдано'))));
    const att = attention();
    const c = card();
    if (att.length) {
      c.append(gh('Посмотрите', 'alert', 'or'));
      att.slice(0, 12).forEach((a) => c.append(h('div', {class: 'zk-r tap', onclick: () => openItem(a.i)}, h('span', {class: 'zk-n'}, h('b', null, a.title), h('small', {class: a.kind}, a.sub)), ic('chevr', 'zk-chev'))));
      if (att.length > 12) c.append(h('p', {class: 'zk-empty'}, 'и ещё ' + (att.length - 12)));
    }
    const groups = merge(D.items.filter((i) => BUYABLE.includes(i.status) && i.status !== 'none'));
    c.append(gh('Ждут покупки'));
    if (!groups.length) c.append(empty('Сейчас всё куплено.'));
    groups.sort((x, y) => (x.need === 'urgent' ? 0 : 1) - (y.need === 'urgent' ? 0 : 1)).forEach((g) => c.append(groupRow(g, false)));
    wrap.append(c);
    return wrap;
  };

  // ---------- «История» ----------
  const viewHist = () => {
    const c = card(gh('Кто, что и когда', 'hist'));
    if (!D.events.length) c.append(empty('Пока пусто.'));
    D.events.slice(0, 100).forEach((e) => c.append(h('div', {class: 'zk-r'}, h('span', {class: 'zk-n'}, h('b', null, e.action + (e.body ? ': ' + e.body : '')), h('small', null, short(e.actor_name) + ' · ' + dayLabel(e.at))))));
    return c;
  };

  // ---------- «Список продуктов» ----------
  let listQ = '';
  const viewList = () => {
    const wrap = h('div');
    const q = h('input', {type: 'search', class: 'zk-search', placeholder: 'Найти в списке', value: listQ, 'aria-label': 'Найти в списке'});
    wrap.append(h('div', {class: 'zk-tools'}, h('label', {class: 'zk-srch'}, ic('search'), q), h('button', {type: 'button', class: 'zk-bt sm', onclick: () => prodDialog(null)}, ic('plus'), 'Добавить')));
    const c = card(); wrap.append(c);
    const draw = () => {
      c.replaceChildren();
      const nq = norm(listQ);
      GORD.forEach((g) => {
        const ps = D.products.filter((p) => p.grp === g && (!nq || norm(p.name).includes(nq))).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
        if (!ps.length) return;
        c.append(gh(GRP[g] + ' · ' + ps.length));
        ps.forEach((p) => c.append(h('div', {class: 'zk-r tap' + (p.active ? '' : ' dim'), onclick: () => prodDialog(p)}, h('span', {class: 'zk-n'}, h('b', null, p.name),
          h('small', null, unitShort(p.unit) + ' · ' + (p.price != null ? 'по списку ' + som(p.price) : 'цены нет') + (p.last_price != null ? ' · последняя ' + som(p.last_price) : '') + (p.active ? '' : ' · скрыт'))),
          ic('edit', 'zk-chev'))));
      });
      if (!c.childElementCount) c.append(empty('Ничего не найдено.'));
    };
    q.addEventListener('input', () => { listQ = q.value; draw(); });
    draw();
    return wrap;
  };
  const prodDialog = (p) => dialog(p ? 'Продукт' : 'Новый продукт', (box, close) => {
    const n = h('input', {type: 'text', value: p ? p.name : '', maxlength: 120});
    const u = h('input', {type: 'text', value: p ? p.unit : 'шт', maxlength: 20, list: 'zk-units'});
    const ul = h('datalist', {id: 'zk-units'}, ['шт', 'кг', 'л', 'пачка', 'упаковка', 'блок', 'коробка', 'банка', 'ведро', 'лоток', 'пучок', 'м'].map((x) => h('option', {value: x})));
    const g = h('select', null, Object.entries(GRP).map(([k, v]) => h('option', {value: k, selected: p ? p.grp === k : k === 'other'}, v)));
    const pr = h('input', {type: 'text', inputmode: 'decimal', value: p && p.price != null ? num(p.price) : '', placeholder: 'сом за единицу'});
    const act = h('input', {type: 'checkbox', checked: p ? p.active : true});
    box.append(field('Название', n), field('Единица', u), ul, field('Группа', g), field('Цена по списку', pr),
      h('label', {class: 'zk-chk'}, act, h('span', null, 'Показывать в списке для заказа')),
      h('button', {type: 'button', class: 'zk-bt', onclick: async () => {
        const v = pr.value.trim() ? parseFloat(pr.value.replace(',', '.')) : null;
        if (await run('zakup_product_save', {p_id: p ? p.id : null, p_name: n.value, p_unit: u.value, p_grp: g.value, p_price: v, p_active: act.checked}, 'Сохранено')) close();
      }}, 'Сохранить'));
  });

  // ---------- Отрисовка ----------
  const render = () => {
    nav.querySelectorAll('[data-zk]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.zk === view)));
    top.replaceChildren(topBox());
    if (status === 'loading') { body.replaceChildren(card(empty('Загрузка…'))); return; }
    if (status === 'error') { body.replaceChildren(card(empty('Не удалось загрузить данные закупа. Проверьте интернет и обновите страницу.'))); return; }
    const y = window.scrollY;
    const V = {order: viewOrder, mine: viewMine, buy: viewBuy, money: viewMoney, req: viewReq, list: viewList, hist: viewHist}[view] || viewMine;
    const kids = [];
    if (EXN.has(view) && !MAIN.some((m) => m[0] === view)) kids.push(h('div', {class: 'zk-back noprint'}, h('button', {type: 'button', class: 'link', onclick: () => go(MAIN[0][0])}, ic('back'), 'Назад'), h('b', null, EXN.get(view))));
    kids.push(V());
    body.replaceChildren(...kids);
    window.scrollTo(0, y);
    badges();
  };
  const visible = () => !tab.hidden && document.visibilityState === 'visible';
  window.kxZakupOpen = async () => { render(); await load(); render(); };
  // Свежие данные: раз в минуту, пока раздел открыт; значки — раз в 3 минуты
  let tick = 0;
  setInterval(async () => {
    tick++;
    const dlgOpen = document.querySelector('dialog.zk-dlg[open]'), typing = body.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    const picking = view === 'order' && draft.items.length;
    if (visible() && !dlgOpen && !typing && !picking) { await load(); render(); } else if (tick % 3 === 0 && document.visibilityState === 'visible') { await load(); if (visible() && !dlgOpen && !typing) badges(); }
  }, 60000);
  load().then(() => { if (!tab.hidden) render(); });
  if (!tab.hidden) render();
})();
