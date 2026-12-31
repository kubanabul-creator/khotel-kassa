{
// Тема
const THEME_KEY = 'kx-theme';
let saved = 'auto';
try { saved = localStorage.getItem(THEME_KEY) || 'auto'; } catch (e) {}
const applyTheme = (t, save) => {
  document.querySelectorAll('.kx').forEach((el) => {
    el.classList.toggle('kx-light', t === 'light');
    el.classList.toggle('kx-dark', t === 'dark');
  });
  document.querySelectorAll('.kx .seg button[data-theme]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === t)));
  if (save) { try { localStorage.setItem(THEME_KEY, t); } catch (e) {} }
};
applyTheme(saved, false);
document.querySelectorAll('.kx .seg button[data-theme]').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.theme, true)));

// Вкладки
const TABS = ['overview', 'rooms', 'anom', 'income', 'expenses', 'avans', 'buh', 'onec', 'zakup', 'tabel', 'mail', 'week', 'analytics', 'audit', 'access', 'limits'];
let current = 'overview';
const PERMS = window.kxPerms || [];
const ALLOWED = TABS.filter((t) => PERMS.includes(t) || (t === 'tabel' && PERMS.includes('tabel_cal')) || (t === 'zakup' && ['zakup_buy', 'zakup_ctrl'].some((x) => PERMS.includes(x)))
  || (t === 'limits' && ['overview', 'expenses', 'analytics'].some((x) => PERMS.includes(x))));
if (!ALLOWED.length) ALLOWED.push('overview');
document.querySelectorAll('.kx .tabs [data-tab]').forEach((b) => { b.hidden = !ALLOWED.includes(b.dataset.tab); });
// «Неделя» живёт внутри «Аналитики»: отдельный пункт меню — только если аналитики нет
const wkBtn = document.querySelector('.kx .tabs [data-tab="week"]'); if (wkBtn && ALLOWED.includes('analytics')) wkBtn.hidden = true;
// Заголовок группы прячется, если в ней нет видимых пунктов
document.querySelectorAll('.kx .tabs .tabsec').forEach((h) => {
  let n = h.nextElementSibling, any = false;
  while (n && !n.classList.contains('tabsec')) { if (n.dataset.tab && !n.hidden) any = true; n = n.nextElementSibling; }
  h.hidden = !any;
});
// Виден один раздел (например, только «Закуп»): на телефоне вместо переключателя разделов — кнопка профиля (тема и «Выйти»),
// под «K Hotel» — имя сотрудника
if (ALLOWED.length === 1) {
  const appEl = document.getElementById('app'); if (appEl) appEl.classList.add('one-tab');
  const sm = document.querySelector('.kx .side .brand small'); if (sm && window.kxMe && window.kxMe.note) sm.textContent = window.kxMe.note;
  const mb = document.getElementById('menu-btn');
  if (mb) {
    mb.setAttribute('aria-label', 'Профиль и выход'); mb.title = 'Профиль и выход';
    mb.insertAdjacentHTML('afterbegin', '<svg class="i one-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>');
  }
}
let anLast = 'week';
try { anLast = localStorage.getItem('kx-an') || 'week'; } catch (e) {}
if (!window.kxPerms || (!window.kxPerms.length && window.kxRole !== 'owner')) {
  const m = document.querySelector('.kx .main');
  if (m && window.kxPerms) { const p = document.createElement('div'); p.className = 'card'; p.innerHTML = '<h2>Нет доступных разделов</h2><p class="sub">Владелец ещё не открыл вам ни одного раздела. Обратитесь к нему и обновите страницу.</p>'; m.prepend(p); }
}
const showTab = (id) => {
  if (!ALLOWED.includes(id)) id = ALLOWED.includes('overview') ? 'overview' : ALLOWED[0];
  current = id;
  const menuId = id === 'week' && ALLOWED.includes('analytics') ? 'analytics' : id;
  document.querySelectorAll('.kx .tabs [data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === menuId)));
  if (id === 'week' || id === 'analytics') {
    if (id === 'week') anLast = 'week'; else if (anLast === 'week') anLast = 'forecast';
    try { localStorage.setItem('kx-an', anLast); } catch (e) {}
    document.querySelectorAll('#tab-analytics > .card[data-an]').forEach((c) => { c.hidden = c.dataset.an !== anLast; });
    document.querySelectorAll('.kx .anav [data-an]').forEach((x) => {
      x.hidden = x.dataset.an === 'week' ? !ALLOWED.includes('week') : !ALLOWED.includes('analytics');
      x.setAttribute('aria-pressed', String(x.dataset.an === anLast));
    });
  }
  document.querySelectorAll('.kx section.tab').forEach((s) => { s.hidden = s.id !== 'tab-' + id; });
  document.querySelectorAll('.kx .period-only').forEach((e) => { e.hidden = ['week', 'rooms', 'tabel', 'buh', 'onec', 'zakup', 'mail', 'audit', 'access', 'limits'].includes(id); });
  document.querySelectorAll('.kx .week-only').forEach((e) => { e.hidden = id !== 'week'; });
  document.querySelectorAll('.kx .head .print-btn').forEach((e) => { e.hidden = ['rooms', 'anom', 'tabel', 'buh', 'onec', 'zakup', 'mail', 'audit', 'access', 'limits'].includes(id); });
  dash.setLink('tab-' + id);
  const H1 = {overview: 'Обзор', rooms: 'Номера', anom: 'Нестыковки', income: 'Поступления', expenses: 'Расходы', avans: 'Авансы и выдачи', buh: 'Бухгалтерия', onec: '1С', zakup: 'Закуп', tabel: 'Персонал', mail: 'Почта отеля', week: 'Аналитика', analytics: 'Аналитика', access: 'Доступы', audit: 'Журнал изменений', limits: 'Пороги и лимиты'};
  const h1 = document.querySelector('#app .head h1'); if (h1) h1.textContent = H1[id] || 'Движение денег';
  const tb = document.querySelector('.kx .tabs [data-tab="' + menuId + '"]'), mc = document.getElementById('menu-cur');
  if (tb && mc) { const c = tb.cloneNode(true); c.querySelectorAll('.tbadge').forEach((x) => x.remove()); mc.textContent = c.textContent.trim(); }
  const sd = document.querySelector('.kx .side'); if (sd) { sd.classList.remove('open'); const mb = document.getElementById('menu-btn'); if (mb) mb.setAttribute('aria-expanded', 'false'); }
  if (window.kxRerender) window.kxRerender();
  if (id === 'audit' && window.kxAuditOpen) window.kxAuditOpen();
  if (id === 'access' && window.kxAccessOpen) window.kxAccessOpen();
  if (id === 'zakup' && window.kxZakupOpen) window.kxZakupOpen();
  // В «Закупе» справка о кассе и время загрузки таблицы не нужны
  ['method', 'loaded-at'].forEach((x) => { const e = document.getElementById(x); if (e) e.hidden = id === 'zakup'; });
};
window.kxShowTab = showTab;
// Телефон: разделы в выпадающем меню
const menuBtn = document.getElementById('menu-btn');
if (menuBtn) {
  menuBtn.addEventListener('click', () => {
    const sd = menuBtn.closest('.side'), open = !sd.classList.contains('open');
    sd.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (e) => { const sd = menuBtn.closest('.side'); if (sd.classList.contains('open') && !sd.contains(e.target)) { sd.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); } });
}
document.querySelectorAll('.kx .tabs [data-tab]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.tab === 'analytics' && anLast === 'week' && ALLOWED.includes('week')) showTab('week'); else showTab(b.dataset.tab);
}));
document.querySelectorAll('.kx .anav [data-an]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.an === 'week') showTab('week'); else { anLast = b.dataset.an; showTab('analytics'); }
}));
document.querySelectorAll('.kx [data-goto]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.goto)));
const fromHash = (location.hash || '').replace('#tab-', '');
showTab(ALLOWED.includes(fromHash) ? fromHash : ALLOWED[0]);
// Печать: весь отчёт или одна вкладка (кнопка с data-print-tab)
let printOnly = null;
window.addEventListener('beforeprint', () => {
  document.querySelectorAll('.kx section.tab').forEach((s) => { s.hidden = !!printOnly && s.id !== 'tab-' + printOnly; });
  document.querySelectorAll('.kx').forEach((k) => k.classList.toggle('print-one', !!printOnly));
});
window.addEventListener('afterprint', () => {
  printOnly = null;
  document.querySelectorAll('.kx').forEach((k) => k.classList.remove('print-one'));
  showTab(current);
});
document.querySelectorAll('.kx [data-print-tab]').forEach((b) => b.addEventListener('click', () => { printOnly = b.dataset.printTab; window.print(); }));

// Настройки: порог инкассации и лимиты расходов (хранятся в этом браузере)
window.kxGoSettings = () => {
  showTab('limits');
  const c = document.getElementById('settings');
  if (c) c.scrollIntoView({behavior: 'smooth', block: 'start'});
};
document.querySelectorAll('.kx [data-settings]').forEach((b) => b.addEventListener('click', () => window.kxGoSettings()));
const form = document.getElementById('kx-settings');
if (form) {
  let st = {};
  try { st = JSON.parse(localStorage.getItem('kx-settings') || '{}') || {}; } catch (e) {}
  form.elements.cash_limit.value = st.cash_limit != null ? st.cash_limit : 50000;
  form.querySelectorAll('input[data-cat]').forEach((i) => { const v = (st.budgets || {})[i.dataset.cat]; i.value = v != null ? v : ''; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const out = {cash_limit: Math.max(0, +form.elements.cash_limit.value || 0), budgets: {}};
    form.querySelectorAll('input[data-cat]').forEach((i) => { if (+i.value > 0) out.budgets[i.dataset.cat] = +i.value; });
    try { localStorage.setItem('kx-settings', JSON.stringify(out)); } catch (err) {}
    if (window.kxRerender) window.kxRerender();
    const m = form.querySelector('.saved');
    if (m) { m.textContent = 'Сохранено'; setTimeout(() => { m.textContent = ''; }, 2500); }
  });
}

// Поиск по операциям и печать
document.querySelectorAll('.kx input[data-search]').forEach((i) => i.addEventListener('input', () => {
  const tb = document.querySelector('.kx [data-draw="' + i.dataset.search + '"]');
  if (tb && window.kxSearch) window.kxSearch(tb);
}));
document.querySelectorAll('.kx [data-print]').forEach((b) => b.addEventListener('click', () => window.print()));

// Автообновление: если страница открыта, данные из таблицы перечитываются каждые 3 часа
const LOADED = Date.now(), EVERY = 3 * 60 * 60 * 1000;
const stale = () => Date.now() - LOADED >= EVERY;
setInterval(() => { if (stale() && document.visibilityState === 'visible') location.reload(); }, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && stale()) location.reload(); });

// Неделя: переключение
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
document.querySelectorAll('.kx [data-week]').forEach((b) => b.addEventListener('click', () => {
  const w = dash.data('week');
  if (b.dataset.week === 'last') { dash.setParams({week: null}); return; }
  if (w.status !== 'ok' || !w.data.length) return;
  dash.setParams({week: addDays(w.data[0].date, b.dataset.week === 'prev' ? -7 : 7)});
}));
}

{
const loc = d3.formatLocale({decimal: ',', thousands: ' ', grouping: [3], currency: ['', '']});
const f0 = loc.format(',.0f');
const f1 = loc.format(',.1f');
const fmt = (v) => f0(Math.round(+v));
const pct = (v) => Math.round(v * 100) + '%';
// «85 $, 50 €, 6 000 ₽»: только та валюта, которая есть. suf — хвост имени поля (_close, _in)
const fxList = (r, suf, skip) => Object.values(window.KX_FX).filter((f) => f[0] !== skip && Math.abs(+r[f[0] + (suf || '')] || 0) >= 0.5)
  .map((f) => fmt(r[f[0] + (suf || '')]) + '\u00a0' + f[2]);
const short = (v) => v >= 1e6 ? f1(v / 1e6) + ' млн' : v >= 1000 ? f0(v / 1000) + ' тыс' : fmt(v);
const col = (i) => 'var(--kx-c' + i + ', ' + dash.colors[i] + ')';
const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const param = () => dash.params().day || 'last';
const selected = (dates) => window.kxPick(dates, param());
const failText = (d) => d.status === 'error' ? 'Не удалось загрузить данные.' : '—';
const setNum = (el, id, field, f) => {
  const d = dash.data(id);
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  el.textContent = d.status === 'ok' && d.data[0] ? f(d.data[0][field]) : '—';
};
const delta = (el, field, prevField, goodUp, asPct) => {
  const d = dash.data('kpi');
  el.className = 's';
  const r = d.status === 'ok' ? d.data[0] : null;
  if (!r) { el.textContent = ''; return; }
  if (r.prev_day == null || r[prevField] == null) { el.textContent = r.days > 1 ? 'За ' + r.days + ' дн.' : ''; return; }
  const diff = Math.round(r[field] - r[prevField]);
  const pv = r[prevField];
  if (diff === 0) { el.textContent = 'Без изменений к ' + r.prev_day; return; }
  const p = asPct && pv > 0 ? Math.round(Math.abs(diff) / pv * 100) : null;
  el.textContent = (diff > 0 ? '↑ ' : '↓ ') + (p != null ? p + '%' : fmt(Math.abs(diff))) + ' к ' + r.prev_day;
  el.title = (diff > 0 ? '+' : '−') + fmt(Math.abs(diff)) + ' сом';
  el.classList.add((diff > 0) === goodUp ? 'up' : 'down');
};
// Ячейка таблицы: число, ноль показывается прочерком
const td = (tr, v, kind) => {
  const c = document.createElement('td');
  if (kind === 'num') {
    if (v == null || v === 0) { c.className = 'num zero'; c.textContent = '—'; } else { c.className = 'num'; c.textContent = fmt(v); }
  } else { if (kind) c.className = kind === 'txtnum' ? 'num' : kind; c.textContent = v == null ? '' : v; }
  tr.append(c);
  return c;
};
const rowsOf = (tb, id) => {
  const d = dash.data(id);
  tb.replaceChildren();
  return d.status === 'ok' ? d.data : null;
};

// Иконки и цвета
const ICON = {
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.4a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L21 8H6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  drop: '<path d="M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z"/>',
  car: '<path d="M5 16V12l2-5h10l2 5v4z"/><path d="M5 12h14"/><circle cx="8" cy="16.5" r="1.8"/><circle cx="16" cy="16.5" r="1.8"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  undo: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/>',
  coins: '<circle cx="9" cy="9" r="6"/><path d="M15.5 9.3a6 6 0 1 1-6.2 6.2"/>',
  alert: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.5h.01"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M16 11v4"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>'
};
const svgIcon = (name) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICON[name] || ICON.box;
  return s;
};
const BANK = {'Наличные': ['var(--blue)', 'Н'], 'Оптима': ['var(--green)', 'О'], 'KICB': ['var(--sky)', 'K'], 'ККБ': ['var(--rose)', 'К'], 'Бакай': ['var(--orange)', 'Б'], 'MBank': ['#12a5a5', 'M'],
  'Dingo': ['var(--amber)', 'D'], 'Директор QR': ['var(--violet)', 'Д'], 'Не указан': ['var(--grey)', '?']};
const bankColor = (b) => (BANK[b] || BANK['Не указан'])[0];
const CAT = {'Закуп': ['cart', 'var(--orange)'], 'Авансы и выдачи': ['user', 'var(--violet)'], 'Вода': ['drop', 'var(--sky)'], 'Трансфер': ['car', 'var(--blue)'],
  'Хозрасходы': ['box', 'var(--green)'], 'Возврат гостю': ['undo', 'var(--red)'], 'Сдача гостю': ['coins', 'var(--grey)'], 'Размен валюты': ['coins', 'var(--grey)'], 'Инкассация': ['coins', 'var(--grey)']};
const AVC = ['var(--blue)', 'var(--violet)', 'var(--green)', 'var(--orange)', 'var(--sky)', 'var(--rose)'];
const chip = (label, color, letter) => {
  const s = document.createElement('span'); s.className = 'who';
  const a = document.createElement('span'); a.className = 'av'; a.style.background = color; a.textContent = letter;
  s.append(a, document.createTextNode(label));
  return s;
};
// Имя без фамилии (для телефона): «Kenenbaeva Zhanara» → «Zhanara», «Kylychbek uulu Taalai» → «Taalai»
const SURNAME = /(ov|ev|ova|eva|in|ina|aya|iy|ova|ов|ев|ова|ева|ин|ина|ая|ий|ко|enko|uk|yk)$/i;
const firstName = (name) => {
  const t = String(name || '').trim().split(/\s+/);
  if (t.length < 2) return t[0] || '';
  const u = t.findIndex((x) => /^(uulu|kyzy|уулу|кызы)$/i.test(x));
  if (u >= 0 && t[u + 1]) return t[u + 1];
  return SURNAME.test(t[0]) ? t[1] : t[0];
};
const person = (name) => {
  if (!name) return document.createTextNode('—');
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const c = chip('', AVC[h % AVC.length], name.slice(0, 1).toUpperCase());
  const short = firstName(name);
  const f = document.createElement('span'); f.className = 'nm-f'; f.textContent = name;
  c.append(f);
  if (short && short !== name) { const sh = document.createElement('span'); sh.className = 'nm-s'; sh.textContent = short; c.append(sh); c.title = name; }
  return c;
};
const tdNode = (tr, node, cls) => { const c = document.createElement('td'); if (cls) c.className = cls; c.append(node); tr.append(c); return c; };
// Блоки, которые перерисовываются при смене вкладки, ширины окна или настроек
const rer = {};
const live = (name, fn) => dash.draw(name, (el) => { rer[name] = () => fn(el); fn(el); });
window.kxRerender = () => Object.values(rer).forEach((f) => f());
let rsz = null;
window.addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(window.kxRerender, 200); });

dash.onData(() => {
  [0, 1, 2].forEach((i) => document.querySelectorAll('.kx .sw' + i).forEach((e) => { e.style.background = col(i); }));
});

// Выбор периода
dash.draw('day-pick', (sel) => {
  const d = dash.data('daily');
  const rows = d.status === 'ok' ? d.data : [];
  const months = [...new Set(rows.map((r) => r.month))].reverse();
  const last = rows[rows.length - 1];
  const gm = document.createElement('optgroup'); gm.label = 'Месяц';
  months.forEach((m) => gm.append(new Option(MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4), m)));
  const gd = document.createElement('optgroup'); gd.label = 'День';
  rows.slice().reverse().forEach((r) => gd.append(new Option(r.day + '.' + r.date.slice(0, 4) + ', ' + WD[new Date(r.date + 'T00:00:00Z').getUTCDay()], r.date)));
  sel.replaceChildren(new Option(last ? 'Последний день (' + last.day + ')' : 'Последний день', 'last'), new Option('Весь период', 'all'), gm, gd);
  const p = param();
  sel.value = [...sel.options].some((o) => o.value === p) ? p : 'last';
  sel.onchange = () => dash.setParams({day: sel.value});
});

dash.draw('period', (el) => {
  const d = dash.data('kpi');
  const r = d.status === 'ok' ? d.data[0] : null;
  el.textContent = r ? r.period : '—';
});
[['lede-income', 'income'], ['lede-cash', 'cash'], ['lede-card', 'card'], ['lede-exp', 'expense'], ['lede-close', 'close'],
 ['k-income', 'income'], ['k-cash', 'cash'], ['k-card', 'card'], ['k-exp', 'expense'], ['k-close', 'close'], ['dirqr', 'dirqr']]
  .forEach(([n, f]) => dash.draw(n, (el) => setNum(el, 'kpi', f, fmt)));
dash.draw('k-usd', (el) => setNum(el, 'kpi', 'usd_close', fmt));
dash.draw('k-fx', (el) => {
  const d = dash.data('kpi'), l = d.status === 'ok' && d.data[0] ? fxList(d.data[0], '_close', 'usd') : [];
  el.hidden = !l.length; el.textContent = l.length ? 'Ещё ' + l.join(' и ') : '';
});
dash.draw('fx-in', (el) => {
  const d = dash.data('kpi'), l = d.status === 'ok' && d.data[0] ? fxList(d.data[0], '_in') : [];
  el.textContent = l.length ? l.join(', ') : 'ничего';
});
dash.draw('dirqr-share', (el) => setNum(el, 'kpi', 'dirqr_share', pct));
dash.draw('k-income-d', (el) => delta(el, 'income', 'prev_income', true, true));
dash.draw('k-cash-d', (el) => delta(el, 'cash', 'prev_cash', true, true));
dash.draw('k-card-d', (el) => delta(el, 'card', 'prev_card', true, true));
dash.draw('k-exp-d', (el) => delta(el, 'expense', 'prev_expense', false, true));
dash.draw('k-close-d', (el) => delta(el, 'close', 'prev_close', true));
dash.draw('k-usd-d', (el) => delta(el, 'usd_close', 'prev_usd', true));

// Столбчатый график: наличные + карта против расходов
const barChart = (el, rows, onClick) => {
  el.replaceChildren();
  if (!rows.length) { el.textContent = 'Нет данных за этот период.'; return; }
  const W = el.clientWidth || 600, H = 320, m = {t: 22, r: 8, b: 26, l: 56};
  const narrow = W < 520;
  const x = d3.scaleBand().domain(rows.map((r) => r.key)).range([m.l, W - m.r]).padding(0.28);
  const x1 = d3.scaleBand().domain(['in', 'out']).range([0, x.bandwidth()]).padding(0.08);
  const max = d3.max(rows, (r) => Math.max(r.income, r.expense)) || 1;
  const y = d3.scaleLinear().domain([0, max]).nice(narrow ? 4 : 5).range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('height', H).attr('role', 'img').attr('aria-label', 'Поступления наличными и картой и расходы из кассы');
  const ticks = y.ticks(narrow ? 4 : 5);
  svg.append('g').selectAll('line').data(ticks).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (t) => y(t)).attr('y2', (t) => y(t)).style('stroke', 'var(--line)').style('stroke-dasharray', (t) => t ? '3 4' : null);
  svg.append('g').selectAll('text').data(ticks).join('text').attr('x', m.l - 6).attr('y', (t) => y(t) + 4).attr('text-anchor', 'end').text((t) => t ? short(t) : '0');
  const every = Math.max(1, Math.ceil(44 / x.step()));
  svg.append('g').selectAll('text').data(rows).join('text').attr('x', (r) => x(r.key) + x.bandwidth() / 2).attr('y', H - 8).attr('text-anchor', 'middle')
    .style('font-weight', (r) => r.one ? '600' : null).text((r, i) => (i % every === 0 || r.one) ? r.label : '');
  const tip = d3.select(el).append('div').attr('class', 'tip').style('display', 'none');
  const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (r) => 'translate(' + x(r.key) + ',0)')
    .style('cursor', 'pointer').style('opacity', (r) => r.on ? 1 : 0.4);
  const bw = x1.bandwidth(), rad = Math.min(6, bw / 2);
  g.append('rect').attr('class', 'hit').attr('x', -x.step() * 0.12).attr('width', x.bandwidth() + x.step() * 0.24).attr('y', m.t).attr('height', H - m.b - m.t).attr('rx', 10).style('fill', 'transparent');
  g.append('rect').attr('x', x1('in')).attr('width', bw).attr('y', (r) => y(r.income)).attr('height', (r) => y(0) - y(r.income)).attr('rx', rad).style('fill', col(1));
  g.append('rect').attr('x', x1('in')).attr('width', bw).attr('y', (r) => y(r.cash)).attr('height', (r) => y(0) - y(r.cash)).attr('rx', (r) => r.card ? 0 : rad).style('fill', col(0));
  g.append('rect').attr('x', x1('out')).attr('width', bw).attr('y', (r) => y(r.expense)).attr('height', (r) => y(0) - y(r.expense)).attr('rx', rad).style('fill', col(2));
  g.on('mouseenter', function () { d3.select(this).select('rect.hit').style('fill', 'var(--soft)'); })
   .on('mouseout', function (e) { if (!this.contains(e.relatedTarget)) d3.select(this).select('rect.hit').style('fill', 'transparent'); });
  if (x1.bandwidth() >= 30) {
    g.append('text').attr('class', 'val').attr('x', x1('in') + x1.bandwidth() / 2).attr('y', (r) => y(r.income) - 5).attr('text-anchor', 'middle').text((r) => r.income ? short(r.income) : '');
  }
  g.on('click', (e, r) => onClick(r))
   .on('mousemove', (e, r) => {
     const [px, py] = d3.pointer(e, el);
     tip.style('display', null).html('');
     tip.append('div').style('font-weight', '600').text(r.title);
     if (r.empty) { tip.append('div').text('Нет данных'); } else {
       tip.append('div').text('Наличные: ' + fmt(r.cash));
       tip.append('div').text('Карта и QR: ' + fmt(r.card));
       tip.append('div').text('Расходы: ' + fmt(r.expense));
       if (r.close != null) tip.append('div').text('В кассе на конец: ' + fmt(r.close));
     }
     const tw = tip.node().offsetWidth;
     tip.style('left', Math.min(Math.max(px + 12, 0), W - tw) + 'px').style('top', Math.max(py - 90, 0) + 'px');
   })
   .on('mouseleave', () => tip.style('display', 'none'));
};

const chartRows = () => {
  const d = dash.data('daily');
  if (d.status !== 'ok') return null;
  const all = d.data, p = param();
  const months = [...new Set(all.map((r) => r.month))];
  if (p === 'all' && months.length > 1) {
    return {monthly: true, rows: months.map((m) => {
      const rs = all.filter((r) => r.month === m);
      const s = (k) => rs.reduce((a, r) => a + r[k], 0);
      return {key: m, label: MON[+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4), title: MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4),
        cash: s('cash'), card: s('card'), income: s('income'), expense: s('expense'), close: rs[rs.length - 1].close, on: true, one: false};
    })};
  }
  const sel = selected(all.map((r) => r.date));
  const focus = p === 'all' || !sel.length ? null : sel[0].slice(0, 7);
  return {monthly: false, rows: all.filter((r) => !focus || r.month === focus).map((r) => ({
    key: r.date, label: r.day, title: r.day + '.' + r.date.slice(0, 4),
    cash: r.cash, card: r.card, income: r.income, expense: r.expense, close: r.close,
    on: sel.includes(r.date), one: sel.length === 1 && sel[0] === r.date}))};
};

dash.draw('chart-unit', (el) => {
  const c = chartRows();
  el.textContent = c ? (c.monthly ? 'по месяцам' : 'по дням') : '—';
});

live('daily', (el) => {
  const d = dash.data('daily');
  if (d.status !== 'ok') { el.textContent = failText(d); return; }
  barChart(el, chartRows().rows, (r) => dash.setParams({day: r.key}));
});

// Кольцо: откуда пришли деньги
dash.draw('channels', (el) => {
  const d = dash.data('channels');
  if (d.status !== 'ok') { el.textContent = failText(d); return; }
  el.replaceChildren();
  const rows = d.data;
  if (!rows.length) { const p = document.createElement('p'); p.className = 'empty-msg'; p.textContent = 'Нет поступлений за этот период.'; el.append(p); return; }
  const total = d3.sum(rows, (r) => r.amount);
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 200 200').attr('role', 'img').attr('aria-label', 'Доли поступлений по источникам');
  const g = svg.append('g').attr('transform', 'translate(100,100)');
  const pie = d3.pie().value((r) => r.amount).sort(null).padAngle(0.025);
  const arc = d3.arc().innerRadius(70).outerRadius(98).cornerRadius(4);
  g.selectAll('path').data(pie(rows)).join('path').attr('d', arc).style('fill', (p) => bankColor(p.data.channel));
  g.append('text').attr('class', 'dv').attr('text-anchor', 'middle').attr('y', 4).text(short(total));
  g.append('text').attr('class', 'dl').attr('text-anchor', 'middle').attr('y', 26).text('сом всего');
  const ul = document.createElement('ul'); ul.className = 'lg';
  rows.forEach((r, i) => {
    const li = document.createElement('li');
    const dot = document.createElement('i'); dot.style.background = bankColor(r.channel);
    const nm = document.createElement('span'); nm.textContent = r.channel === 'Не указан' ? 'Банк не указан' : r.channel;
    const n = document.createElement('span'); n.className = 'n'; n.textContent = fmt(r.amount);
    n.dataset.source = 'channels'; n.dataset.field = 'amount'; n.dataset.row = String(i);
    const p = document.createElement('span'); p.className = 'p'; p.textContent = pct(r.share);
    li.append(dot, nm, n, p); ul.append(li);
  });
  el.append(ul);
});

// Полоски с иконками: на что ушли наличные
dash.draw('expcat', (el) => {
  const d = dash.data('expcat');
  if (d.status !== 'ok') { el.textContent = failText(d); return; }
  el.replaceChildren();
  if (!d.data.length) { const p = document.createElement('p'); p.className = 'empty-msg'; p.textContent = 'За этот период расходов не было.'; el.append(p); return; }
  const tot = d3.sum(d.data.filter((r) => r.counted), (r) => r.amount);
  const max = d3.max(d.data, (r) => r.amount) || 1;
  d.data.forEach((r, i) => {
    const [ic, c0] = CAT[r.category] || CAT['Хозрасходы'];
    const c = r.counted ? c0 : 'var(--grey)';
    const row = document.createElement('div'); row.className = 'pr' + (r.counted ? '' : ' off');
    const tile = document.createElement('span'); tile.className = 'tile'; tile.style.color = c;
    tile.style.background = 'color-mix(in srgb, ' + c + ' 14%, transparent)'; tile.append(svgIcon(ic));
    const body = document.createElement('div');
    const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = r.category;
    const tr = document.createElement('div'); tr.className = 'track';
    const f = document.createElement('div'); f.className = 'fill'; f.style.width = Math.max(2, r.amount / max * 100) + '%'; f.style.background = c; tr.append(f);
    body.append(nm, tr);
    const amt = document.createElement('div'); amt.className = 'amt';
    const v = document.createElement('span'); v.textContent = fmt(r.amount);
    v.dataset.source = 'expcat'; v.dataset.field = 'amount'; v.dataset.row = String(i);
    const sm = document.createElement('small'); sm.textContent = r.counted ? pct(tot ? r.amount / tot : 0) + ' расходов' : 'не расход';
    amt.append(v, sm);
    row.append(tile, body, amt); el.append(row);
  });
});

// Карточка «Сейчас в кассе»
dash.draw('side-now', (el) => {
  const d = dash.data('daily');
  el.replaceChildren();
  if (d.status !== 'ok' || !d.data.length) { el.textContent = '—'; return; }
  const i = d.data.length - 1, r = d.data[i];
  const pv = document.createElement('div'); pv.className = 'pv';
  const v = document.createElement('span'); v.textContent = fmt(r.close);
  v.dataset.source = 'daily'; v.dataset.field = 'close'; v.dataset.row = String(i);
  pv.append(v, document.createTextNode(' сом'));
  const ps = document.createElement('div'); ps.className = 'ps';
  const l = fxList(r, '_close');
  ps.textContent = (l.length ? 'и ' + l.join(', ') + ', ' : '') + 'на конец ' + r.day;
  el.append(pv, ps);
});

const shiftsInPeriod = () => {
  const d = dash.data('shifts');
  if (d.status !== 'ok') return null;
  const sel = selected([...new Set(d.data.map((s) => s.date))].sort());
  return d.data.filter((s) => sel.includes(s.date));
};

dash.draw('issues', (el) => {
  const d = dash.data('shifts');
  if (d.status !== 'ok') { el.textContent = failText(d); return; }
  el.replaceChildren();
  const bad = shiftsInPeriod().filter((s) => s.notes);
  if (!bad.length) { const li = document.createElement('li'); li.className = 'ok'; li.textContent = 'За этот период все смены сходятся.'; el.append(li); return; }
  bad.forEach((s) => {
    const li = document.createElement('li');
    const k = document.createElement('span'); k.className = 'k'; k.textContent = s.key;
    const t = document.createElement('span'); t.textContent = s.notes + (s.handed_by ? ' (смену сдал(а): ' + s.handed_by + ')' : '');
    li.append(k, t); el.append(li);
  });
});

dash.draw('shift-rows', (tb) => {
  tb.replaceChildren();
  const list = shiftsInPeriod();
  if (!list) return;
  list.forEach((s) => {
    const tr = document.createElement('tr'); tr.dataset.key = s.key;
    if (s.notes) tr.className = 'bad';
    td(tr, s.key, 'lbl'); tdNode(tr, person(s.handed_by));
    [s.start_kgs, s.cash_in, s.cash_out, s.calc_kgs].forEach((v) => td(tr, fmt(v), 'txtnum'));
    td(tr, s.rec_kgs == null ? 'не записан' : fmt(s.rec_kgs), 'txtnum');
    td(tr, s.diff_kgs == null ? '' : (s.diff_kgs > 0 ? '+' : s.diff_kgs < 0 ? '−' : '') + fmt(Math.abs(s.diff_kgs)), 'txtnum');
    td(tr, fmt(s.card), 'txtnum');
    tdNode(tr, s.taken_by ? person(s.taken_by) : document.createTextNode('не принята'));
    const pill = document.createElement('span'); pill.className = 'pill ' + (s.notes ? 'warn' : 'ok'); pill.textContent = s.status;
    tdNode(tr, pill);
    tb.append(tr);
  });
});

const norm = (t) => String(t).toLowerCase().replace(/[\s\u00a0\u202f]/g, '');
const applySearch = (tb) => {
  const inp = document.querySelector('.kx input[data-search="' + tb.dataset.draw + '"]');
  const q = inp ? norm(inp.value) : '';
  let shown = 0, all = 0;
  tb.querySelectorAll('tr').forEach((tr) => { all++; const ok = !q || norm(tr.textContent).includes(q); tr.hidden = !ok; if (ok) shown++; });
  const cnt = inp ? inp.parentElement.querySelector('.cnt') : null;
  if (cnt) cnt.textContent = q ? 'найдено ' + shown + ' из ' + all : '';
};
window.kxSearch = applySearch;

const opsInPeriod = (filter) => {
  const d = dash.data('ops');
  if (d.status !== 'ok') return null;
  const sel = selected([...new Set(d.data.map((r) => r.date))].sort());
  return d.data.filter((r) => sel.includes(r.date) && filter(r));
};
const opRow = (tb, r, cols, cls) => {
  const tr = document.createElement('tr'); tr.dataset.key = String(r.n);
  if (cls) tr.className = cls;
  cols.forEach(([v, kind]) => {
    const c = td(tr, kind === 'amt' ? fmt(v) : v, kind === 'amt' ? 'txtnum' : null);
    if (kind === 'kind' && r.kind === 'Расход') c.className = 'down';
  });
  tb.append(tr);
};

dash.draw('op-rows', (tb) => {
  tb.replaceChildren();
  const list = opsInPeriod(() => true);
  if (!list) return;
  list.forEach((r) => opRow(tb, r, [[r.day], [r.shift], [r.item], [r.kind, 'kind'], [r.category], [r.channel], [r.amount, 'amt'], [r.currency], [r.note]]));
  applySearch(tb);
});

// Вкладка «Откуда деньги»
dash.draw('src-rows', (tb) => {
  const rows = rowsOf(tb, 'sources');
  if (!rows) return;
  const max = d3.max(rows.filter((r) => r.source !== 'Итого'), (r) => r.share) || 1;
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.source;
    const isTotal = r.source === 'Итого', isCash = r.source === 'Наличные';
    if (isTotal) tr.className = 'total';
    const lbl = isCash ? 'Наличные в кассу' : r.source === 'Не указан' ? 'Банк не указан' : r.source;
    if (isTotal) td(tr, lbl, 'lbl'); else tdNode(tr, chip(lbl, bankColor(r.source), BANK[r.source] ? BANK[r.source][1] : '?'), 'lbl');
    if (isCash) { td(tr, null, 'num'); td(tr, null, 'num'); td(tr, null, 'num'); } else { td(tr, r.qr, 'num'); td(tr, r.card, 'num'); td(tr, r.nopay, 'num'); }
    td(tr, r.total, 'num');
    const c = td(tr, '');
    if (!isTotal) {
      const b = document.createElement('span'); b.className = 'sharebar'; b.style.width = Math.max(2, r.share / max * 60) + 'px';
      b.style.background = bankColor(r.source);
      c.append(b);
    }
    c.append(document.createTextNode(pct(r.share)));
    td(tr, String(r.count), 'txtnum');
    tb.append(tr);
  });
});

dash.draw('type-rows', (tb) => {
  const rows = rowsOf(tb, 'inctype');
  if (!rows) return;
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.category;
    td(tr, r.category, 'lbl'); td(tr, r.cash, 'num'); td(tr, r.card, 'num'); td(tr, r.total, 'num'); td(tr, pct(r.share), 'txtnum');
    tb.append(tr);
  });
});

dash.draw('incdaily-rows', (tb) => {
  const rows = rowsOf(tb, 'incdaily');
  if (!rows) return;
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.day;
    if (r.day === 'Итого') tr.className = 'total';
    td(tr, r.day === 'Итого' ? 'Итого' : r.day + ', ' + r.wd, 'lbl');
    ['cash', 'optima', 'kicb', 'kkb', 'bakai', 'mbank', 'dingo', 'dirqr', 'unknown', 'total'].forEach((k) => td(tr, r[k], 'num'));
    td(tr, fxList(r).join(', ') || '—', 'txtnum').classList.toggle('zero', !fxList(r).length);
    tb.append(tr);
  });
});

dash.draw('nobank-rows', (tb) => {
  tb.replaceChildren();
  const list = opsInPeriod((r) => r.kind === 'Приход' && r.method === 'Карта/QR' && r.channel === 'Не указан');
  if (!list) return;
  if (!list.length) { const tr = document.createElement('tr'); td(tr, 'За этот период у всех безналичных платежей указан банк.', 'ok').colSpan = 6; tb.append(tr); return; }
  list.forEach((r) => opRow(tb, r, [[r.day], [r.shift], [r.item], [r.category], [r.amount, 'amt'], [r.note]]));
});

// Вкладка «Расходы»
dash.draw('expdaily-rows', (tb) => {
  const rows = rowsOf(tb, 'expdaily');
  if (!rows) return;
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.day;
    if (r.day === 'Итого') tr.className = 'total';
    td(tr, r.day === 'Итого' ? 'Итого' : r.day + ', ' + r.wd, 'lbl');
    ['zakup', 'avans', 'voda', 'transfer', 'hoz', 'refund', 'total'].forEach((k) => td(tr, r[k], 'num'));
    td(tr, r.excluded, 'num').classList.add('zero');
    tb.append(tr);
  });
});

dash.draw('explist-rows', (tb) => {
  tb.replaceChildren();
  const list = opsInPeriod((r) => r.kind === 'Расход');
  if (!list) return;
  if (!list.length) { const tr = document.createElement('tr'); td(tr, 'За этот период расходов не было.', 'ok').colSpan = 7; tb.append(tr); return; }
  list.forEach((r) => opRow(tb, r, [[r.day + ', ' + WD[new Date(r.date + 'T00:00:00Z').getUTCDay()]], [r.shift], [r.item], [r.category], [r.amount, 'amt'], [r.currency], [r.note]],
    ['Размен валюты', 'Сдача гостю', 'Инкассация'].includes(r.category) ? 'aside' : null));
  applySearch(tb);
});

// Вкладка «Номера» (ежедневная сводка)
let roomsDay = null;
const isoDM = (iso) => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) : '';
const roomsDays = () => {
  const d = dash.data('rooms');
  return d.status === 'ok' ? [...new Set(d.data.map((r) => r.date))].sort() : [];
};
const roomsSel = () => {
  const days = roomsDays();
  if (roomsDay && days.includes(roomsDay)) return roomsDay;
  const t = new Date(), today = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  if (days.includes(today)) return today;
  const past = days.filter((x) => x <= today);
  return past.length ? past[past.length - 1] : days[days.length - 1] || null;
};
const roomsOf = (day) => { const d = dash.data('rooms'); return d.status === 'ok' ? d.data.filter((r) => r.date === day) : []; };
const roomsTotals = (rows) => {
  const n = (st) => rows.filter((r) => r.status === st).length;
  const busy = n('Занят') + n('Выезд'), fix = n('Ремонт'), free = n('Свободен');
  return {busy, fix, free, out: n('Выезд'), load: rows.length - fix ? busy / (rows.length - fix) : 0,
    pax: rows.reduce((a, r) => a + (r.guest ? +r.pax || 0 : 0), 0),
    bf: rows.reduce((a, r) => a + (r.breakfast ? +r.pax || 1 : 0), 0),
    arr: rows.filter((r) => r.arr_guest).length};
};
const roomsPick = document.getElementById('rooms-pick');
if (roomsPick) roomsPick.addEventListener('change', () => { roomsDay = roomsPick.value; window.kxRerender(); });

const roomsStatsInto = (el, day) => {
  const d = dash.data('rooms');
  el.replaceChildren();
  if (d.status !== 'ok') { el.textContent = d.status === 'error' ? 'Не удалось загрузить сводку.' : '—'; return; }
  if (!day) { el.textContent = 'В таблице сводки пока нет листов.'; return; }
  const t = roomsTotals(roomsOf(day));
  const I = {
    load: '<path d="M21 12a9 9 0 1 1-9-9v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
    guests: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
    free: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>',
    bf: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 2.5c0 1.5 1 1.5 1 3M12 2.5c0 1.5 1 1.5 1 3"/>',
    out: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
    in: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M9 8l4 4-4 4M3 12h10"/>'
  };
  [['load', 'blue', 'Загрузка', pct(t.load), t.busy + ' из ' + (t.busy + t.free) + ' номеров'],
   ['guests', 'violet', 'Гостей', fmt(t.pax), 'проживают'],
   ['free', 'green', 'Свободно', fmt(t.free), t.fix ? 'и ' + t.fix + ' на ремонте' : 'номеров'],
   ['bf', 'amber', 'Завтраков', fmt(t.bf), 'по числу гостей'],
   ['out', 'orange', 'Выезжают', fmt(t.out), 'в этот день'],
   ['in', 'sky', 'Заезжают', fmt(t.arr), 'в этот день']].forEach(([ic, color, l, v, sub]) => {
    const k = document.createElement('div'); k.className = 'kpi rk';
    const c = document.createElement('span'); c.className = 'ic ' + color;
    c.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + I[ic] + '</svg>';
    const b = document.createElement('div');
    const a1 = document.createElement('div'); a1.className = 'l'; a1.textContent = l;
    const a2 = document.createElement('div'); a2.className = 'v'; a2.textContent = v;
    const a3 = document.createElement('div'); a3.className = 's'; a3.textContent = sub;
    b.append(a1, a2, a3); k.append(c, b); el.append(k);
  });
};
const roomErrs = (day) => { const e = dash.data('roomerr'); return e.status === 'ok' ? e.data.filter((x) => x.date === day) : null; };
const roomErrList = (el, day, max) => {
  el.replaceChildren();
  const list = roomErrs(day);
  if (!list) { el.textContent = '—'; return; }
  if (!list.length) { const li = document.createElement('li'); li.className = 'ok'; li.textContent = 'В сводке за ' + isoDM(day) + ' ошибок не найдено.'; el.append(li); return; }
  const sorted = list.slice().sort((a, b) => (a.level === 'error' ? 0 : 1) - (b.level === 'error' ? 0 : 1));
  sorted.slice(0, max || sorted.length).forEach((x) => {
    const li = document.createElement('li'); if (x.level === 'error') li.className = 'err';
    const k = document.createElement('span'); k.className = 'k'; k.textContent = x.rooms.length ? x.rooms.join(', ') : 'Лист';
    const t = document.createElement('span'); t.textContent = x.text;
    li.append(k, t); el.append(li);
  });
  if (max && sorted.length > max) {
    const li = document.createElement('li'); li.className = 'more';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'link';
    b.textContent = 'Ещё ' + (sorted.length - max) + ' — на вкладке «Сводка» →'; b.onclick = () => window.kxShowTab('rooms');
    li.append(b); el.append(li);
  }
};

live('rooms-stats', (el) => {
  if (roomsPick) {
    const days = roomsDays(), sel = roomsSel();
    roomsPick.replaceChildren(...days.slice().reverse().map((x) => {
      const o = document.createElement('option'); o.value = x;
      o.textContent = isoDM(x) + '.' + x.slice(0, 4) + ', ' + WD[new Date(x + 'T00:00:00Z').getUTCDay()]; o.selected = x === sel; return o;
    }));
  }
  roomsStatsInto(el, roomsSel());
});
live('rooms-err', (el) => roomErrList(el, roomsSel()));
live('rooms-day-h', (el) => { const d = roomsSel(); el.textContent = d ? 'на ' + isoDM(d) + '.' + d.slice(0, 4) + ', ' + WD[new Date(d + 'T00:00:00Z').getUTCDay()] : ''; });

// Скачать сводку в Excel: выбранный день, ошибки за все дни, итоги по дням
const roomsXlsx = () => {
  const day = roomsSel();
  if (!day || !window.kxXlsx) return;
  const dmy = (iso) => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '';
  const nOr = (v) => v == null || v === '' ? '' : +v;
  const errs = roomErrs(day) || [];
  const all = dash.data('roomerr').status === 'ok' ? dash.data('roomerr').data.slice() : [];
  const s1 = [['Номер', 'Этаж', 'Статус', 'Гость', 'Заезд', 'Выезд', 'Гостей', 'Завтрак', 'Примечание', 'Заезжает', 'Заезд', 'Выезд', 'Гостей', 'Ошибки']]
    .concat(roomsOf(day).map((r) => [r.room, nOr(r.floor), r.status, r.guest || '', dmy(r.check_in), dmy(r.check_out), nOr(r.pax), r.breakfast ? 'да' : '',
      r.note || '', r.arr_guest || '', dmy(r.arr_in), dmy(r.arr_out), nOr(r.arr_pax), errs.filter((x) => x.rooms.includes(r.room)).map((x) => x.text).join(' ')]));
  const s2 = [['День', 'Номера', 'Важность', 'Что не так']]
    .concat(all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).map((x) => [dmy(x.date), x.rooms.join(', ') || 'Лист', x.level === 'error' ? 'Ошибка' : 'Проверить', x.text]));
  const s3 = [['День', 'Занято', 'Свободно', 'Ремонт', 'Загрузка', 'Гостей', 'Завтраков', 'Выездов', 'Заездов', 'Ошибок']]
    .concat(roomsDays().slice().reverse().map((d) => { const t = roomsTotals(roomsOf(d)); return [dmy(d), t.busy, t.free, t.fix, {v: t.load, pct: true}, t.pax, t.bf, t.out, t.arr, (roomErrs(d) || []).length]; }));
  window.kxDownload(window.kxXlsx([
    {name: 'Номера ' + isoDM(day), rows: s1, widths: [8, 6, 10, 26, 11, 11, 8, 9, 22, 24, 11, 11, 8, 60]},
    {name: 'Ошибки', rows: s2, widths: [11, 12, 11, 90]},
    {name: 'По дням', rows: s3, widths: [11, 9, 9, 8, 10, 8, 10, 9, 9, 8]}
  ]), 'Сводка K Hotel ' + dmy(day) + '.xlsx');
};
window.kxRoomsXlsx = roomsXlsx;
const xb = document.getElementById('rooms-xlsx');
if (xb) xb.addEventListener('click', roomsXlsx);
live('rooms-err-n', (el) => {
  const list = roomErrs(roomsSel());
  el.textContent = list && list.length ? '(' + list.length + ')' : '';
});

// На «Обзоре»: день из выбранного периода, если по нему есть сводка, иначе сегодня
const ovRoomsDay = () => { const p = dash.params().day; return p && roomsDays().includes(p) ? p : roomsSel(); };
live('rt-day', (el) => { const d = ovRoomsDay(); el.textContent = d ? isoDM(d) + ', ' + WD[new Date(d + 'T00:00:00Z').getUTCDay()] : '—'; });
live('rooms-stats-ov', (el) => roomsStatsInto(el, ovRoomsDay()));
live('rooms-err-ov', (el) => roomErrList(el, ovRoomsDay(), 5));

const ST_CLASS = {'Занят': 'rs-busy', 'Выезд': 'rs-out', 'Свободен': 'rs-free', 'Ремонт': 'rs-fix'};
live('rooms-grid', (el) => {
  el.replaceChildren();
  const d = dash.data('rooms');
  if (d.status !== 'ok') return;
  const rows = roomsOf(roomsSel());
  const errs = roomErrs(roomsSel()) || [];
  [...new Set(rows.map((r) => r.floor))].sort().forEach((fl) => {
    const h = document.createElement('div'); h.className = 'floor-h'; h.textContent = fl + ' этаж';
    const g = document.createElement('div'); g.className = 'rgrid';
    rows.filter((r) => r.floor === fl).forEach((r) => {
      const c = document.createElement('div'); c.className = 'room ' + ST_CLASS[r.status] + (r.arr_guest ? ' has-arr' : '');
      c.dataset.source = 'rooms'; c.dataset.field = 'status'; c.dataset.key = r.id;
      const top = document.createElement('div'); top.className = 'rt';
      const no = document.createElement('b'); no.textContent = r.room;
      const st = document.createElement('span'); st.className = 'rst'; st.textContent = r.status === 'Выезд' ? 'Выезд' : r.status;
      top.append(no, st); c.append(top);
      if (r.guest) {
        const gname = document.createElement('div'); gname.className = 'rg'; gname.textContent = r.guest; c.append(gname);
        const info = document.createElement('div'); info.className = 'ri';
        info.textContent = [r.check_in || r.check_out ? isoDM(r.check_in) + ' → ' + isoDM(r.check_out) : '', r.pax ? r.pax + ' чел.' : '', r.breakfast ? 'завтрак' : ''].filter(Boolean).join(' · ');
        c.append(info);
      } else if (r.note && r.status !== 'Ремонт') {
        const info = document.createElement('div'); info.className = 'ri'; info.textContent = r.note; c.append(info);
      }
      const re = errs.filter((x) => x.rooms.includes(r.room));
      if (re.length) {
        c.classList.add(re.some((x) => x.level === 'error') ? 'has-err' : 'has-chk');
        const w = document.createElement('div'); w.className = 're'; w.textContent = '⚠ ' + re[0].text + (re.length > 1 ? ' (и ещё ' + (re.length - 1) + ')' : '');
        w.title = re.map((x) => x.text).join('\n');
        c.append(w);
      }
      if (r.arr_guest) {
        const a = document.createElement('div'); a.className = 'ra';
        a.textContent = 'Заезд: ' + r.arr_guest + (r.arr_pax ? ', ' + r.arr_pax + ' чел.' : '') + (r.arr_out ? ', до ' + isoDM(r.arr_out) : '');
        c.append(a);
      }
      g.append(c);
    });
    el.append(h, g);
  });
});

live('rooms-move', (tb) => {
  tb.replaceChildren();
  const d = dash.data('rooms');
  if (d.status !== 'ok') return;
  const rows = roomsOf(roomsSel());
  const list = [];
  rows.filter((r) => r.arr_guest).forEach((r) => list.push([r, 'Заезд', r.arr_guest, r.arr_in, r.arr_out, r.arr_pax, '']));
  rows.filter((r) => r.status === 'Выезд').forEach((r) => list.push([r, 'Выезд', r.guest, r.check_in, r.check_out, r.pax, r.note]));
  if (!list.length) { const tr = document.createElement('tr'); td(tr, 'В этот день заездов и выездов нет.', 'ok').colSpan = 7; tb.append(tr); return; }
  list.forEach(([r, what, g, a, b, p, note]) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.id + '|' + what;
    td(tr, r.room, 'lbl'); td(tr, what, what === 'Заезд' ? 'ok' : 'down'); td(tr, g); td(tr, isoDM(a)); td(tr, isoDM(b)); td(tr, p, 'num'); td(tr, note);
    tb.append(tr);
  });
});

live('rooms-days', (tb) => {
  tb.replaceChildren();
  roomsDays().slice().reverse().forEach((day) => {
    const t = roomsTotals(roomsOf(day));
    const tr = document.createElement('tr'); tr.dataset.key = day;
    td(tr, isoDM(day) + ', ' + WD[new Date(day + 'T00:00:00Z').getUTCDay()], 'lbl');
    td(tr, t.busy, 'num'); td(tr, t.free, 'num'); td(tr, t.fix, 'num'); td(tr, pct(t.load), 'txtnum');
    td(tr, t.pax, 'num'); td(tr, t.bf, 'num'); td(tr, t.out, 'num'); td(tr, t.arr, 'num');
    const ne = (roomErrs(day) || []).length; const ce = td(tr, ne, 'num'); if (ne) ce.classList.add('down');
    tr.style.cursor = 'pointer';
    tr.onclick = () => { roomsDay = day; window.kxRerender(); document.getElementById('rooms-card').scrollIntoView({behavior: 'smooth', block: 'start'}); };
    tb.append(tr);
  });
});

// Вкладка «Нестыковки»
const periodLabel = () => { const d = dash.data('kpi'); return d.status === 'ok' && d.data[0] ? 'за ' + d.data[0].period : ''; };
let anomGroup = 'Все';
const AGROUPS = ['Все', 'Касса', 'Поступления', 'Расходы', 'Бухгалтерия', 'Сводка', 'Табель'];
const LEVEL = {error: ['Серьёзно', 'bad'], check: ['Проверить', 'warn'], info: ['Для сведения', 'info']};
const anomAll = () => {
  const a = dash.data('anom'), d = dash.data('shifts');
  if (a.status !== 'ok' || d.status !== 'ok') return null;
  const dates = [...new Set(d.data.map((s) => s.date))].sort();
  const sel = selected(dates);
  const list = a.data.filter((x) => sel.includes(x.date));
  const e = dash.data('roomerr');
  if (e.status === 'ok') {
    const today = window.kxToday(), last = dates[dates.length - 1];
    e.data.filter((x) => x.date <= today && (sel.includes(x.date) || (sel.includes(last) && x.date > last))).forEach((x) => list.push({
      id: 'r' + x.id, k: 'Z|' + x.date + '|' + x.rooms.join(',') + '|' + x.text.slice(0, 40), date: x.date, day: isoDM(x.date), key: x.rooms.length ? (x.rooms.length > 1 ? 'Номера ' : 'Номер ') + x.rooms.join(', ') : 'Лист сводки', rooms: x.rooms, who: '',
      group: 'Сводка', type: x.level === 'error' ? 'Ошибка в сводке' : 'Проверить сводку', level: x.level, amount: null, text: x.text}));
  }
  const ba = dash.data('buhanom');
  if (ba.status === 'ok') {
    const months = new Set(sel.map((x) => x.slice(0, 7)));
    ba.data.filter((x) => sel.includes(x.date) || (x.key === 'месяц' && months.has(x.date.slice(0, 7))))
      .forEach((x, i) => list.push(Object.assign({id: 'b' + i}, x)));
  }
  const ta0 = dash.data('tabanom'), pa0 = dash.data('payanom');
  const ta = {status: ta0.status === 'ok' ? 'ok' : ta0.status, data: (ta0.status === 'ok' ? ta0.data : []).concat(pa0.status === 'ok' ? pa0.data : [])};
  if (ta.status === 'ok') {
    const months = new Set(sel.map((x) => x.slice(0, 7)));
    ta.data.filter((x) => sel.includes(x.date) || (x.key === 'месяц' && months.has(x.date.slice(0, 7))) || (x.type === 'Табель и касса' && months.has(x.date.slice(0, 7)) && sel.length > 1))
      .forEach((x, i) => list.push(Object.assign({id: 't' + i}, x)));
  }
  const rank = {error: 0, check: 1, info: 2};
  return list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : rank[a.level] - rank[b.level]));
};
const STATUSES = ['Проверено', 'В проверке', 'Подтверждено', 'Не подтверждено'];
const ST_CLS = {'Проверено': 'ok', 'В проверке': 'warn', 'Подтверждено': 'bad', 'Не подтверждено': 'info'};
let anomStatus = 'Все';
const statusMap = () => { const d = dash.data('astatus'); return new Map(d.status === 'ok' ? d.data.map((r) => [r.key, r]) : []); };
const stOf = (x, m) => { const r = m.get(x.k); return r && r.status ? r.status : ''; };
const isOpen = (x, m) => { const st = stOf(x, m); return !st || st === 'В проверке'; };
// Архив (27.12.2026, просьба бухгалтера): разобранную нестыковку бухгалтерии можно убрать из списков. Она не удаляется:
// лежит в «Архиве», её можно вернуть. Если цифры в таблице изменятся, у нестыковки будет новый ключ и она появится снова.
const ARCH_GROUP = 'Бухгалтерия';
const isArch = (x, m) => { const r = m.get(x.k); return !!(r && r.archived_at); };
const canArch = () => !!(window.kxCan && (window.kxCan.anom || window.kxCan.buh));
const setArch = async (list, on) => {
  const m = statusMap();
  try {
    const saved = await window.kxArchive(list.map((x) => ({key: x.k, status: stOf(x, m)})), on);
    const keys = new Set(saved.map((r) => r.key)), d = dash.data('astatus');
    dash.setBase('astatus', (d.status === 'ok' ? d.data : []).filter((r) => !keys.has(r.key)).concat(saved)); dash.refresh();
    return true;
  } catch (e) {
    console.error(e);
    alert(/archived_at/.test(String(e && e.message)) ? 'Архив ещё не включён в базе: владельцу нужно добавить колонку archived_at (см. README, «Архив нестыковок»).' : 'Не удалось сохранить. Проверьте интернет и попробуйте ещё раз.');
    return false;
  }
};
const archBtn = (x, on) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'iconb'; b.append(svgIcon(on ? 'archive' : 'undo'));
  b.title = on ? 'Убрать в архив' : 'Вернуть из архива'; b.setAttribute('aria-label', b.title);
  b.onclick = async () => { b.disabled = true; if (!(await setArch([x], on))) b.disabled = false; };
  return b;
};
live('anom-badge', (el) => {
  const m = statusMap(), l0 = anomAll(), l = l0 && l0.filter((x) => !isArch(x, m));
  const n = l ? l.filter((x) => x.level !== 'info' && isOpen(x, m)).length : 0;
  el.hidden = !n; el.textContent = n > 99 ? '99+' : String(n);
  const mbg = document.getElementById('menu-badge');
  if (mbg) { mbg.hidden = !n; mbg.textContent = el.textContent; mbg.className = 'tbadge' + (l && l.some((x) => x.level === 'error' && isOpen(x, m)) ? ' bad' : ''); mbg.title = 'Нестыковок: ' + n; }
  el.classList.toggle('bad', !!l && l.some((x) => x.level === 'error' && isOpen(x, m)));
});
live('anom-period', (el) => { const d = dash.data('daily'); el.textContent = d.status === 'ok' ? periodLabel() : ''; });
live('anom-kpis', (el) => {
  el.replaceChildren();
  const l0 = anomAll();
  if (!l0) { el.textContent = '—'; return; }
  const m = statusMap(), l = l0.filter((x) => !isArch(x, m));
  const real = l.filter((x) => x.level !== 'info');
  const open = real.filter((x) => isOpen(x, m)).length;
  const sum = (t) => l.filter((x) => x.type === t).reduce((a, x) => a + (+x.amount || 0), 0);
  const cnt = (f) => l.filter(f).length;
  const I = {
    all: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    short: '<path d="M3 7l6 6 4-4 8 8"/><path d="M14 17h7v-7"/>',
    plus: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    dbl: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    bank: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M6 15h4"/>',
    rooms: '<path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-6h6v6"/>'
  };
  [['all', real.some((x) => x.level === 'error') ? 'orange' : 'green', 'Всего нестыковок', fmt(real.length), open ? 'не разобрано ' + open + ', серьёзных ' + cnt((x) => x.level === 'error') : 'все разобраны'],
   ['short', 'orange', 'Недостачи, сом', fmt(sum('Недостача')), cnt((x) => x.type === 'Недостача') + ' смен'],
   ['plus', 'sky', 'Излишки, сом', fmt(sum('Излишек')), cnt((x) => x.type === 'Излишек') + ' смен'],
   ['dbl', 'violet', 'Двойные записи', fmt(cnt((x) => x.type === 'Двойная запись' || x.type === 'Возможный повтор' || x.type === 'Наличные или QR?')), 'и возможные повторы'],
   ['bank', 'blue', 'Безнал без банка, сом', fmt(sum('Безнал без банка')), cnt((x) => x.type === 'Безнал без банка') + ' смен'],
   ['rooms', 'amber', 'Ошибки в сводке', fmt(cnt((x) => x.group === 'Сводка')), 'по номерам']].forEach(([ic, color, lb, v, sub]) => {
    const k = document.createElement('div'); k.className = 'kpi rk';
    const c = document.createElement('span'); c.className = 'ic ' + color;
    c.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + I[ic] + '</svg>';
    const b = document.createElement('div');
    const a1 = document.createElement('div'); a1.className = 'l'; a1.textContent = lb;
    const a2 = document.createElement('div'); a2.className = 'v'; a2.textContent = v;
    const a3 = document.createElement('div'); a3.className = 's'; a3.textContent = sub;
    b.append(a1, a2, a3); k.append(c, b); el.append(k);
  });
});
live('anom-groups', (el) => {
  el.replaceChildren();
  const m0 = statusMap(), l = (anomAll() || []).filter((x) => !isArch(x, m0));
  AGROUPS.forEach((g) => {
    const b = document.createElement('button'); b.type = 'button';
    const n = g === 'Все' ? l.length : l.filter((x) => x.group === g).length;
    b.textContent = g + ' ' + n; b.setAttribute('aria-pressed', String(g === anomGroup));
    b.onclick = () => { anomGroup = g; window.kxRerender(); };
    el.append(b);
  });
});
live('anom-sfilter', (el) => {
  el.replaceChildren();
  const m = statusMap(), inG = (anomAll() || []).filter((x) => anomGroup === 'Все' || x.group === anomGroup);
  const l = inG.filter((x) => !isArch(x, m)), arch = inG.length - l.length;
  if (anomStatus === 'Архив' && !arch) anomStatus = 'Все';
  ['Все', 'Не разобрано', ...STATUSES].concat(arch ? ['Архив'] : []).forEach((g) => {
    const n = g === 'Архив' ? arch : g === 'Все' ? l.length : g === 'Не разобрано' ? l.filter((x) => !stOf(x, m)).length : l.filter((x) => stOf(x, m) === g).length;
    const b = document.createElement('button'); b.type = 'button';
    b.textContent = g + ' ' + n; b.setAttribute('aria-pressed', String(g === anomStatus));
    b.onclick = () => { anomStatus = g; window.kxRerender(); };
    el.append(b);
  });
});
const stamp2 = (iso) => { const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const whoLogin = (e) => String(e || '').replace(/@kassa\.khotel$/, '');
const statusCell = (tr, x, m) => {
  const c = document.createElement('td'); c.className = 'stcell';
  const sel = document.createElement('select'); sel.className = 'stsel';
  sel.setAttribute('aria-label', 'Статус нестыковки');
  const cur = stOf(x, m), rec = m.get(x.k);
  [['', 'Не разобрано'], ...STATUSES.map((v) => [v, v])].forEach(([v, t]) => {
    const o = document.createElement('option'); o.value = v; o.textContent = t; o.selected = v === cur; sel.append(o);
  });
  sel.dataset.st = ST_CLS[cur] || 'none';
  if (rec && rec.status) sel.title = rec.status + ': ' + whoLogin(rec.updated_by) + ', ' + stamp2(rec.updated_at);
  sel.addEventListener('change', async () => {
    const v = sel.value; sel.disabled = true;
    try {
      const saved = await window.kxSaveStatus(x.k, v);
      const d = dash.data('astatus');
      const rows = (d.status === 'ok' ? d.data : []).filter((r) => r.key !== x.k).concat(saved);
      dash.setBase('astatus', rows); dash.refresh();
    } catch (e) {
      console.error(e); alert('Не удалось сохранить статус. Проверьте интернет и попробуйте ещё раз.');
      sel.value = cur; sel.disabled = false;
    }
  });
  c.append(sel); tr.append(c);
};
// ===== Разбор нестыковки: откуда цифра, почему не сходится, возможные причины, сообщение сотруднику =====
const anomOpen = new Set();
const xCtx = (sheet) => {
  const sd = dash.data('shifts'), od = dash.data('ops');
  if (sd.status !== 'ok' || !sheet) return null;
  const all = sd.data.slice().sort((a, b) => (a.date + a.shift < b.date + b.shift ? -1 : 1));
  const i = all.findIndex((s) => s.sheet === sheet);
  if (i < 0) return null;
  const ops = od.status === 'ok' ? od.data.filter((o) => o.sheet === sheet).sort((a, b) => a.row_no - b.row_no || (a.kind < b.kind ? -1 : 1)) : [];
  return {s: all[i], prev: all[i - 1] || null, next: all[i + 1] || null, ops};
};
const xRoom = (o) => { const m = String(o.item || '').match(/^\d{3}/); return m ? m[0] : ''; };
const xCur = (o) => (o.currency === 'KGS' ? '' : ' ' + (window.KX_FX[o.currency] ? window.KX_FX[o.currency][2] : o.currency));
const xOp = (o) => 'строка ' + o.row_no + ': ' + String(o.category || o.kind).toLowerCase() + (xRoom(o) ? ', номер ' + xRoom(o) : '') + ', ' + fmt(o.amount) + xCur(o);
const xName = (w) => { const n = String(w || '').trim().split(/\s+/)[0]; if (!n) return 'Коллеги'; return n === n.toUpperCase() ? n[0] + n.slice(1).toLowerCase() : n; };
const xRows = (text) => { const m = String(text || '').match(/Строк[аи] ([\d, ]+)/); return m ? m[1].split(/[, ]+/).filter(Boolean).map(Number) : []; };
const ASK = {
  'Двойная запись': 'Это одна оплата или две разные? Если одна, уберите, пожалуйста, лишнюю запись.',
  'Наличные или QR?': 'Как на самом деле заплатил гость: наличными или по QR? Исправьте, пожалуйста, колонку.',
  'Безнал без банка': 'На какой банк пришла оплата (Оптима, MBank, Бакай или другой)? Впишите, пожалуйста, в лист, чтобы сверить с выпиской.',
  'Возможный повтор': 'Это две разные оплаты или одна записана дважды?',
  'Расход без описания': 'Напишите, пожалуйста, на что потратили и кто получил деньги. Если есть чек, пришлите фото.',
  'Крупный расход': 'Что купили на эту сумму? Пришлите, пожалуйста, фото чека или накладной.',
  'Смена не принята': 'Отметьте, пожалуйста, в листе, кто принял смену («Принял»).',
  'Нет листа смены': 'Кто работал в эту смену? Заполните, пожалуйста, лист кассы.',
  'На QR директора': '',
  'Доходы не сходятся с кассой': 'Сверьте, пожалуйста, поступления по этому счёту за месяц с кассой ресепшена: каких оплат нет или какие записаны лишними?'
};
// Разбор: {chain: [[подпись, сумма, вид]], rows: [строки смены], why, hints: [], ask, head}
const explainAnom = (x) => {
  const c = xCtx(x.sheet), r = {chain: [], rows: [], why: x.text || '', hints: [], ask: ASK[x.type] != null ? ASK[x.type] : 'Проверьте, пожалуйста, и напишите, в чём дело.', head: x.type.toLowerCase()};
  if (!c) return r;
  const s = c.s, cashK = c.ops.filter((o) => o.method === 'Наличные' && o.currency === 'KGS');
  const cashChain = () => {
    const inn = cashK.filter((o) => o.kind === 'Приход'), out = cashK.filter((o) => o.kind === 'Расход');
    r.chain = [['Приняли на начало смены' + (c.prev ? ' (от смены ' + c.prev.key + ')' : ''), +s.start_kgs],
      ['Приход наличными' + (inn.length ? ' (строк: ' + inn.length + ')' : ''), +s.cash_in, 'plus'],
      ['Расход наличными' + (out.length ? ' (строк: ' + out.length + ')' : ''), -s.cash_out, 'minus'],
      ['По расчёту должно быть в кассе', +s.calc_kgs, 'total'],
      ['Записано в строке «Остаток»', s.rec_kgs == null ? null : +s.rec_kgs, 'rec']];
    r.rows = inn.concat(out);
    r.calc = 'приняли ' + fmt(s.start_kgs) + ' + приход наличными ' + fmt(s.cash_in) + ' − расход наличными ' + fmt(s.cash_out) + ' = ' + fmt(s.calc_kgs) + ' сом';
  };
  const nx = c.next;
  if (x.type === 'Неверный остаток на начало' && c.prev) {
    cashChain();
    const pv = c.prev, pvClose = pv.rec_kgs == null || (+pv.rec_kgs === 0 && +pv.calc_kgs > 0) ? +pv.calc_kgs : +pv.rec_kgs, gap = +s.start_kgs - pvClose;
    r.chain.unshift(['Сдала смена ' + pv.key, pvClose, 'rec']);
    r.why = 'Смена ' + pv.key + ' сдала ' + fmt(pvClose) + ' сом, а смена ' + x.key + ' записала, что приняла ' + fmt(s.start_kgs) + ' сом (разница ' + fmt(Math.abs(gap)) + '). Из-за этого по расчёту выходит ' + (gap > 0 ? 'недостача' : 'излишек') + ' ' + fmt(Math.abs(gap)) + ' сом.';
    r.hints.push('Если вместо ' + fmt(s.start_kgs) + ' взять ' + fmt(pvClose) + ', касса смены ' + x.key + ' сходится до сома: ' + fmt(pvClose) + ' + ' + fmt(s.cash_in) + ' − ' + fmt(s.cash_out) + ' = ' + fmt(+s.rec_kgs) + '. Денег не пропало, ошибка в строке «приняли на начало».');
    r.ask = 'Проверьте, пожалуйста, строку «приняли на начало» в листе ' + x.key + ': смена ' + pv.key + ' сдала ' + fmt(pvClose) + ' сом. Исправьте, если это опечатка.';
    r.head = 'в строке «приняли на начало» записано ' + fmt(s.start_kgs) + ' сом, а прошлая смена сдала ' + fmt(pvClose);
  } else if (['Недостача', 'Излишек', 'Остаток не вписан', 'Остаток не записан', 'Минус в кассе'].includes(x.type)) {
    cashChain();
    const rec = s.rec_kgs == null ? 0 : +s.rec_kgs, d = rec - +s.calc_kgs, a = Math.abs(d);
    if (x.type === 'Минус в кассе') {
      r.why = 'По строкам смены выдано больше, чем было в кассе: расчётный остаток ' + fmt(s.calc_kgs) + ' сом. Так не бывает, значит какой-то приход наличными не записан или расход записан лишний.';
      r.ask = 'Проверьте, пожалуйста, не пропущен ли приход наличными и нет ли лишнего расхода.';
      r.head = 'выдано больше, чем было в кассе';
    } else if (rec === 0 && +s.calc_kgs > 0) {
      r.why = 'В строке «Остаток» ' + (s.rec_kgs == null ? 'пусто' : 'записано 0') + ', а по расчёту в кассе должно быть ' + fmt(s.calc_kgs) + ' сом. Отчёт сравнивает эти две цифры, поэтому видит расхождение на всю сумму.';
      if (nx && Math.abs(+nx.start_kgs - +s.calc_kgs) < 1) r.hints.push('Следующая смена ' + nx.key + ' начала ровно с ' + fmt(nx.start_kgs) + ' сом. Значит, деньги передали, а остаток просто не вписали.');
      else if (nx) r.hints.push('Следующая смена ' + nx.key + ' начала с ' + fmt(nx.start_kgs) + ' сом, а не с ' + fmt(s.calc_kgs) + '. Кассу нужно пересчитать.');
      else r.hints.push('Следующей смены в таблице ещё нет: возможно, смена не закрыта и остаток впишут позже.');
      r.ask = 'Впишите, пожалуйста, остаток в лист ' + x.key + ' и отметьте «Принял(а)». Если в кассе на самом деле другая сумма, напишите сколько.';
      r.head = 'в строке «Остаток» ' + (s.rec_kgs == null ? 'пусто' : 'записано 0') + ', а по расчёту должно быть ' + fmt(s.calc_kgs) + ' сом';
    } else {
      r.why = 'По расчёту в кассе должно быть ' + fmt(s.calc_kgs) + ' сом, а записано ' + fmt(rec) + ' сом. ' + (d < 0 ? 'Не хватает ' : 'Лишние ') + fmt(a) + ' сом.';
      if (nx && Math.abs(+nx.start_kgs - rec) < 1) r.hints.push('Следующая смена ' + nx.key + ' приняла ' + fmt(nx.start_kgs) + ' сом, столько же, сколько записано. Значит, на руках действительно ' + (d < 0 ? 'меньше' : 'больше') + ' расчётного.');
      else if (nx && Math.abs(+nx.start_kgs - +s.calc_kgs) < 1) r.hints.push('Следующая смена ' + nx.key + ' приняла ' + fmt(nx.start_kgs) + ' сом, ровно по расчёту. Похоже, ошибка только в строке «Остаток», а деньги на месте.');
      c.ops.filter((o) => o.currency === 'KGS' && Math.abs(+o.amount - a) < 1).forEach((o) => {
        if (o.method === 'Наличные' && o.kind === 'Приход' && d < 0) r.hints.push('Разница равна приходу (' + xOp(o) + '). Возможно, гость заплатил картой, а записано наличными, или деньги не положили в кассу.');
        else if (o.method === 'Наличные' && o.kind === 'Расход' && d < 0) r.hints.push('Разница равна расходу (' + xOp(o) + '). Возможно, деньги выдали два раза, а записали один.');
        else if (o.method === 'Наличные' && o.kind === 'Расход' && d > 0) r.hints.push('Разница равна расходу (' + xOp(o) + '). Возможно, расход записан, но деньги из кассы не выдавали.');
        else if (o.method !== 'Наличные' && o.kind === 'Приход' && d > 0) r.hints.push('Разница равна оплате картой или QR (' + xOp(o) + '). Возможно, гость заплатил наличными, а записано картой.');
      });
      if (a < 100) r.hints.push('Разница маленькая: скорее всего, сдача или округление.');
      else if (a % 500 === 0) r.hints.push(d < 0 ? 'Сумма круглая: часто так бывает, когда деньги выдали (аванс, закуп, такси) и не записали.' : 'Сумма круглая: возможно, не записан приход наличными.');
      if (!r.hints.length) r.hints.push('Явной причины в листе нет. Нужно пересчитать кассу и проверить строки смены.');
      r.ask = d < 0 ? 'Напишите, пожалуйста, куда ушли ' + fmt(a) + ' сом: выдача не записана, сдача, ошибка в подсчёте? Пересчитайте кассу.' : 'Откуда лишние ' + fmt(a) + ' сом: не записан приход или не выдана сдача? Напишите, пожалуйста.';
      r.head = (d < 0 ? 'не хватает ' : 'лишние ') + fmt(a) + ' сом';
    }
  } else if (x.type === 'Передача смены' && nx) {
    const close = s.rec_kgs == null ? +s.calc_kgs : +s.rec_kgs, d = +nx.start_kgs - close;
    r.chain = [['Сдали в конце смены ' + s.key + ' (строка «Остаток»)', close, 'total'], ['Приняли на начало смены ' + nx.key, +nx.start_kgs, 'rec']];
    r.why = 'Смена ' + s.key + ' записала в конце ' + fmt(close) + ' сом, а смена ' + nx.key + ' начала с ' + fmt(nx.start_kgs) + ' сом. Разница ' + fmt(Math.abs(d)) + ' сом ' + (d < 0 ? 'пропала при передаче.' : 'появилась при передаче.');
    r.hints.push('Обычно так бывает, если при передаче кто-то взял деньги и не записал, или одна из смен ошиблась в подсчёте.');
    r.ask = 'Сколько было в кассе при передаче смены? Пересчитайте, пожалуйста, вместе с ' + xName(nx.handed_by || s.taken_by) + ' и напишите.';
    r.head = 'при передаче смены разница ' + fmt(Math.abs(d)) + ' сом';
  } else if (x.type === 'Итог карт не сходится') {
    const cards = c.ops.filter((o) => o.method !== 'Наличные' && o.kind === 'Приход');
    r.rows = cards;
    r.chain = [['Сумма строк с оплатой картой и QR', +s.card, 'total'], ['Записано в итоге карт', s.rec_card == null ? null : +s.rec_card, 'rec']];
    const a = Math.abs((+s.rec_card || 0) - +s.card);
    r.why = 'Итог по картам в листе не совпадает с суммой строк, где оплата картой или QR. Разница ' + fmt(a) + ' сом.';
    cards.filter((o) => Math.abs(+o.amount - a) < 1).forEach((o) => r.hints.push('Разница равна строке (' + xOp(o) + '): возможно, она не вошла в итог или записана лишняя.'));
    r.ask = 'Какая сумма правильная? Сверьте, пожалуйста, с чеком терминала и исправьте итог или строки.';
    r.head = 'итог карт не сходится на ' + fmt(a) + ' сом';
  } else if (x.type === 'Передача валюты' && nx) {
    const [p, , unit, many] = window.KX_FX[x.cur], close = +(s['rec_' + p] == null ? s['calc_' + p] : s['rec_' + p]), took = +nx['start_' + p], d = took - close;
    r.unit = unit;
    r.chain = [['Сдали в конце смены ' + s.key + (s['rec_' + p] == null ? ' (по расчёту)' : ''), close, 'total'], ['Приняли на начало смены ' + nx.key, took, 'rec']];
    r.why = 'В конце смены ' + s.key + ' было ' + fmt(close) + ' ' + unit + ', а смена ' + nx.key + ' начала с ' + fmt(took) + ' ' + unit + '. Разница ' + fmt(Math.abs(d)) + ' ' + unit + '.';
    r.hints.push(d < 0 ? 'Возможно, валюту сдали или разменяли и не записали, или следующая смена забыла вписать её на начало.' : 'Возможно, приход ' + many + ' не записан в прошлой смене.');
    r.ask = 'Сколько ' + many + ' было в кассе при передаче смены? Пересчитайте, пожалуйста, и напишите.';
    r.head = 'при передаче смены разница ' + fmt(Math.abs(d)) + ' ' + unit;
  } else if (x.cur) {
    const [p, , unit, many] = window.KX_FX[x.cur];
    r.rows = c.ops.filter((o) => o.currency === x.cur);
    r.chain = [['Приняли ' + many + ' на начало', +s['start_' + p]], ['Приход ' + many, +s[p + '_in'], 'plus'], ['Расход ' + many, -s[p + '_out'], 'minus'],
      ['По расчёту должно быть', +s['calc_' + p], 'total'], ['Записано', s['rec_' + p] == null ? null : +s['rec_' + p], 'rec']];
    r.unit = unit;
    r.ask = 'Сколько ' + many + ' было в кассе на конец смены? Если был обмен или сдача гостю, напишите, пожалуйста.';
  } else {
    const nums = x.rows && x.rows.length ? x.rows : xRows(x.text);
    r.rows = c.ops.filter((o) => nums.includes(o.row_no));
  }
  return r;
};
const anomMsg = (x, r) => {
  const cash = ['Касса', 'Поступления', 'Расходы'].includes(x.group);
  const where = cash ? 'Смена ' + x.key : x.group === 'Сводка' ? 'Сводка по номерам за ' + x.day + (x.rooms && x.rooms.length ? ', ' + x.key.toLowerCase() + ' (номер комнаты)' : '')
    : x.group + ', ' + x.day + (x.key && x.key !== 'месяц' ? ', ' + x.key : '');
  const L = [xName(x.who) + ', вопрос ' + (x.group === 'Сводка' ? 'по сводке.' : cash ? 'по кассе.' : '(' + x.group.toLowerCase() + ').'), where + ': ' + r.head + '.'];
  if (r.calc) L.push('Как посчитано: ' + r.calc + (r.chain.length > 4 && r.chain[4][1] != null ? ', а в строке «Остаток» записано ' + fmt(r.chain[4][1]) + ' сом.' : '.'));
  else if (r.why && r.why !== r.head) L.push(r.why);
  if (r.rows.length && !r.calc) L.push('Строки: ' + r.rows.map(xOp).join('; ') + '.');
  if (r.hints[0]) L.push(r.hints[0]);
  if (r.ask) L.push(r.ask);
  return L.join('\n');
};
const anomCopy = async (text, btn) => {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.append(t); t.select();
    try { ok = document.execCommand('copy'); } catch (er) {} t.remove();
  }
  if (btn) { btn.classList.add(ok ? 'done' : 'fail'); btn.title = ok ? 'Скопировано, вставьте в WhatsApp' : 'Не удалось скопировать: выделите текст вручную'; setTimeout(() => { btn.classList.remove('done', 'fail'); btn.title = 'Скопировать сообщение сотруднику'; }, 1800); }
  return ok;
};
const anomDetail = (x, cols) => {
  const r = explainAnom(x), msg = anomMsg(x, r);
  const tr = document.createElement('tr'); tr.className = 'ax-row';
  const c = document.createElement('td'); c.colSpan = cols; tr.append(c);
  const box = document.createElement('div'); box.className = 'ax'; c.append(box);
  const sec = (title, icon) => { const s = document.createElement('section'); const h = document.createElement('h4'); h.append(svgIcon(icon), document.createTextNode(title)); s.append(h); box.append(s); return s; };
  if (r.chain.length) {
    const s = sec('Откуда эта цифра', 'calc');
    const ol = document.createElement('div'); ol.className = 'ax-chain';
    r.chain.forEach(([lb, v, kind]) => {
      const row = document.createElement('div'); row.className = 'ax-step' + (kind ? ' ' + kind : '');
      const a = document.createElement('span'); a.textContent = lb;
      const b = document.createElement('b'); b.textContent = v == null ? 'не записано' : (v > 0 && kind === 'plus' ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v)) + ' ' + (r.unit || 'сом');
      row.append(a, b); ol.append(row);
    });
    s.append(ol);
  }
  if (r.rows.length) {
    const s = sec('Строки смены ' + x.key, 'list');
    const ul = document.createElement('ul'); ul.className = 'ax-ops';
    r.rows.forEach((o) => { const li = document.createElement('li'); const sg = o.kind === 'Расход' ? '−' : '+';
      li.innerHTML = '<span class="ax-n"></span><span class="ax-t"></span><b></b>';
      li.children[0].textContent = o.row_no; li.children[1].textContent = String(o.category || o.kind) + (xRoom(o) ? ', номер ' + xRoom(o) : '') + ' · ' + (o.method === 'Наличные' ? 'наличные' : 'карта/QR' + (o.channel && o.channel !== 'Не указан' ? ', ' + o.channel : ''));
      li.children[2].textContent = sg + fmt(o.amount) + xCur(o); li.children[2].className = o.kind === 'Расход' ? 'neg' : 'pos'; ul.append(li); });
    s.append(ul);
  }
  const w = sec('Почему это нестыковка', 'alert'); const pw = document.createElement('p'); pw.textContent = r.why; w.append(pw);
  if (r.hints.length) { const h = sec('Возможные причины', 'bulb'); const ul = document.createElement('ul'); ul.className = 'ax-hints'; r.hints.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.append(li); }); h.append(ul); }
  const m = sec('Сообщение сотруднику', 'chat');
  const pre = document.createElement('pre'); pre.className = 'ax-msg'; pre.textContent = msg; m.append(pre);
  const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn primary ax-copy'; bt.append(svgIcon('copy'), document.createTextNode('Скопировать для WhatsApp'));
  bt.onclick = async () => { const ok = await anomCopy(msg); bt.lastChild.textContent = ok ? 'Скопировано ✓' : 'Выделите текст и скопируйте'; setTimeout(() => { bt.lastChild.textContent = 'Скопировать для WhatsApp'; }, 1800); };
  m.append(bt);
  return {tr, msg, box};
};
live('anom-rows', (tb) => {
  tb.replaceChildren();
  const all = anomAll(), m = statusMap();
  if (!all) return;
  const inArch = anomStatus === 'Архив';
  const l = all.filter((x) => (anomGroup === 'Все' || x.group === anomGroup) && isArch(x, m) === inArch
    && (anomStatus === 'Все' || inArch || (anomStatus === 'Не разобрано' ? !stOf(x, m) : stOf(x, m) === anomStatus)));
  if (!l.length) { const tr = document.createElement('tr'); td(tr, all.length ? 'Нет нестыковок с таким фильтром.' : 'За этот период нестыковок не найдено.', 'ok').colSpan = 8; tb.append(tr); return; }
  // Бухгалтерия: всё, что сейчас в списке, одним нажатием в архив (или обратно)
  const bulk = canArch() ? l.filter((x) => x.group === ARCH_GROUP) : [];
  if (bulk.length > 1 && (inArch || anomGroup === ARCH_GROUP)) {
    const tr = document.createElement('tr'); tr.className = 'arch-bar noprint'; const c = document.createElement('td'); c.colSpan = 8;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.append(svgIcon(inArch ? 'undo' : 'archive'), document.createTextNode(inArch ? 'Вернуть из архива все ' + bulk.length : 'Убрать в архив все ' + bulk.length));
    b.onclick = async () => {
      const nn = buhPl(bulk.length, ['нестыковку', 'нестыковки', 'нестыковок']);
      if (!confirm(inArch ? 'Вернуть из архива ' + nn + ' бухгалтерии?' : 'Убрать в архив ' + nn + ' бухгалтерии из этого списка? Их можно будет вернуть из «Архива».')) return;
      b.disabled = true; if (!(await setArch(bulk, !inArch))) b.disabled = false;
    };
    c.append(b); tr.append(c); tb.append(tr);
  }
  l.forEach((x) => {
    const oid = x.k || String(x.id), open = anomOpen.has(oid);
    const tr = document.createElement('tr'); tr.dataset.key = String(x.id);
    if (x.level === 'info') tr.className = 'aside';
    const [lt, lc] = LEVEL[x.level] || LEVEL.check;
    const pill = document.createElement('span'); pill.className = 'pill ' + lc; pill.textContent = lt;
    tdNode(tr, pill); statusCell(tr, x, m); td(tr, x.day, 'lbl'); td(tr, x.key); tdNode(tr, x.who ? person(x.who) : document.createTextNode(''));
    const tcell = td(tr, x.type); tcell.classList.add('ax-type');
    td(tr, x.text).classList.add('atext'); td(tr, x.amount, 'num');
    const act = document.createElement('span'); act.className = 'ax-act noprint';
    const more = document.createElement('button'); more.type = 'button'; more.className = 'iconb' + (open ? ' on' : ''); more.append(svgIcon('info'));
    more.title = open ? 'Скрыть разбор' : 'Подробный разбор: откуда цифра и почему'; more.setAttribute('aria-label', more.title); more.setAttribute('aria-expanded', String(open));
    more.onclick = () => { if (anomOpen.has(oid)) anomOpen.delete(oid); else anomOpen.add(oid); window.kxRerender(); };
    const cp = document.createElement('button'); cp.type = 'button'; cp.className = 'iconb'; cp.append(svgIcon('copy'));
    cp.title = 'Скопировать сообщение сотруднику'; cp.setAttribute('aria-label', cp.title);
    cp.onclick = () => anomCopy(anomMsg(x, explainAnom(x)), cp);
    act.append(more, cp); if (x.group === ARCH_GROUP && canArch()) act.append(archBtn(x, !inArch)); tcell.append(act);
    tb.append(tr);
    if (open) {
      const d = anomDetail(x, 8); d.tr.dataset.key = String(x.id) + '-x'; tb.append(d.tr);
      requestAnimationFrame(() => { const sc = tb.closest('.scroll'); if (sc) d.box.style.width = Math.max(260, sc.clientWidth - 24) + 'px'; });
    }
  });
  applySearch(tb);
});
live('anom-people', (tb) => {
  tb.replaceChildren();
  const l = anomAll();
  if (!l) return;
  const m = new Map();
  l.filter((x) => x.who && x.level !== 'info').forEach((x) => {
    const r = m.get(x.who) || {who: x.who, n: 0, short_n: 0, short: 0, surplus: 0, dbl: 0};
    r.n++;
    if (x.type === 'Недостача') { r.short_n++; r.short += +x.amount || 0; }
    if (x.type === 'Излишек') r.surplus += +x.amount || 0;
    if (x.type === 'Двойная запись' || x.type === 'Возможный повтор' || x.type === 'Наличные или QR?') r.dbl++;
    m.set(x.who, r);
  });
  const rows = [...m.values()].sort((a, b) => b.short - a.short || b.n - a.n);
  if (!rows.length) { const tr = document.createElement('tr'); td(tr, 'Нестыковок у кассиров нет.', 'ok').colSpan = 6; tb.append(tr); return; }
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.who;
    tdNode(tr, person(r.who)); td(tr, r.n, 'num'); td(tr, r.short_n, 'num');
    const c = td(tr, r.short, 'num'); if (r.short) c.classList.add('down');
    td(tr, r.surplus, 'num'); td(tr, r.dbl, 'num');
    tr.style.cursor = 'pointer';
    tr.onclick = () => { const i = document.querySelector('.kx input[data-search="anom-rows"]'); if (i) { i.value = String(r.who); anomGroup = 'Все'; window.kxRerender(); document.getElementById('anom-list').scrollIntoView({behavior: 'smooth', block: 'start'}); } };
    tb.append(tr);
  });
});
const anomXlsx = () => {
  const l = anomAll();
  if (!l || !window.kxXlsx) return;
  const lv = {error: 'Серьёзно', check: 'Проверить', info: 'Для сведения'};
  const m = statusMap();
  const rows = [['Важность', 'Статус', 'Кто поставил', 'Дата', 'Смена или номер', 'Кассир', 'Раздел', 'Что не так', 'Подробно', 'Сумма, сом', 'Архив']]
    .concat(l.map((x) => [lv[x.level] || '', stOf(x, m) || 'Не разобрано', m.get(x.k) && m.get(x.k).status ? whoLogin(m.get(x.k).updated_by) + ', ' + stamp2(m.get(x.k).updated_at) : '', x.date.slice(8, 10) + '.' + x.date.slice(5, 7) + '.' + x.date.slice(0, 4), x.key || '', x.who || '', x.group, x.type, x.text, x.amount == null ? '' : Math.round(+x.amount), isArch(x, m) ? 'в архиве' : '']));
  const p = periodLabel().replace(/[^\wа-яА-ЯёЁ.\- ]/g, '').trim();
  window.kxDownload(window.kxXlsx([{name: 'Нестыковки', rows, widths: [12, 15, 20, 11, 14, 14, 13, 22, 90, 12, 10]}]), 'Нестыковки K Hotel ' + p + '.xlsx');
};
const axb = document.getElementById('anom-xlsx');
if (axb) axb.addEventListener('click', anomXlsx);

// Вкладка «Табель»
let tabelMonth = null;
const MONN = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const monLabel = (m) => MONN[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
const tabMonths = () => { const d = dash.data('tabsum'); return d.status === 'ok' ? [...new Set(d.data.map((r) => r.month))].sort() : []; };
const tabSel = () => {
  const ms = tabMonths();
  if (tabelMonth && ms.includes(tabelMonth)) return tabelMonth;
  const cur = window.kxToday().slice(0, 7);
  const past = ms.filter((m) => m <= cur);
  return past.length ? past[past.length - 1] : ms[ms.length - 1] || null;
};
const tabRows = (m) => { const d = dash.data('tabsum'); return d.status === 'ok' ? d.data.filter((r) => r.month === m) : []; };
const tabLink = () => { const d = dash.data('tablink'); return new Map(d.status === 'ok' ? d.data.map((x) => [x.id, x]) : []); };
const tabelPick = document.getElementById('tabel-pick');
if (tabelPick) tabelPick.addEventListener('change', () => { tabelMonth = tabelPick.value; window.kxRerender(); });
const posOrder = (p) => { const i = ['fom', 'recep', 'host', 'bell'].findIndex((x) => String(p).toLowerCase().startsWith(x)); return i < 0 ? 9 : i; };
const sortTab = (rows) => rows.slice().sort((a, b) => window.kxDept(a.position)[0] - window.kxDept(b.position)[0] || a.row_no - b.row_no);
// Строка-заголовок отдела в таблице
const deptRow = (tb, name, n, cols) => {
  const tr = document.createElement('tr'); tr.className = 'dept';
  const c = document.createElement('td'); c.colSpan = cols;
  const b = document.createElement('b'); b.textContent = name; const sm = document.createElement('small'); sm.textContent = ' · ' + n + ' чел.';
  // название и счётчик в одной обёртке: она прилипает к левому краю целиком, иначе при прокрутке вбок они наезжают друг на друга
  const w = document.createElement('span'); w.className = 'dn'; w.append(b, sm);
  c.append(w); tr.append(c); tb.append(tr);
};
const withDepts = (rows, cols, tb, each) => {
  let cur = null;
  const counts = {}; rows.forEach((r) => { const d = window.kxDept(r.position || (r.r && r.r.position))[1]; counts[d] = (counts[d] || 0) + 1; });
  rows.forEach((r) => {
    const d = window.kxDept(r.position || (r.r && r.r.position))[1];
    if (d !== cur) { cur = d; deptRow(tb, d, counts[d], cols); }
    each(r);
  });
};
// Уволенные: если первый день «уволен(а)» уже наступил, человек уходит из своего отдела вниз, в свёрнутую строку.
// В итогах, ведомости и выгрузке в Excel он остаётся.
let showFired = false;
const firedSince = (r, m) => {
  for (let i = 1; i <= (r.ndays || 31); i++) if (window.kxCell((r.days || {})[String(i)]).kind === 'fired') return m + '-' + String(i).padStart(2, '0');
  return null;
};
const splitFired = (rows, m) => {
  const today = window.kxToday(), act = [], gone = [];
  rows.forEach((r) => { const f = firedSince(r, m); (f && f <= today ? gone : act).push(r); });
  return [act, gone];
};
const firedRows = (tb, gone, cols, each) => {
  if (!gone.length) return;
  const tr = document.createElement('tr'); tr.className = 'dept fired';
  const c = document.createElement('td'); c.colSpan = cols;
  const b = document.createElement('b'); b.textContent = 'Уволенные';
  const sm = document.createElement('small'); sm.textContent = ' · ' + gone.length + ' чел. ';
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'link'; btn.textContent = showFired ? 'скрыть' : 'показать';
  btn.onclick = () => { showFired = !showFired; window.kxRerender(); };
  sm.append(btn);
  const w = document.createElement('span'); w.className = 'dn'; w.append(b, sm);
  c.append(w); tr.append(c); tb.append(tr);
  if (showFired) gone.forEach(each);
};

live('tabel-title', (el) => {
  const ms = tabMonths(), m = tabSel();
  if (tabelPick) tabelPick.replaceChildren(...ms.slice().reverse().map((x) => { const o = document.createElement('option'); o.value = x; o.textContent = monLabel(x); o.selected = x === m; return o; }));
  el.textContent = m ? 'за ' + monLabel(m) : '';
});
live('tabel-kpis', (el) => {
  el.replaceChildren();
  const d = dash.data('tabsum');
  if (d.status !== 'ok') { el.textContent = d.status === 'error' ? 'Не удалось загрузить табель.' : '—'; return; }
  const rows = tabRows(tabSel());
  const sum = (f) => rows.reduce((a, r) => a + (+r[f] || 0), 0);
  const people = new Set(rows.map((r) => r.key)).size;
  const I = {
    ppl: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
    done: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
    plan: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 9h18M8 2.5v4M16 2.5v4"/>',
    hrs: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    off: '<path d="M17 8h1a4 4 0 0 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><path d="M6 2v3M10 2v3M14 2v3"/>',
    adv: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
  };
  [['ppl', 'blue', 'Сотрудников', fmt(people), rows.length !== people ? rows.length + ' строк в табеле' : 'в табеле'],
   ['done', 'green', 'Отработано смен', fmt(sum('done_shifts')), sum('done') + ' рабочих дней'],
   ['plan', 'violet', 'Смен по графику', fmt(sum('shifts')), 'за весь месяц'],
   ['hrs', 'sky', 'Часов по графику', fmt(sum('hours')), 'всего'],
   ['off', 'amber', 'Выходных дней', fmt(sum('off')), sum('train') ? 'и ' + sum('train') + ' дн. стажировки' : 'у всех вместе'],
   ['adv', 'orange', 'Авансы по табелю', fmt(sum('advance')), 'сом']].forEach(([ic, color, lb, v, sub]) => {
    const k = document.createElement('div'); k.className = 'kpi rk';
    const c = document.createElement('span'); c.className = 'ic ' + color;
    c.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + I[ic] + '</svg>';
    const b = document.createElement('div');
    const a1 = document.createElement('div'); a1.className = 'l'; a1.textContent = lb;
    const a2 = document.createElement('div'); a2.className = 'v'; a2.textContent = v;
    const a3 = document.createElement('div'); a3.className = 's'; a3.textContent = sub;
    b.append(a1, a2, a3); k.append(c, b); el.append(k);
  });
});
// Выбранные галочкой сотрудники и их расчёт
const payKey = (r) => window.kxNameKey(r.name) + '|' + String(r.position || '').toLowerCase();
let paySel = new Set();
try { paySel = new Set(JSON.parse(localStorage.getItem('kx-pay-sel') || '[]')); } catch (e) {}
const savePaySel = () => { try { localStorage.setItem('kx-pay-sel', JSON.stringify([...paySel])); } catch (e) {} };
const payAll = document.getElementById('pay-all');
if (payAll) payAll.addEventListener('change', () => {
  tabRows(tabSel()).forEach((r) => { if (payAll.checked) paySel.add(payKey(r)); else paySel.delete(payKey(r)); });
  savePaySel(); window.kxRerender();
});
const staffMatch = (r) => {
  const same = baseRows('staff').filter((x) => window.kxSameName(x.full_name, r.name));
  const pos = same.filter((x) => window.kxPosKey(x.position) === window.kxPosKey(r.position));
  // Имя из ИИ-консьержа бывает одним словом. Если под него подходит несколько человек из штатного, ставку не угадываем
  if (r.con && (pos.length > 1 || (!pos.length && same.length > 1))) return {st: null, amb: (pos.length ? pos : same).map((x) => x.full_name)};
  return {st: pos[0] || same[0] || null, amb: null};
};
const staffFor = (r) => staffMatch(r).st;
const payRows = () => {
  const lk = tabLink();
  return sortTab(tabRows(tabSel())).filter((r) => paySel.has(payKey(r))).map((r) => {
    const sm = staffMatch(r), st = sm.st, l = lk.get(r.id) || {cash_adv: 0};
    const rate = st && st.shift_rate != null ? +st.shift_rate : null, sal = st && st.salary != null ? +st.salary : null;
    const fixed = st && (sal != null || st.salary_usd != null || st.bonus_pct != null);
    let now, month;
    if (rate != null) { now = r.done_shifts * rate; month = r.shifts * rate; }
    else if (fixed && r.shifts > 0 && st.salary_usd == null && st.bonus_pct == null) { now = sal * r.done_shifts / r.shifts; month = sal; }
    else if (fixed) {
      // оклад без отметок в табеле: за полный месяц; «на сегодня» — по доле прошедших дней
      month = staffMonth(st).v;
      const t = window.kxToday(), m = r.month, nd = r.ndays || 30;
      const frac = t.slice(0, 7) > m ? 1 : t.slice(0, 7) < m ? 0 : Math.min(1, +t.slice(8, 10) / nd);
      now = month == null ? null : month * frac;
    } else { now = null; month = null; }
    const adv = Math.max(+r.advance || 0, +l.cash_adv || 0);
    return {r, st, amb: sm.amb, rate, sal, now, month, adv, cash_adv: +l.cash_adv || 0, pay: month == null ? null : month - adv, position: r.position};
  });
};
live('pay-count', (el) => { const n = payRows().length; el.textContent = n ? '(' + n + ')' : ''; });
live('pay-kpis', (el) => {
  el.replaceChildren();
  const rows = payRows();
  if (!rows.length) { const p = document.createElement('p'); p.className = 'empty-msg'; p.textContent = 'Никто не выбран. Отметьте сотрудников галочкой в таблице «Кто сколько работал» ниже.'; el.append(p); el.classList.add('empty'); return; }
  el.classList.remove('empty');
  const s = (f) => rows.reduce((a, x) => a + (+x[f] || 0), 0);
  const I = {
    ppl: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
    done: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    adv: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    pay: '<path d="M12 2v20"/><path d="M17 6.5C16.2 5 14.4 4 12 4 9.2 4 7.5 5.4 7.5 7.5c0 4.5 9.5 2.5 9.5 7.5 0 2.1-2 3.5-5 3.5-2.6 0-4.5-1-5.5-2.8"/>',
    warn: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'
  };
  const noRate = rows.filter((x) => x.month == null).length;
  [['ppl', 'blue', 'Выбрано', fmt(rows.length), 'сотрудников'],
   ['done', 'green', 'Отработано смен', fmt(rows.reduce((a, x) => a + x.r.done_shifts, 0)), rows.reduce((a, x) => a + x.r.done, 0) + ' дней на сегодня'],
   ['money', 'violet', 'Начислено за месяц', fmt(s('month')), 'на сегодня ' + fmt(s('now'))],
   ['adv', 'orange', 'Авансы', fmt(s('adv')), 'сом'],
   ['pay', 'sky', 'К выплате', fmt(s('pay')), 'сом за месяц'],
   ['warn', noRate ? 'orange' : 'green', 'Без ставки', fmt(noRate), noRate ? 'впишите в штатное' : 'у всех есть ставка']].forEach(([ic, color, lb, v, sub]) => {
    const k = document.createElement('div'); k.className = 'kpi rk';
    const c = document.createElement('span'); c.className = 'ic ' + color;
    c.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + I[ic] + '</svg>';
    const b = document.createElement('div');
    const a1 = document.createElement('div'); a1.className = 'l'; a1.textContent = lb;
    const a2 = document.createElement('div'); a2.className = 'v'; a2.textContent = v;
    const a3 = document.createElement('div'); a3.className = 's'; a3.textContent = sub;
    b.append(a1, a2, a3); k.append(c, b); el.append(k);
  });
});
live('pay-rows', (tb) => {
  tb.replaceChildren();
  const rows = payRows();
  const card = document.getElementById('tabel-pay');
  if (card) card.querySelector('.scroll').hidden = !rows.length;
  if (!rows.length) return;
  const tot = {done: 0, ds: 0, hours: 0, now: 0, month: 0, adv: 0, pay: 0};
  withDepts(rows, 11, tb, (x) => {
    const tr = document.createElement('tr');
    tdNode(tr, person(x.r.name)); td(tr, x.r.position);
    td(tr, x.r.done, 'num'); td(tr, x.r.done_shifts, 'num'); td(tr, x.r.hours, 'num');
    td(tr, x.rate, 'num'); td(tr, x.sal, 'num');
    if (x.amb) { const c = td(tr, 'ставка не определена', 'warn'); c.colSpan = 2; c.title = 'В «Штатном расписании» под имя «' + x.r.name + '» подходят: ' + x.amb.join(', ') + '. Запишите в ИИ-консьерже имя с фамилией.'; }
    else if (x.month == null) { const c = td(tr, 'ставка не задана', 'warn'); c.colSpan = 2; c.title = 'Впишите ставку за смену или оклад в «Штатном расписании»'; }
    else { td(tr, x.now, 'num'); td(tr, x.month, 'num'); }
    const ac = td(tr, x.adv, 'num'); ac.title = 'Аванс по табелю ' + fmt(+x.r.advance || 0) + ', из кассы ' + fmt(x.cash_adv);
    const pc = td(tr, x.pay, 'num'); if (x.pay != null) pc.classList.add('strong');
    tb.append(tr);
    tot.done += x.r.done; tot.ds += x.r.done_shifts; tot.hours += x.r.hours; tot.now += x.now || 0; tot.month += x.month || 0; tot.adv += x.adv; tot.pay += x.pay || 0;
  });
  const tr = document.createElement('tr'); tr.className = 'total';
  td(tr, 'Итого', 'lbl'); td(tr, '');
  td(tr, tot.done, 'num'); td(tr, Math.round(tot.ds * 100) / 100, 'num'); td(tr, tot.hours, 'num'); td(tr, ''); td(tr, '');
  td(tr, tot.now, 'num'); td(tr, tot.month, 'num'); td(tr, tot.adv, 'num'); td(tr, tot.pay, 'num');
  tb.append(tr);
});
const payXlsx = document.getElementById('pay-xlsx');
if (payXlsx) payXlsx.onclick = () => {
  const rows = payRows(); if (!rows.length || !window.kxXlsx) { alert('Сначала отметьте сотрудников галочкой.'); return; }
  const m = tabSel();
  const data = [['Сотрудник', 'Должность', 'Отработано дней', 'Отработано смен', 'Часов', 'Смен по графику', 'Ставка за смену', 'Оклад', 'Начислено на сегодня', 'Начислено за месяц', 'Аванс по табелю', 'Аванс из кассы', 'Удержан аванс', 'К выплате']]
    .concat(rows.map((x) => [x.r.name, x.r.position, x.r.done, x.r.done_shifts, x.r.hours, x.r.shifts, x.rate == null ? '' : x.rate, x.sal == null ? '' : x.sal,
      x.now == null ? '' : Math.round(x.now), x.month == null ? '' : Math.round(x.month), +x.r.advance || 0, x.cash_adv, x.adv, x.pay == null ? (x.amb ? 'ставка не определена: в штатном несколько человек с таким именем' : 'ставка не задана') : Math.round(x.pay)]));
  window.kxDownload(window.kxXlsx([{name: 'Зарплата ' + m, rows: data, widths: [28, 12, 10, 10, 8, 10, 10, 10, 12, 12, 12, 12, 12, 12]}]), 'Зарплата K Hotel ' + monLabel(m) + '.xlsx');
};
live('tabel-rows', (tb) => {
  tb.replaceChildren();
  const d = dash.data('tabsum');
  if (d.status !== 'ok') return;
  const rows = sortTab(tabRows(tabSel())), lk = tabLink();
  if (payAll) { const n = rows.filter((r) => paySel.has(payKey(r))).length; payAll.checked = !!rows.length && n === rows.length; payAll.indeterminate = n > 0 && n < rows.length; }
  if (!rows.length) { const tr = document.createElement('tr'); td(tr, 'В табеле за этот месяц пока нет строк.', 'ok').colSpan = 13; tb.append(tr); return; }
  const tot = {done: 0, done_shifts: 0, work: 0, shifts: 0, hours: 0, off: 0, train: 0, cash_shifts: 0, advance: 0, cash_adv: 0};
  rows.forEach((r) => { const l = lk.get(r.id) || {cash_shifts: 0, cash_adv: 0}; Object.keys(tot).forEach((k) => { tot[k] += +(k === 'cash_shifts' || k === 'cash_adv' ? l[k] : r[k]) || 0; }); });
  const [act, gone] = splitFired(rows, tabSel());
  const each = (r) => {
    const l = lk.get(r.id) || {cash_shifts: 0, cash_adv: 0};
    const tr = document.createElement('tr'); tr.dataset.key = r.id;
    const lab = document.createElement('label'); lab.className = 'chk';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = paySel.has(payKey(r)); cb.setAttribute('aria-label', 'Выбрать ' + r.name);
    cb.onchange = () => { if (cb.checked) paySel.add(payKey(r)); else paySel.delete(payKey(r)); savePaySel(); window.kxRerender(); };
    lab.append(cb, person(r.name)); tdNode(tr, lab);
    if (cb.checked) tr.classList.add('picked');
    td(tr, r.position);
    [r.done, r.done_shifts, r.work, r.shifts, r.hours, r.off, r.train].forEach((v) => td(tr, v, 'num'));
    const cs = td(tr, /recep|fom|host/i.test(r.position) ? l.cash_shifts : null, 'num');
    td(tr, r.advance, 'num');
    const ca = td(tr, l.cash_adv, 'num'); if (l.cash_adv > (r.advance || 0) + 0.5) { ca.classList.add('down'); ca.title = 'Из кассы выдано больше, чем записано в табеле'; }
    td(tr, [r.note, ...r.marks].filter(Boolean).join('; '));
    tb.append(tr);
  };
  withDepts(act, 13, tb, each);
  firedRows(tb, gone, 13, each);
  const tr = document.createElement('tr'); tr.className = 'total';
  td(tr, 'Итого', 'lbl'); td(tr, '');
  ['done', 'done_shifts', 'work', 'shifts', 'hours', 'off', 'train', 'cash_shifts', 'advance', 'cash_adv'].forEach((k) => td(tr, Math.round(tot[k] * 100) / 100, 'num'));
  td(tr, ''); tb.append(tr);
});
live('tabel-cal', (tbl) => {
  tbl.replaceChildren();
  const d = dash.data('tabsum');
  if (d.status !== 'ok') return;
  const m = tabSel(), rows = sortTab(tabRows(m));
  if (!rows.length) return;
  const n = Math.max(...rows.map((r) => r.ndays)), today = window.kxToday();
  const th = document.createElement('thead'), hr = document.createElement('tr');
  const h0 = document.createElement('th'); h0.textContent = 'Сотрудник'; hr.append(h0);
  for (let i = 1; i <= n; i++) {
    const iso = m + '-' + String(i).padStart(2, '0'), wd = new Date(iso + 'T00:00:00Z').getUTCDay();
    const h = document.createElement('th'); h.className = 'cd' + (wd === 0 || wd === 6 ? ' we' : '') + (iso === today ? ' td' : '');
    h.innerHTML = '<small>' + WD[wd] + '</small><span>' + i + '</span>'; hr.append(h);
  }
  const hs = document.createElement('th'); hs.className = 'num'; hs.textContent = 'Смен'; hr.append(hs);
  th.append(hr); tbl.append(th);
  const tb = document.createElement('tbody');
  const [act, gone] = splitFired(rows, m);
  const each = (r) => {
    const tr = document.createElement('tr');
    const c0 = document.createElement('td'); c0.className = 'cn ed' + (r.con ? ' con' : ''); c0.append(person(r.name)); c0.title = r.con ? 'Смены из ИИ-консьержа' : 'Нажмите, чтобы изменить или убрать';
    c0.onclick = () => (r.con ? conMsg(c0, r) : personMenu(c0, r));
    const ps = document.createElement('small'); ps.textContent = r.position + (r.con ? (r.position ? ' · ' : '') + 'консьерж' : ''); c0.append(ps); tr.append(c0);
    for (let i = 1; i <= n; i++) {
      const iso = m + '-' + String(i).padStart(2, '0'), raw = r.days[String(i)], c = window.kxCell(raw);
      const cell = document.createElement('td'); cell.className = 'cc ed k-' + c.kind + (iso === today ? ' td' : '') + (iso > today ? ' fut' : '');
      cell.tabIndex = 0; cell.setAttribute('role', 'button');
      const lock = !r.con && pastLocked(iso, raw, today);
      if (lock) cell.classList.add('lk');
      if (r.con) cell.classList.add('con');
      cell.onclick = () => (r.con ? conMsg(cell, r) : lock ? lockMsg(cell) : dayMenu(cell, r, i, raw));
      cell.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cell.onclick(); } };
      cell.textContent = c.kind === 'work' ? String(raw).trim() : c.kind === 'off' ? '·' : c.kind === 'train' ? 'стж' : c.kind === 'fired' ? 'ув' : c.kind === 'mark' ? (c.short || '!') : '';
      cell.title = i + ' ' + MONG[+m.slice(5) - 1] + ': ' + (c.kind === 'work' ? c.hours + ' ч' : c.kind === 'off' ? 'выходной' : c.kind === 'train' ? 'стажировка' : c.kind === 'fired' ? 'уволен(а)' : c.kind === 'mark' ? c.text : 'не заполнено');
      if (lock) cell.title += ' · защищено';
      if (r.con) cell.title += ' · из ИИ-консьержа';
      tr.append(cell);
    }
    const cs = document.createElement('td'); cs.className = 'num'; cs.textContent = String(r.shifts); tr.append(cs);
    tb.append(tr);
  };
  withDepts(act, n + 2, tb, each);
  firedRows(tb, gone, n + 2, each);
  tbl.append(tb);
  const thToday = tbl.querySelector('th.td'), sc = tbl.closest('.scroll');
  if (thToday && sc && sc.dataset.scrolledFor !== m) { sc.dataset.scrolledFor = m; requestAnimationFrame(() => { sc.scrollLeft = Math.max(0, thToday.offsetLeft - sc.clientWidth / 2); }); }
});
live('tabel-months', (tb) => {
  tb.replaceChildren();
  const d = dash.data('tabsum');
  if (d.status !== 'ok') return;
  tabMonths().slice().reverse().forEach((m) => {
    const rows = tabRows(m), s = (f) => rows.reduce((a, r) => a + (+r[f] || 0), 0);
    const tr = document.createElement('tr'); tr.dataset.key = m; tr.style.cursor = 'pointer';
    if (m === tabSel()) tr.className = 'sel';
    td(tr, monLabel(m), 'lbl'); td(tr, new Set(rows.map((r) => r.key)).size, 'num');
    td(tr, s('work'), 'num'); td(tr, Math.round(s('shifts') * 100) / 100, 'num'); td(tr, s('hours'), 'num'); td(tr, s('off'), 'num'); td(tr, s('advance'), 'num');
    tr.onclick = () => { tabelMonth = m; window.kxRerender(); document.getElementById('tabel-card').scrollIntoView({behavior: 'smooth', block: 'start'}); };
    tb.append(tr);
  });
});
const tabelXlsx = () => {
  const m = tabSel();
  if (!m || !window.kxXlsx) return;
  const rows = sortTab(tabRows(m)), lk = tabLink();
  const n = Math.max(...rows.map((r) => r.ndays));
  const s1 = [['Сотрудник', 'Должность', 'Отработано дней', 'Отработано смен', 'Дней по графику', 'Смен по графику', 'Часов', 'Выходных', 'Стажировка', 'Смен в кассе', 'Аванс (табель)', 'Аванс из кассы', 'Примечание']]
    .concat(rows.map((r) => { const l = lk.get(r.id) || {cash_shifts: 0, cash_adv: 0}; return [r.name, r.position, r.done, r.done_shifts, r.work, r.shifts, r.hours, r.off, r.train, l.cash_shifts, r.advance == null ? '' : r.advance, l.cash_adv, [r.note, ...r.marks].filter(Boolean).join('; ')]; }));
  const days = []; for (let i = 1; i <= n; i++) days.push(i);
  const s2 = [['Сотрудник', 'Должность', ...days, 'Смен']].concat(rows.map((r) => [r.name, r.position, ...days.map((i) => {
    const raw = String(r.days[String(i)] || '').trim(), c = window.kxCell(raw); return c.kind === 'work' && /^\d+(\.\d+)?$/.test(raw.replace(',', '.')) ? +raw.replace(',', '.') : raw; }), r.shifts]));
  window.kxDownload(window.kxXlsx([
    {name: 'Итоги ' + m, rows: s1, widths: [26, 12, 10, 10, 10, 10, 8, 9, 10, 10, 12, 12, 40]},
    {name: 'Календарь ' + m, rows: s2, widths: [26, 12, ...days.map(() => 4.5), 7]},
    {name: 'Штатное расписание', rows: [['№', ...STF.map((x) => x[1]), 'Итого за месяц']].concat(baseRows('staff').sort((a, b) => a.sort - b.sort).map((r, i) => [i + 1, ...STF.map(([f, , t]) => r[f] == null ? '' : t === 'number' ? +r[f] : t === 'date' ? r[f].slice(8, 10) + '.' + r[f].slice(5, 7) + '.' + r[f].slice(0, 4) : r[f]), staffMonth(r).v == null ? '' : Math.round(staffMonth(r).v)])),
      widths: [5, 16, 28, 8, 14, 12, 12, 10, 12, 16, 30, 14]}
  ]), 'Табель K Hotel ' + monLabel(m) + '.xlsx');
};
const txb = document.getElementById('tabel-xlsx');
if (txb) txb.addEventListener('click', tabelXlsx);

// Правки с сайта: всплывающее меню и запись в базу
const kxRoot = document.getElementById('app') || document.querySelector('.kx');
const pop = document.createElement('div'); pop.className = 'kx-pop'; pop.hidden = true; pop.setAttribute('role', 'dialog');
if (kxRoot) kxRoot.append(pop);
let popAnchor = null;
const closePop = () => { pop.hidden = true; pop.replaceChildren(); if (popAnchor) popAnchor.classList.remove('editing'); popAnchor = null; };
const openPop = (anchor, title, build) => {
  closePop(); popAnchor = anchor; anchor.classList.add('editing');
  const h = document.createElement('div'); h.className = 'ph'; h.textContent = title; pop.append(h);
  build(pop);
  pop.hidden = false;
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, hh = pop.offsetHeight;
  let x = r.left, y = r.bottom + 6;
  if (x + w > window.innerWidth - 8) x = window.innerWidth - w - 8;
  if (y + hh > window.innerHeight - 8) y = Math.max(8, r.top - hh - 6);
  pop.style.left = Math.max(8, x) + 'px'; pop.style.top = y + 'px';
  const f = pop.querySelector('input,button'); if (f) f.focus();
};
document.addEventListener('mousedown', (e) => { if (!pop.hidden && !pop.contains(e.target) && e.target !== popAnchor && !(popAnchor && popAnchor.contains(e.target))) closePop(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) closePop(); });
window.addEventListener('scroll', () => { if (!pop.hidden) closePop(); }, true);
const popBtn = (label, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pb' + (cls ? ' ' + cls : ''); b.textContent = label; b.onclick = fn; return b; };
const popInput = (pp, opts, onSave) => {
  const f = document.createElement('form'); f.className = 'pf';
  const inp = document.createElement(opts.area ? 'textarea' : 'input');
  if (!opts.area) inp.type = opts.type || 'text';
  if (opts.step) inp.step = opts.step;
  inp.value = opts.value == null ? '' : opts.value; inp.placeholder = opts.placeholder || '';
  if (opts.list) inp.setAttribute('list', opts.list);
  const ok = document.createElement('button'); ok.type = 'submit'; ok.className = 'pb primary'; ok.textContent = opts.ok || 'Сохранить';
  f.append(inp, ok);
  f.onsubmit = (e) => { e.preventDefault(); onSave(inp.value); };
  pp.append(f);
  return inp;
};
const busy = (el, on) => { el.classList.toggle('saving', on); };
const fail = (e) => { console.error(e); alert('Не удалось сохранить: ' + (e && e.message ? e.message : 'нет связи') + '. Попробуйте ещё раз.'); };
const baseRows = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data.slice() : []; };
const putRow = (id, row) => { const rows = baseRows(id).filter((x) => x.id !== row.id).concat(row); dash.setBase(id, rows); dash.refresh(); };
const dropRow = (id, rowId) => { dash.setBase(id, baseRows(id).filter((x) => x.id !== rowId)); dash.refresh(); };
const tabRaw = (id) => baseRows('tabel').find((x) => x.id === id);

// Прошедшие заполненные смены меняют только владелец, бухгалтер и роли с правом tabel_past (то же проверяет база)
const pastLocked = (iso, raw, today) => !(window.kxCan && window.kxCan.past) && iso < today && String(raw == null ? '' : raw).trim() !== '';
const lockMsg = (cell) => openPop(cell, 'Смена защищена', (pp) => {
  const l = document.createElement('div'); l.className = 'pl';
  l.textContent = 'Эта смена уже прошла и заполнена. Изменить её может владелец, бухгалтер или сотрудник, которому владелец дал право «менять прошедшие смены».';
  pp.append(l);
});
// Смены сотрудников, которые ведутся в «ИИ-консьерже», здесь только читаются (решение владельца 28.12.2026)
const conMsg = (cell, r) => openPop(cell, r.name + ' — ' + monLabel(r.month), (pp) => {
  const l = document.createElement('div'); l.className = 'pl';
  l.textContent = 'Смены этого сотрудника ставят в ИИ-консьерже, раздел «Табель». Здесь они только показаны и обновляются сами раз в час.';
  pp.append(l);
  if (r.note) { const n = document.createElement('div'); n.className = 'pl'; n.textContent = 'За месяц: ' + r.note + '.'; pp.append(n); }
  // аванс консьерж не ведёт: его вписывают здесь, загрузчик это поле не трогает
  if (window.kxDb && window.kxCan && window.kxCan.tabel) {
    const l2 = document.createElement('div'); l2.className = 'pl'; l2.textContent = 'Аванс по табелю, сом'; pp.append(l2);
    const raw = tabRaw(r.id) || {};
    const av = popInput(pp, {value: raw.advance == null ? '' : String(raw.advance), placeholder: 'например, 5000', ok: 'Сохранить'}, async () => {
      const v = av.value.trim().replace(/\s/g, '').replace(',', '.');
      if (v !== '' && !(+v >= 0)) { alert('Аванс — число, например 5000.'); return; }
      closePop(); busy(cell, true);
      try { putRow('tabel', await window.kxDb.update('timesheet', r.id, {advance: v === '' ? null : +v})); } catch (e) { busy(cell, false); fail(e); }
    });
    av.inputMode = 'decimal';
  }
});
const hasPastFilled = (r) => !(window.kxCan && window.kxCan.past) && Object.entries(r.days || {}).some(([d, v]) => pastLocked(r.month + '-' + String(d).padStart(2, '0'), v, window.kxToday()));
const dayMenu = (cell, r, day, raw) => {
  if (!window.kxDb) return;
  if (window.kxFromConcierge(r)) { conMsg(cell, r); return; }
  const save = async (v) => {
    closePop(); busy(cell, true);
    try { putRow('tabel', await window.kxDb.setDay(r.id, day, String(v).trim())); } catch (e) { busy(cell, false); fail(e); }
  };
  openPop(cell, r.name + ', ' + day + ' ' + MONG[+r.month.slice(5) - 1] + ' ' + r.month.slice(0, 4), (pp) => {
    const g = document.createElement('div'); g.className = 'pg';
    [['12', '12 ч'], ['9', '9 ч'], ['24', 'Сутки'], ['off', 'Выходной'], ['стж', 'Стажировка'], ['уволен(а)', 'Уволен(а)'], ['', 'Очистить']].forEach(([v, t]) =>
      g.append(popBtn(t, v === String(raw || '').trim() ? 'on' : (v === 'off' ? 'off' : v === 'стж' ? 'tr' : v === 'уволен(а)' ? 'fr' : v === '' ? 'clr' : ''), () => save(v))));
    pp.append(g);
    const l = document.createElement('div'); l.className = 'pl'; l.textContent = 'Другое: часы (например 8 или 5+12) или пометка'; pp.append(l);
    popInput(pp, {value: String(raw || '').trim(), placeholder: 'например, 8 или больничный', ok: 'OK'}, save);
  });
};
const personMenu = (cell, r) => {
  if (window.kxFromConcierge(r)) { conMsg(cell, r); return; }
  if (!window.kxDb || !(window.kxCan && window.kxCan.tabel)) return;
  const raw = tabRaw(r.id) || {};
  openPop(cell, r.name + ' — ' + monLabel(r.month), (pp) => {
    const l1 = document.createElement('div'); l1.className = 'pl'; l1.textContent = 'Ф.И.О.'; pp.append(l1);
    const nm = popInput(pp, {value: r.name, list: 'kx-staff-names', ok: 'Сохранить'}, async () => {
      closePop(); busy(cell, true);
      try { putRow('tabel', await window.kxDb.update('timesheet', r.id, {name: nm.value.trim() || r.name, position: ps.value.trim() || null, norm_hours: +nr.value || 12, advance: av.value === '' ? null : +av.value, note: nt.value.trim() || null})); }
      catch (e) { busy(cell, false); fail(e); }
    });
    const f = nm.form; const ok = f.querySelector('button'); ok.remove();
    const field = (label, el) => { const w = document.createElement('label'); w.className = 'pl2'; const s1 = document.createElement('span'); s1.textContent = label; w.append(s1, el); f.append(w); return el; };
    const inp = (v, type) => { const i = document.createElement('input'); i.type = type || 'text'; i.value = v == null ? '' : v; return i; };
    const ps = field('Должность', inp(r.position));
    const nr = field('Норма выхода, ч', inp(r.norm, 'number'));
    const av = field('Аванс, сом', inp(raw.advance, 'number'));
    const nt = field('Примечание', inp(raw.note));
    f.append(ok);
    if (!hasPastFilled(raw.days ? raw : r)) pp.append(popBtn('Убрать из этого месяца', 'danger', async () => {
      if (!confirm('Убрать «' + r.name + '» из табеля за ' + monLabel(r.month) + '? Все отметки этого месяца пропадут.')) return;
      closePop(); busy(cell, true);
      try { await window.kxDb.remove('timesheet', r.id); dropRow('tabel', r.id); } catch (e) { busy(cell, false); fail(e); }
    }));
  });
};
const daysIn = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
const nextRowNo = (m) => Math.max(0, ...baseRows('tabel').filter((x) => x.month === m).map((x) => +x.row_no || 0)) + 1;
const addPersonBtn = document.getElementById('tabel-add-person');
if (addPersonBtn) addPersonBtn.onclick = () => {
  const m = tabSel(); if (!m || !window.kxDb) return;
  openPop(addPersonBtn, 'Добавить сотрудника в ' + monLabel(m), (pp) => {
    const st = baseRows('staff');
    if (st.length) {
      const l = document.createElement('div'); l.className = 'pl'; l.textContent = 'Из штатного расписания:'; pp.append(l);
      const g = document.createElement('div'); g.className = 'pg list';
      const have = new Set(baseRows('tabel').filter((x) => x.month === m).map((x) => x.name + '|' + (x.position || '')));
      st.filter((x) => x.full_name && !have.has(x.full_name + '|' + (x.position || ''))).forEach((x) => g.append(popBtn(x.full_name + (x.position ? ' · ' + x.position : ''), '', () => add(x.full_name, x.position, x.norm_hours))));
      if (!g.children.length) { const e = document.createElement('div'); e.className = 'pl'; e.textContent = 'Все из штатного уже в табеле.'; g.append(e); }
      pp.append(g);
    }
    const l2 = document.createElement('div'); l2.className = 'pl'; l2.textContent = 'Или впишите Ф.И.О.:'; pp.append(l2);
    popInput(pp, {placeholder: 'Фамилия Имя', ok: 'Добавить'}, (v) => { if (v.trim()) add(v.trim(), '', 12); });
  });
  const add = async (name, position, norm) => {
    closePop();
    const n = nextRowNo(m);
    try { (await window.kxDb.insert('timesheet', [{id: m + '|' + n, month: m, sheet: 'сайт', row_no: n, name, position: position || null, norm_hours: +norm || 12, days: {}, ndays: daysIn(m)}])).forEach((row) => putRow('tabel', row)); }
    catch (e) { fail(e); }
  };
};
const addAllBtn = document.getElementById('tabel-add-all');
if (addAllBtn) addAllBtn.onclick = async () => {
  const m = tabSel(); if (!m || !window.kxDb) return;
  const have = baseRows('tabel').filter((x) => x.month === m);
  const miss = baseRows('staff').filter((s) => s.full_name && !have.some((t) => window.kxSameName(t.name, s.full_name)));
  if (!miss.length) { alert('Все сотрудники из штатного расписания уже есть в табеле за ' + monLabel(m) + '.'); return; }
  if (!confirm('Добавить в табель за ' + monLabel(m) + ' сотрудников из штатного расписания: ' + miss.length + ' чел.?')) return;
  addAllBtn.disabled = true;
  try {
    let n = Math.max(0, ...have.map((x) => +x.row_no || 0));
    const rows = miss.map((s) => { n++; return {id: m + '|' + n, month: m, sheet: 'штатное', row_no: n, name: s.full_name, position: s.position || null, norm_hours: +s.norm_hours || 12, days: {}, ndays: daysIn(m)}; });
    dash.setBase('tabel', baseRows('tabel').concat(await window.kxDb.insert('timesheet', rows))); dash.refresh();
  } catch (e) { fail(e); }
  addAllBtn.disabled = false;
};
const addMonthBtn = document.getElementById('tabel-add-month');
if (addMonthBtn) addMonthBtn.onclick = async () => {
  if (!window.kxDb) return;
  const ms = tabMonths(); const last = ms[ms.length - 1]; if (!last) return;
  const d = new Date(Date.UTC(+last.slice(0, 4), +last.slice(5), 1)); const nm = d.toISOString().slice(0, 7);
  // Уволенные (последний день месяца — «уволен(а)») в новый месяц не переносятся
  const firedAtEnd = (x) => { const d = x.days || {}; const lastDay = Math.max(0, ...Object.keys(d).filter((k) => String(d[k]).trim()).map(Number)); return lastDay > 0 && /^увол/i.test(String(d[String(lastDay)]).trim()); };
  const from = baseRows('tabel').filter((x) => x.month === last && !firedAtEnd(x) && !window.kxFromConcierge(x)).sort((a, b) => a.row_no - b.row_no);
  if (!confirm('Создать табель за ' + monLabel(nm) + '? В него перейдут ' + from.length + ' сотрудников из ' + monLabel(last) + ', дни будут пустые.')) return;
  addMonthBtn.disabled = true;
  try {
    const rows = from.map((x, i) => ({id: nm + '|' + (i + 1), month: nm, sheet: 'сайт', row_no: i + 1, name: x.name, position: x.position, norm_hours: x.norm_hours, days: {}, ndays: daysIn(nm)}));
    const saved = await window.kxDb.insert('timesheet', rows);
    dash.setBase('tabel', baseRows('tabel').concat(saved)); tabelMonth = nm; dash.refresh();
  } catch (e) { fail(e); }
  addMonthBtn.disabled = false;
};
live('tabel-edited', (el) => {
  const mine = baseRows('tabel').filter((x) => x.month === tabSel());
  const rows = mine.filter((x) => x.updated_at && !window.kxFromConcierge(x)).sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
  const con = mine.filter(window.kxFromConcierge), at = con.map((x) => x.loaded_at).filter(Boolean).sort().pop();
  el.textContent = [con.length ? 'Из ИИ-консьержа: ' + con.length + ' чел.' + (at ? ', последнее изменение ' + stamp2(at) : '') + '. Их смены ставят там.' : '',
    rows.length ? 'Последняя правка здесь: ' + whoLogin(rows[0].updated_by) + ', ' + stamp2(rows[0].updated_at) + '.' : ''].filter(Boolean).join(' ');
});

// Штатное расписание
const STF = [['position', 'Должность', 'text'], ['full_name', 'Ф.И.О.', 'text'], ['rate_count', 'Ставок', 'number'], ['shift_rate', 'Ставка за смену, сом', 'number'],
  ['salary', 'Оклад, сом', 'number'], ['salary_usd', 'Оклад, $', 'number'], ['bonus_pct', '% с оборота', 'number'], ['schedule', 'График (например 2/2)', 'text'], ['norm_hours', 'Норма выхода, ч', 'number'], ['hired', 'Дата приёма', 'date'],
  ['phone', 'Телефон', 'tel'], ['note', 'Примечание', 'text']];
const staffNames = document.createElement('datalist'); staffNames.id = 'kx-staff-names'; if (kxRoot) kxRoot.append(staffNames);
live('staff-rows', (tb) => {
  tb.replaceChildren();
  const d = dash.data('staff');
  if (d.status !== 'ok') { const tr = document.createElement('tr'); td(tr, d.status === 'error' ? 'Не удалось загрузить штатное расписание.' : '—').colSpan = 12; tb.append(tr); return; }
  const rows = d.data.slice().sort((a, b) => (a.sort - b.sort) || String(a.full_name).localeCompare(b.full_name));
  staffNames.replaceChildren(...rows.filter((x) => x.full_name).map((x) => { const o = document.createElement('option'); o.value = x.full_name; return o; }));
  const tot = {rate_count: 0, shift_rate: 0, salary: 0, total: 0};
  rows.forEach((r, i) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.id;
    const monthTotal = staffMonth(r);
    [STF[1], STF[0], ...STF.slice(2)].forEach(([f, label, type]) => {
      const v = r[f];
      const c = document.createElement('td'); c.className = 'ed' + (type === 'number' ? ' num' : '');
      c.textContent = v == null || v === '' ? '' : type === 'number' ? (f === 'rate_count' || f === 'norm_hours' ? String(+v) : f === 'bonus_pct' ? String(+v).replace('.', ',') + '%' : f === 'salary_usd' ? fmt(v) + ' $' : fmt(v)) : type === 'date' ? v.slice(8, 10) + '.' + v.slice(5, 7) + '.' + v.slice(0, 4) : v;
      if (!c.textContent) { c.classList.add('empty'); c.textContent = '—'; }
      c.tabIndex = 0;
      c.title = r.updated_by ? 'Изменил(а): ' + whoLogin(r.updated_by) + ', ' + stamp2(r.updated_at) : '';
      const edit = () => openPop(c, label, (pp) => popInput(pp, {type, step: type === 'number' ? 'any' : null, value: v}, async (nv) => {
        closePop(); busy(c, true);
        const val = nv === '' ? (f === 'position' || f === 'full_name' ? '' : null) : type === 'number' ? +String(nv).replace(',', '.') : nv.trim();
        try { putRow('staff', await window.kxDb.update('staff', r.id, {[f]: val})); } catch (e) { busy(c, false); fail(e); }
      }));
      c.onclick = edit; c.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); edit(); } };
      tr.append(c);
      if (tot[f] != null && v != null) tot[f] += +v;
      if (f === 'bonus_pct') {
        const t = td(tr, monthTotal.v, 'num'); t.classList.add('strong'); t.title = monthTotal.how;
        tot.total += monthTotal.v || 0;
      }
    });
    const del = document.createElement('td'); del.className = 'noprint';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'link danger'; b.textContent = '✕'; b.title = 'Удалить строку';
    b.onclick = async () => {
      if (!confirm('Удалить из штатного расписания строку «' + (r.full_name || r.position || 'без имени') + '»?')) return;
      try { await window.kxDb.remove('staff', r.id); dropRow('staff', r.id); } catch (e) { fail(e); }
    };
    del.append(b); tr.append(del); tb.append(tr);
  });
  const tr = document.createElement('tr'); tr.className = 'total';
  td(tr, 'Итого: ' + rows.length + ' чел.', 'lbl'); td(tr, '');
  td(tr, Math.round(tot.rate_count * 100) / 100, 'num'); td(tr, ''); td(tr, tot.salary, 'num'); td(tr, ''); td(tr, '');
  const tt = td(tr, tot.total, 'num'); tt.title = 'Сумма колонки «Итого за месяц»';
  for (let k = 0; k < 5; k++) td(tr, '');
  tb.append(tr);
});
// «Итого за месяц» в штатном: оклад × ставок, иначе ставка за смену × смены по графику в выбранном месяце табеля
// Курс доллара и оборот месяца: курс — из листов кассы, оборот — из ведомости ЗП (строка «3,5%…»), иначе поступления по кассе
const usdRate = (m) => { const d = dash.data('shifts'); const rows = d.status === 'ok' ? d.data.filter((x) => x.date.slice(0, 7) <= m && +x.usd_rate > 0) : []; return rows.length ? +rows[rows.length - 1].usd_rate : 87.5; };
const turnoverOf = (m) => {
  const p = baseRows('payroll').find((x) => x.month === m && x.turnover);
  if (p) return {v: +p.turnover, src: 'оборот из ведомости'};
  const d = dash.data('daily'); const v = d.status === 'ok' ? d.data.filter((x) => x.month === m).reduce((a, x) => a + x.income, 0) : 0;
  return {v, src: 'оценка по кассе (поступления через ресепшен)'};
};
window.kxTurnoverOf = turnoverOf;
function staffMonth(r) {
  const m = tabSel() || window.kxToday().slice(0, 7);
  if ((r.salary_usd != null && r.salary_usd !== '') || (r.bonus_pct != null && r.bonus_pct !== '')) {
    const rate = usdRate(m), t = turnoverOf(m), parts = [], how = [];
    if (r.salary != null && r.salary !== '') { parts.push(+r.salary); how.push('оклад ' + fmt(r.salary)); }
    if (r.salary_usd != null && r.salary_usd !== '') { parts.push(+r.salary_usd * rate); how.push(fmt(r.salary_usd) + ' $ × ' + rate + ' = ' + fmt(+r.salary_usd * rate)); }
    if (r.bonus_pct != null && r.bonus_pct !== '') { parts.push(t.v * +r.bonus_pct / 100); how.push(r.bonus_pct + '% × ' + fmt(t.v) + ' = ' + fmt(t.v * +r.bonus_pct / 100) + ' (' + t.src + ')'); }
    return {v: parts.reduce((a, x) => a + x, 0), how: monLabel(m) + ': ' + how.join(' + ')};
  }
  if (r.salary != null && r.salary !== '') { const k = r.rate_count == null ? 1 : +r.rate_count; return {v: +r.salary * k, how: 'Оклад ' + fmt(r.salary) + ' × ставок ' + k}; }
  if (r.shift_rate != null && r.shift_rate !== '') {
    const m = tabSel();
    const same = tabRows(m).filter((x) => window.kxSameName(x.name, r.full_name));
    const t = same.find((x) => window.kxPosKey(x.position) === window.kxPosKey(r.position)) || same[0];
    if (!t) return {v: null, how: 'Нет в табеле за ' + (m ? monLabel(m) : 'месяц') + ': не из чего посчитать смены'};
    return {v: +r.shift_rate * t.shifts, how: 'Ставка ' + fmt(r.shift_rate) + ' × ' + t.shifts + ' смен по графику (' + monLabel(m) + ')'};
  }
  return {v: null, how: 'Впишите оклад или ставку за смену'};
}
const staffAdd = document.getElementById('staff-add');
if (staffAdd) staffAdd.onclick = async () => {
  if (!window.kxDb) return;
  const sort = Math.max(0, ...baseRows('staff').map((x) => +x.sort || 0)) + 1;
  try { (await window.kxDb.insert('staff', [{sort, position: '', full_name: '', rate_count: 1, norm_hours: 12}])).forEach((row) => putRow('staff', row)); } catch (e) { fail(e); }
};

// Вкладка «Изменения» (только владелец)
const AUD_TBL = {timesheet: 'Табель', staff: 'Штатное расписание', anom_status: 'Нестыковки', allowed_emails: 'Доступ', access_roles: 'Роли доступа', site: 'Сайт'};
const AUD_ACT = {INSERT: 'Добавил(а)', UPDATE: 'Изменил(а)', DELETE: 'Удалил(а)', 'Вход': 'Вошёл(ла) на сайт', 'Выход': 'Вышел(ла) с сайта'};
const AUD_F = {name: 'ФИО', full_name: 'ФИО', position: 'Должность', norm_hours: 'Норма, ч', advance: 'Аванс', note: 'Примечание', month: 'Месяц', days: 'Дни',
  rate_count: 'Ставок', shift_rate: 'Ставка за смену', salary: 'Оклад', schedule: 'График', hired: 'Дата приёма', phone: 'Телефон', status: 'Статус', key: 'Нестыковка',
  email: 'Логин', role: 'Роль', perms: 'Разделы'};
const ROLE_RU = {owner: 'владелец', manager: 'бухгалтер', accountant: 'бухгалтер', reception: 'ресепшен', housekeeping: 'старший менеджер housekeeping', custom: 'своя настройка'};
let audRows = [], audPeople = new Map(), audLoaded = false, audEnd = false;
const audWho = (e) => { const p = audPeople.get(String(e || '').toLowerCase()); return p && p.note ? p.note : whoLogin(e) || '—'; };
const audKeyText = () => {
  const m = new Map();
  ['anom', 'tabanom', 'payanom', 'buhanom'].forEach((id) => { const d = dash.data(id); if (d.status === 'ok') d.data.forEach((x) => m.set(x.k, x.type + ': ' + x.text)); });
  return m;
};
const audWhat = (r, km) => {
  if (r.tbl === 'anom_status') return km.get(r.label) || r.label || '';
  if (r.tbl === 'timesheet' && r.label) { const [n, mo] = r.label.split(' · '); return n + (mo ? ', ' + monLabel(mo) : ''); }
  if (r.tbl === 'site' && r.label) return whoLogin(r.label.split(' · ')[0]) + (r.label.includes(' · ') ? ' · ' + r.label.split(' · ').slice(1).join(' · ') : '');
  return r.label || '';
};
const audChanges = (r) => {
  const c = r.changes || {};
  return Object.keys(c).sort().map((k) => {
    const [a, b] = c[k];
    const lab = /^день /.test(k) ? (+k.slice(5)) + ' число' : AUD_F[k] || k;
    const fmtv = (v) => v == null || v === '' ? 'пусто' : k === 'role' ? (ROLE_RU[v] || v) : v === 'off' ? 'выходной' : String(v);
    if (r.action === 'INSERT') return lab + ': ' + fmtv(b);
    if (r.action === 'DELETE') return lab + ': ' + fmtv(a);
    return lab + ': ' + fmtv(a) + ' → ' + fmtv(b);
  }).join('; ');
};
const audWhen = (iso) => { const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const audFiltered = () => {
  const w = (document.getElementById('audit-who') || {}).value || '', sct = (document.getElementById('audit-sec') || {}).value || '';
  const q = norm((document.getElementById('audit-q') || {}).value || ''), km = audKeyText();
  return audRows.filter((r) => (!w || r.actor === w) && (!sct || r.tbl === sct)).map((r) => ({r, who: audWho(r.actor), what: audWhat(r, km), ch: audChanges(r)}))
    .filter((x) => !q || norm(x.who + ' ' + x.what + ' ' + x.ch + ' ' + (AUD_TBL[x.r.tbl] || '')).includes(q));
};
const audPeopleRender = () => {
  const box = document.getElementById('audit-people'); if (!box) return;
  box.replaceChildren();
  const m = new Map();
  audRows.forEach((r) => {
    const x = m.get(r.actor) || {actor: r.actor, login: 0, add: 0, upd: 0, del: 0, last: null, lastAct: null};
    if (r.action === 'Вход') { x.login++; if (!x.last) x.last = r.at; }
    else if (r.action === 'INSERT' || /^Создал/.test(r.action)) x.add++;
    else if (r.action === 'UPDATE' || /^Сменил/.test(r.action)) x.upd++;
    else if (r.action === 'DELETE') x.del++;
    if (!x.lastAct && r.action !== 'Вход' && r.action !== 'Выход') x.lastAct = r.at;
    m.set(r.actor, x);
  });
  [...m.values()].filter((x) => x.actor !== 'система').forEach((x) => {
    const c = document.createElement('button'); c.type = 'button'; c.className = 'aud-p';
    c.onclick = () => { const sel = document.getElementById('audit-who'); if (sel) { sel.value = sel.value === x.actor ? '' : x.actor; audRender(); } };
    const top = document.createElement('div'); top.append(person(audWho(x.actor)));
    const p = audPeople.get(x.actor); const role = document.createElement('small'); role.textContent = p ? (ROLE_RU[p.role] || p.role || '') : ''; top.append(role);
    const stats = document.createElement('div'); stats.className = 'aud-s';
    [['входов', x.login], ['добавил(а)', x.add], ['изменил(а)', x.upd], ['удалил(а)', x.del]].forEach(([l, v]) => { const s1 = document.createElement('span'); const b1 = document.createElement('b'); b1.textContent = v; s1.append(b1, document.createTextNode(' ' + l)); stats.append(s1); });
    const last = document.createElement('small'); last.textContent = 'Последний вход: ' + (x.last ? audWhen(x.last) : '—') + (x.lastAct ? ' · последнее действие: ' + audWhen(x.lastAct) : '');
    c.append(top, stats, last);
    const sel = document.getElementById('audit-who'); if (sel && sel.value === x.actor) c.classList.add('on');
    box.append(c);
  });
};
const audRender = () => {
  audPeopleRender();
  const tb = document.getElementById('audit-rows'); if (!tb) return;
  tb.replaceChildren();
  const list = audFiltered();
  if (!list.length) { const tr = document.createElement('tr'); td(tr, audLoaded ? 'Изменений не найдено.' : 'Загружаем…', 'ok').colSpan = 6; tb.append(tr); }
  list.forEach((x) => {
    const tr = document.createElement('tr');
    td(tr, audWhen(x.r.at), 'lbl'); tdNode(tr, person(x.who)); td(tr, AUD_TBL[x.r.tbl] || x.r.tbl);
    const a = td(tr, AUD_ACT[x.r.action] || x.r.action); a.className = x.r.action === 'DELETE' ? 'down' : x.r.action === 'INSERT' ? 'ok' : '';
    td(tr, x.what); td(tr, x.ch).classList.add('atext');
    tb.append(tr);
  });
  const sel = document.getElementById('audit-who');
  if (sel && sel.options.length <= 1) {
    [...new Set(audRows.map((r) => r.actor))].forEach((e) => { const o = document.createElement('option'); o.value = e; o.textContent = audWho(e); sel.append(o); });
  }
  const more = document.getElementById('audit-more'); if (more) more.hidden = audEnd;
  const info = document.getElementById('audit-info'); if (info) info.textContent = audRows.length ? 'Загружено записей: ' + audRows.length + (audEnd ? ' (все).' : '.') : '';
};
const audLoad = async (more) => {
  if (!window.kxAudit) return;
  try {
    if (!audPeople.size) (await window.kxAudit.people()).forEach((p) => audPeople.set(p.email, p));
    const before = more && audRows.length ? audRows[audRows.length - 1].id : null;
    const page = await window.kxAudit.page(before, 300);
    audRows = more ? audRows.concat(page) : page; audEnd = page.length < 300; audLoaded = true;
  } catch (e) { console.error(e); audLoaded = true; }
  audRender();
};
window.kxAuditOpen = () => { if (window.kxRole === 'owner') audLoad(false); };
['audit-who', 'audit-sec'].forEach((id) => { const el = document.getElementById(id); if (el) el.addEventListener('change', audRender); });
const aq = document.getElementById('audit-q'); if (aq) aq.addEventListener('input', audRender);
const ar = document.getElementById('audit-reload'); if (ar) ar.onclick = () => audLoad(false);
const am = document.getElementById('audit-more'); if (am) am.onclick = () => audLoad(true);
const ax = document.getElementById('audit-xlsx');
if (ax) ax.onclick = () => {
  const list = audFiltered(); if (!list.length || !window.kxXlsx) return;
  window.kxDownload(window.kxXlsx([{name: 'Изменения', rows: [['Когда', 'Кто', 'Логин', 'Раздел', 'Действие', 'Что', 'Изменения']]
    .concat(list.map((x) => [audWhen(x.r.at), x.who, whoLogin(x.r.actor), AUD_TBL[x.r.tbl] || x.r.tbl, AUD_ACT[x.r.action] || x.r.action, x.what, x.ch])),
    widths: [17, 22, 18, 18, 18, 34, 80]}]), 'Изменения K Hotel.xlsx');
};

// Телефон: длинные пояснения свёрнуты до двух строк, нажатие — раскрыть
document.addEventListener('click', (e) => {
  const sub = e.target.closest && e.target.closest('.kx .card-h .sub');
  if (sub && window.matchMedia('(max-width: 640px)').matches) sub.classList.toggle('open');
});
// Телефон: таблицы с классом cards-m показываются карточками, подписи берутся из заголовков
const labelCards = (tbl) => {
  const heads = [...tbl.querySelectorAll('thead th')].map((th) => th.textContent.trim());
  tbl.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((c, i) => { if (!c.dataset.l && heads[i]) c.dataset.l = heads[i]; }));
};
document.querySelectorAll('.kx table.cards-m').forEach((tbl) => {
  const tb = tbl.querySelector('tbody'); if (!tb) return;
  new MutationObserver(() => labelCards(tbl)).observe(tb, {childList: true});
  labelCards(tbl);
});

// «Персонал» → «Ведомости ЗП»
let prMonth = null;
const prMonths = () => [...new Set(baseRows('payroll').map((r) => r.month))].sort();
const prSel = () => { const ms = prMonths(); return prMonth && ms.includes(prMonth) ? prMonth : ms[ms.length - 1] || null; };
const prPick = document.getElementById('pr-pick');
if (prPick) prPick.addEventListener('change', () => { prMonth = prPick.value; window.kxRerender(); });
const prData = () => {
  const m = prSel(); if (!m) return [];
  const tab = dash.data('tabsum').status === 'ok' ? dash.data('tabsum').data.filter((x) => x.month === m) : [];
  const lk = tabLink();
  return baseRows('payroll').filter((r) => r.month === m).sort((a, b) => a.row_no - b.row_no).map((r) => {
    const t = tab.filter((x) => window.kxSameName(x.name, r.name));
    const tt = t.find((x) => window.kxPosKey(x.position) === window.kxPosKey(r.position)) || t[0];
    const l = tt ? lk.get(tt.id) : null;
    return {r, tabShifts: tt ? tt.shifts : null, cashAdv: l ? l.cash_adv : null};
  });
};
live('pr-title', (el) => {
  const ms = prMonths(), m = prSel();
  if (prPick) prPick.replaceChildren(...ms.slice().reverse().map((x) => { const o = document.createElement('option'); o.value = x; o.textContent = monLabel(x); o.selected = x === m; return o; }));
  el.textContent = m ? 'за ' + monLabel(m) : '';
});
live('pr-kpis', (el) => {
  el.replaceChildren();
  const d = dash.data('payroll');
  if (d.status !== 'ok') { el.textContent = d.status === 'error' ? 'Не удалось загрузить ведомости.' : '—'; return; }
  const rows = prData();
  if (!rows.length) { const p = document.createElement('p'); p.className = 'empty-msg'; p.textContent = 'Ведомостей пока нет.'; el.append(p); el.classList.add('empty'); return; }
  el.classList.remove('empty');
  const s = (f) => rows.filter((x) => x.r.position !== 'бонус с оборота').reduce((a, x) => a + (+x.r[f] || 0), 0);
  const people = rows.filter((x) => x.r.name !== 'вакансия' && x.r.position !== 'бонус с оборота').length;
  const bad = (dash.data('payanom').status === 'ok' ? dash.data('payanom').data : []).filter((x) => x.date.slice(0, 7) === prSel()).length;
  const I = {
    ppl: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    adv: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    pay: '<path d="M12 2v20"/><path d="M17 6.5C16.2 5 14.4 4 12 4 9.2 4 7.5 5.4 7.5 7.5c0 4.5 9.5 2.5 9.5 7.5 0 2.1-2 3.5-5 3.5-2.6 0-4.5-1-5.5-2.8"/>',
    warn: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    sh: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>'
  };
  [['ppl', 'blue', 'Сотрудников', fmt(people), 'в ведомости'], ['sh', 'green', 'Смен', fmt(s('shifts')), 'у тех, кто на сменах'],
   ['money', 'violet', 'Начислено', fmt(s('accrued')), 'сом'], ['adv', 'orange', 'Авансы', fmt(s('advance') + s('extra_advance')), 'с доп. авансами'],
   ['pay', 'sky', 'К выплате', fmt(s('to_pay')), 'сом'], ['warn', bad ? 'orange' : 'green', 'Не сходится', fmt(bad), bad ? 'см. «Нестыковки»' : 'всё сходится']].forEach(([ic, color, lb, v, sub]) => {
    const k = document.createElement('div'); k.className = 'kpi rk';
    const c = document.createElement('span'); c.className = 'ic ' + color;
    c.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + I[ic] + '</svg>';
    const b = document.createElement('div');
    const a1 = document.createElement('div'); a1.className = 'l'; a1.textContent = lb;
    const a2 = document.createElement('div'); a2.className = 'v'; a2.textContent = v;
    const a3 = document.createElement('div'); a3.className = 's'; a3.textContent = sub;
    b.append(a1, a2, a3); k.append(c, b); el.append(k);
  });
});
live('pr-rows', (tb) => {
  tb.replaceChildren();
  const rows = prData();
  if (!rows.length) return;
  const tot = {shifts: 0, accrued: 0, advance: 0, extra_advance: 0, cash: 0, to_pay: 0};
  rows.forEach(({r, tabShifts, cashAdv}) => {
    const tr = document.createElement('tr');
    tdNode(tr, r.name === 'вакансия' ? document.createTextNode('вакансия') : person(r.name)); td(tr, r.position || '');
    td(tr, r.rate_num != null ? fmt(r.rate_num) : (r.rate || ''), 'txtnum');
    td(tr, r.shifts, 'num');
    const ts = td(tr, tabShifts, 'num');
    if (tabShifts != null && r.shifts != null && Math.abs(tabShifts - r.shifts) > 0.5) { ts.classList.add('warnc'); ts.title = 'В ведомости ' + r.shifts + ', по табелю ' + tabShifts; }
    td(tr, r.accrued, 'num'); td(tr, r.advance, 'num'); td(tr, r.extra_advance, 'num');
    const ca = td(tr, cashAdv, 'num'); const adv = (+r.advance || 0) + (+r.extra_advance || 0);
    if (cashAdv != null && cashAdv > adv + 0.5) { ca.classList.add('down'); ca.title = 'Из кассы выдано больше, чем в ведомости'; }
    const tp = td(tr, r.to_pay, 'num'); tp.classList.add('strong');
    if (r.accrued != null && r.to_pay != null && Math.abs(+r.accrued - adv - +r.to_pay) > 1) { tp.classList.add('warnc'); tp.title = 'Начислено − авансы = ' + fmt(+r.accrued - adv); }
    td(tr, r.note || '');
    if (r.position === 'бонус с оборота') { tr.className = 'aside'; tb.append(tr); return; }
    tot.shifts += +r.shifts || 0; tot.accrued += +r.accrued || 0; tot.advance += +r.advance || 0; tot.extra_advance += +r.extra_advance || 0; tot.cash += +cashAdv || 0; tot.to_pay += +r.to_pay || 0;
    tb.append(tr);
  });
  const tr = document.createElement('tr'); tr.className = 'total';
  td(tr, 'Итого', 'lbl'); td(tr, ''); td(tr, '');
  ['shifts'].forEach((k) => td(tr, tot[k], 'num')); td(tr, '');
  ['accrued', 'advance', 'extra_advance', 'cash', 'to_pay'].forEach((k) => td(tr, tot[k], 'num')); td(tr, '');
  tb.append(tr);
});
const prX = document.getElementById('pr-xlsx');
if (prX) prX.onclick = () => {
  const rows = prData(); const m = prSel(); if (!rows.length || !window.kxXlsx) return;
  const data = [['Сотрудник', 'Должность', 'Оклад / за выход', 'Смен', 'Смен по табелю', 'Начислено', 'Аванс', 'Доп. аванс', 'Аванс из кассы', 'К выплате', 'Примечание']]
    .concat(rows.map(({r, tabShifts, cashAdv}) => [r.name, r.position || '', r.rate_num != null ? +r.rate_num : (r.rate || ''), r.shifts == null ? '' : +r.shifts, tabShifts == null ? '' : tabShifts,
      r.accrued == null ? '' : +r.accrued, r.advance == null ? '' : +r.advance, r.extra_advance == null ? '' : +r.extra_advance, cashAdv == null ? '' : cashAdv, r.to_pay == null ? '' : +r.to_pay, r.note || '']));
  window.kxDownload(window.kxXlsx([{name: 'Ведомость ' + m, rows: data, widths: [28, 16, 12, 8, 10, 12, 10, 10, 12, 12, 40]}]), 'Ведомость ЗП K Hotel ' + monLabel(m) + '.xlsx');
};

{
// Почта отеля (только владелец): сводка скрипта mail/digest.gs из ящика khotel.bishkek@gmail.com
const mailAll = () => { const d = dash.data('mail'); return d.status === 'ok' ? d.data : null; };
const mailOf = (k) => (mailAll() || []).filter((r) => r.kind === k).map((r) => r.data || {});
const dShort = (iso) => { if (!iso) return ''; const d = new Date(iso), p = (n) => String(n).padStart(2, '0'); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const ago = (iso) => { const h = Math.floor((Date.now() - new Date(iso)) / 3600e3); return h < 1 ? 'меньше часа' : h < 48 ? h + ' ч' : Math.floor(h / 24) + ' дн'; };
const MST = {'ждёт ответа': 'bad', 'ответили': 'ok', 'ответ на площадке': 'warn'};
let mailFilter = 'ждёт ответа';
live('mail-status', (el) => {
  const d = dash.data('mail');
  if (d.status !== 'ok') { el.textContent = d.status === 'error' ? 'Не удалось загрузить почту.' : 'Загрузка…'; return; }
  const m = mailOf('meta')[0];
  el.textContent = m ? 'Обновлено ' + dShort(m.updated_at) + ', переписок за ' + (m.days || 14) + ' дней: ' + (m.threads || 0) + '. Почта читается только на чтение, отель ничего не отправляет. Видите только вы.'
    : 'Скрипт в почте отеля ещё не подключён: данных пока нет.';
});
live('mail-badge', (el) => { const n = mailOf('wait').filter((w) => w.status === 'ждёт ответа').length + mailOf('sus').length; el.hidden = !n; el.textContent = n > 99 ? '99+' : String(n); el.classList.toggle('bad', mailOf('sus').length > 0); });
live('mail-kpis', (el) => {
  el.replaceChildren();
  if (!mailAll()) { el.textContent = failText(dash.data('mail')); return; }
  const sums = mailOf('sum'), m = mailOf('meta')[0] || {};
  const tot = (p, k) => sums.filter((s) => s.period === p).reduce((a, s) => a + (+s[k] || 0), 0);
  const wait = mailOf('wait'), sus = mailOf('sus');
  const open = wait.filter((w) => w.status === 'ждёт ответа');
  const oldest = open.reduce((a, w) => (!a || w.since < a ? w.since : a), null);
  [['green', 'Новые брони', fmt(tot('24h', 'new')), 'за 24 ч · за 7 дн ' + fmt(tot('7d', 'new'))],
   ['orange', 'Отмены', fmt(tot('24h', 'cancel')), 'за 24 ч · за 7 дн ' + fmt(tot('7d', 'cancel'))],
   ['sky', 'Изменения', fmt(tot('24h', 'modify')), 'за 24 ч · за 7 дн ' + fmt(tot('7d', 'modify'))],
   [open.length ? 'orange' : 'green', 'Ждут ответа', fmt(open.length), oldest ? 'самое старое ждёт ' + ago(oldest) : 'всё отвечено'],
   [sus.length ? 'red' : 'green', 'Подозрительные', fmt(sus.length), sus.length ? 'проверьте до ответа' : 'не найдено'],
   ['violet', 'Рекламные рассылки', fmt(m.promo_24h || 0), 'за 24 ч · за 7 дн ' + fmt(m.promo_7d || 0) + ', не показываются']].forEach(([color, lb, v, sub]) => {
    const k = document.createElement('div'); k.className = 'kpi rk';
    const c = document.createElement('span'); c.className = 'ic ' + color;
    c.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5 12 13l8.5-6.5"/></svg>';
    const b = document.createElement('div');
    const a1 = document.createElement('div'); a1.className = 'l'; a1.textContent = lb;
    const a2 = document.createElement('div'); a2.className = 'v'; a2.textContent = v;
    const a3 = document.createElement('div'); a3.className = 's'; a3.textContent = sub;
    b.append(a1, a2, a3); k.append(c, b); el.append(k);
  });
});
live('mail-sum', (tb) => {
  tb.replaceChildren();
  if (!mailAll()) return;
  const by = new Map();
  mailOf('sum').forEach((s) => { const r = by.get(s.channel) || {}; r[s.period] = s; by.set(s.channel, r); });
  if (!by.size) { const tr = document.createElement('tr'); td(tr, 'За 7 дней писем о бронях не было.', 'ok').colSpan = 7; tb.append(tr); return; }
  [...by.entries()].sort((a, b) => ((b[1]['7d'] || {}).new || 0) - ((a[1]['7d'] || {}).new || 0)).forEach(([ch, r]) => {
    const tr = document.createElement('tr'); td(tr, ch, 'lbl');
    ['24h', '7d'].forEach((p) => ['new', 'cancel', 'modify'].forEach((k) => td(tr, (r[p] || {})[k] || 0, 'num')));
    tb.append(tr);
  });
});
live('mail-filter', (el) => {
  el.replaceChildren();
  const w = mailOf('wait');
  ['ждёт ответа', 'ответ на площадке', 'ответили', 'Все'].forEach((g) => {
    const n = g === 'Все' ? w.length : w.filter((x) => x.status === g).length;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = (g === 'Все' ? g : g[0].toUpperCase() + g.slice(1)) + ' ' + n;
    b.setAttribute('aria-pressed', String(g === mailFilter));
    b.onclick = () => { mailFilter = g; window.kxRerender(); };
    el.append(b);
  });
});
const who = (name, addr) => { const s = document.createElement('div'); const b = document.createElement('b'); b.textContent = name || addr || '—'; s.append(b);
  if (name && addr) { const sm = document.createElement('small'); sm.className = 'mail-addr'; sm.textContent = addr; s.append(sm); } return s; };
live('mail-wait', (tb) => {
  tb.replaceChildren();
  if (!mailAll()) return;
  const order = {'ждёт ответа': 0, 'ответ на площадке': 1, 'ответили': 2};
  const l = mailOf('wait').filter((w) => mailFilter === 'Все' || w.status === mailFilter)
    .sort((a, b) => (order[a.status] - order[b.status]) || (a.status === 'ответили' ? (a.since < b.since ? 1 : -1) : (a.since < b.since ? -1 : 1)));
  if (!l.length) { const tr = document.createElement('tr'); td(tr, mailFilter === 'ждёт ответа' ? 'Все письма отвечены.' : 'Писем с таким статусом нет.', 'ok').colSpan = 5; tb.append(tr); return; }
  l.forEach((w) => {
    const tr = document.createElement('tr'); if (w.suspicious) tr.className = 'mail-red';
    const p = document.createElement('span'); p.className = 'pill ' + (MST[w.status] || 'info'); p.textContent = w.status + (w.status === 'ответили' && w.replied_at ? ' ' + dShort(w.replied_at) : '');
    tdNode(tr, p).dataset.l = 'Статус';
    const c1 = td(tr, dShort(w.since) + (w.status === 'ждёт ответа' ? ' · ждёт ' + ago(w.since) : '')); c1.dataset.l = 'С какого числа';
    tdNode(tr, who(w.from_name, w.from_addr)).dataset.l = 'От кого';
    td(tr, w.category + (w.channel ? ' · ' + w.channel : '') + (w.suspicious ? ' · подозрительное' : '')).dataset.l = 'Что это';
    const g = td(tr, w.gist || ''); g.classList.add('atext'); g.dataset.l = 'Суть';
    tb.append(tr);
  });
});
live('mail-sus', (tb) => {
  tb.replaceChildren();
  if (!mailAll()) return;
  const l = mailOf('sus').sort((a, b) => (a.at < b.at ? 1 : -1));
  if (!l.length) { const tr = document.createElement('tr'); td(tr, 'Подозрительных писем за 7 дней не найдено.', 'ok').colSpan = 4; tb.append(tr); return; }
  l.forEach((s) => {
    const tr = document.createElement('tr'); tr.className = 'mail-red';
    td(tr, dShort(s.at)).dataset.l = 'Когда';
    tdNode(tr, who(s.from_name, s.from_addr)).dataset.l = 'От кого';
    td(tr, (s.reasons || []).join('; ')).dataset.l = 'Почему';
    const g = td(tr, s.gist || ''); g.classList.add('atext'); g.dataset.l = 'Суть';
    tb.append(tr);
  });
});
}
// «Персонал»: подразделы
let tabelSubCur = 'cal';
try { tabelSubCur = localStorage.getItem('kx-tabel-sub') || 'cal'; } catch (e) {}
const applyTabelSub = () => {
  const full = window.kxCan ? window.kxCan.tabel : true;
  if (!full) tabelSubCur = 'cal';
  const nav = document.getElementById('tabel-sub'); if (nav) nav.hidden = !full;
  document.querySelectorAll('#tab-tabel > .card[data-sub]').forEach((c) => { c.hidden = c.dataset.sub !== tabelSubCur; });
  document.querySelectorAll('#tabel-sub [data-sub]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sub === tabelSubCur)));
};
document.querySelectorAll('#tabel-sub [data-sub]').forEach((b) => b.addEventListener('click', () => {
  tabelSubCur = b.dataset.sub; try { localStorage.setItem('kx-tabel-sub', tabelSubCur); } catch (e) {}
  applyTabelSub(); window.kxRerender();
}));
applyTabelSub();
window.addEventListener('beforeprint', () => document.querySelectorAll('#tab-tabel > .card[data-sub]').forEach((c) => { c.hidden = false; }));
window.addEventListener('afterprint', applyTabelSub);

// Вкладка «Доступы» (только владелец): роли с разделами и роль каждого сотрудника
// Вкладка «Бухгалтерия»: таблица бухгалтера «Расходы и Доходы» (загрузчик читает её каждый час).
// Период — день, неделя (пн–вс) или месяц вокруг выбранной даты — действует на все блоки вкладки.
const BUH_BIG = 50000, BUH_LIMIT = 20, BUH_ANOM_LIMIT = 5;
let buhMode = 'month', buhDate = null, buhExpAll = false, buhAnomAll = false, buhFilter = null, buhArch = false;
const buhRows = () => { const d = dash.data('buh'); return d.status === 'ok' ? d.data : null; };
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const monEnd = (m) => m + '-' + String(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate()).padStart(2, '0');
const buhDates = () => [...new Set((buhRows() || []).filter((r) => r.kind !== 'total' && r.date).map((r) => r.date))].sort();
const buhMonths = () => [...new Set((buhRows() || []).filter((r) => r.month && r.kind !== 'total').map((r) => r.month))].sort();
// Последний день месяца, за который уже есть записи (не позже сегодняшнего)
const lastIn = (ds, m) => {
  const today = window.kxToday(), l = ds.filter((d) => d.slice(0, 7) === m), p = l.filter((d) => d <= today);
  return p.length ? p[p.length - 1] : l.length ? l[l.length - 1] : m + '-01';
};
const buhAnchor = () => {
  if (buhDate) return buhDate;
  const ds = buhDates(), today = window.kxToday(), past = ds.filter((d) => d <= today);
  if (past.length) return past[past.length - 1];
  if (ds.length) return ds[ds.length - 1];
  const ms = buhMonths(); return ms.length ? ms[ms.length - 1] + '-01' : null;
};
const rangeOf = (a, mode) => {
  if (!a) return null;
  if (mode === 'day') return {from: a, to: a, month: null, mode};
  if (mode === 'week') { const f = addDays(a, -((new Date(a + 'T00:00:00Z').getUTCDay() + 6) % 7)); return {from: f, to: addDays(f, 6), month: null, mode}; }
  const m = a.slice(0, 7); return {from: m + '-01', to: monEnd(m), month: m, mode};
};
const buhRange = () => rangeOf(buhAnchor(), buhMode);
// Строка без даты (вместо даты написан месяц) видна только в отчёте за весь этот месяц
const inRange = (r, g) => (r.date ? r.date >= g.from && r.date <= g.to : !!g.month && r.month === g.month);
// Расходы ('out') — без переводов, размена и сдачи: они отдельно, в 'move'
const buhOf = (kind, g) => {
  g = g || buhRange(); if (!g) return [];
  const k = kind === 'move' ? 'out' : kind;
  return (buhRows() || []).filter((r) => r.kind === k && inRange(r, g) && (k !== 'out' || window.kxBuhMove(r) === (kind === 'move')));
};
const buhKgs = (rows) => rows.filter((r) => r.currency === 'KGS');
// «39 487 сом и 425 $»: сомы и доллары не складываем
const buhMoney = (rows) => {
  const k = sumOf(buhKgs(rows)), u = sumOf(rows.filter((r) => r.currency === 'USD'));
  return [k || !u ? fmt(k) + ' сом' : '', u ? fmt(u) + ' $' : ''].filter(Boolean).join(' и ');
};
const dLong = (s) => +s.slice(8) + ' ' + MONG[+s.slice(5, 7) - 1];
const wdOf = (s) => WD[new Date(s + 'T00:00:00Z').getUTCDay()];
const buhLabel = (g) => {
  if (!g) return '';
  if (g.mode === 'day') return dLong(g.from) + ' ' + g.from.slice(0, 4) + ', ' + wdOf(g.from);
  if (g.mode === 'month') return monLabel(g.month);
  return (g.from.slice(0, 7) === g.to.slice(0, 7) ? +g.from.slice(8) + '–' : dLong(g.from) + ' – ') + dLong(g.to) + ' ' + g.to.slice(0, 4);
};
const buhFor = (g) => (!g ? '' : g.mode === 'day' ? 'за ' + dLong(g.from) : g.mode === 'week' ? 'за неделю ' + buhLabel(g).replace(/ \d{4}$/, '') : 'за ' + monLabel(g.month));
const buhBounds = () => { const ds = buhDates(); return ds.length ? [ds[0], ds[ds.length - 1]] : null; };
const buhSearch = () => document.querySelector('.kx input[data-search="buh-exp-rows"]');
const buhReset = () => { buhExpAll = false; buhAnomAll = false; buhArch = false; buhFilter = null; const i = buhSearch(); if (i) i.value = ''; };
const buhCan = (dir) => {
  const g = buhRange(), b = buhBounds(); if (!g) return false;
  if (g.mode === 'month') return buhMonths().some((m) => (dir < 0 ? m < g.month : m > g.month));
  return !!b && (dir < 0 ? b[0] < g.from : b[1] > g.to);
};
const buhGo = (dir) => {
  const a = buhAnchor(), ds = buhDates(); if (!a || !buhCan(dir)) return;
  if (buhMode === 'day') { const nx = dir < 0 ? ds.filter((d) => d < a).pop() : ds.find((d) => d > a); if (nx) buhDate = nx; }
  else if (buhMode === 'week') buhDate = addDays(a, 7 * dir);
  else buhDate = lastIn(ds, new Date(Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1 + dir, 1)).toISOString().slice(0, 7));
  buhReset(); window.kxRerender();
};
document.querySelectorAll('#buh-mode [data-mode]').forEach((b) => b.addEventListener('click', () => { buhMode = b.dataset.mode; buhReset(); window.kxRerender(); }));
[['buh-prev', -1], ['buh-next', 1]].forEach(([id, dir]) => { const b = document.getElementById(id); if (b) b.addEventListener('click', () => buhGo(dir)); });
const buhPick = document.getElementById('buh-pick');
// В календаре: день — выбранная дата (её неделя или месяц, смотря какой режим), «Весь месяц» — режим «Месяц»
if (buhPick) buhPick.addEventListener('change', () => {
  const v = buhPick.value; if (!v) return;
  if (/^\d{4}-\d{2}$/.test(v)) { buhMode = 'month'; buhDate = lastIn(buhDates(), v); } else buhDate = v;
  buhReset(); window.kxRerender();
});
live('buh-pick-fill', () => {
  if (!buhPick) return;
  const g = buhRange(), a = buhAnchor();
  document.querySelectorAll('#buh-mode [data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === buhMode)));
  const what = {day: ['Предыдущий день с записями', 'Следующий день с записями'], week: ['Предыдущая неделя', 'Следующая неделя'], month: ['Предыдущий месяц', 'Следующий месяц']}[buhMode];
  [['buh-prev', -1], ['buh-next', 1]].forEach(([id, dir], i) => { const b = document.getElementById(id); if (b) { b.disabled = !buhCan(dir); b.title = what[i]; b.setAttribute('aria-label', what[i]); } });
  if (!g) { buhPick.replaceChildren(); return; }
  const days = buhDates(), ms = buhMonths();
  if (!days.includes(a)) days.push(a);
  if (g.month && !ms.includes(g.month)) ms.push(g.month);
  const opt = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; return o; };
  buhPick.replaceChildren(...ms.sort().reverse().map((m) => opt(m, monLabel(m))),
    ...days.sort().reverse().map((d) => opt(d, d === a && g.mode !== 'month' ? buhLabel(g) : dLong(d) + ' ' + d.slice(0, 4))));
  buhPick.value = g.mode === 'month' ? g.month : a;
  buhPick.dataset.from = g.mode === 'week' ? g.from : ''; buhPick.dataset.to = g.mode === 'week' ? g.to : '';
});
live('buh-period', (el) => { el.textContent = buhFor(buhRange()); });
live('buh-status', (el) => {
  const d = dash.data('buh'); el.classList.remove('stale');
  if (d.status === 'error') { el.textContent = 'Не удалось загрузить данные бухгалтера.'; return; }
  if (d.status !== 'ok') { el.textContent = 'Загрузка…'; return; }
  const t = d.data.map((r) => r.loaded_at).filter(Boolean).sort().pop();
  if (!t) { el.textContent = 'Таблица ещё не загружалась.'; return; }
  // Таблица перечитывается каждый час. Если данные старше трёх часов, загрузка сломалась: цифрам ниже верить нельзя
  if (Date.now() - new Date(t).getTime() > 3 * 36e5) { el.classList.add('stale'); el.textContent = 'Внимание: данные не обновлялись с ' + stamp2(t) + '. Обычно таблица бухгалтера перечитывается каждый час. Сообщите владельцу.'; return; }
  el.textContent = 'Данные из таблицы бухгалтера на ' + stamp2(t) + '. Обновляются каждый час.';
});

// Иконки: показатели, статьи расходов, счета и источники
const BI = {
  up: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  down: '<path d="M3 7l6 6 4-4 8 8"/><path d="M14 17h7v-7"/>',
  scales: '<path d="M12 3v18M7 21h10M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M6 15h4"/>',
  safe: '<rect x="3" y="4" width="18" height="15" rx="2.5"/><circle cx="12" cy="11.5" r="3"/><path d="M12 8.5v-1M7 19v2M17 19v2"/>',
  dollar: '<path d="M12 2v20"/><path d="M17 6.5H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.5a6.5 6.5 0 0 1 3 5.5"/>',
  bank: '<path d="M3 21h18M4 10h16M12 3l8 5H4z"/><path d="M6 10v8M10 10v8M14 10v8M18 10v8"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  basket: '<path d="M5 9h14l-1.5 10h-11z"/><path d="M9 9l3-5 3 5M3 9h18"/>',
  glass: '<path d="M5 4h14l-7 8zM12 12v7M8 20h8"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  megaphone: '<path d="M3 10v4a1 1 0 0 0 1 1h3l8 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a14 14 0 0 1 20 0"/><path d="M12 19.5h.01"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  car: '<path d="M4 16v-4l2-5h12l2 5v4z"/><path d="M4 12h16"/><circle cx="7.5" cy="16.5" r="1.5"/><circle cx="16.5" cy="16.5" r="1.5"/>',
  undo: '<path d="M4 9h11a5 5 0 0 1 0 10H9"/><path d="M8 5 4 9l4 4"/>',
  cup: '<path d="M5 8h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M17 9h1.5a2.5 2.5 0 0 1 0 5H17M6 21h10"/>',
  shirt: '<path d="M8 3 3 6l2 4 2-1v11h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
  dots: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'
};
const bIcon = (name) => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + BI[name] + '</svg>';
// Статья расхода → [иконка, цвет]. Порядок важен: первая подошедшая строка.
const CAT_RULES = [
  [/(^|[\s,])зп($|[\s,])|зарплат|оклад/, 'users', 'blue'], [/аванс/, 'user', 'sky'], [/налог|соцфонд|патент/, 'bank', 'violet'],
  [/ком+унал|электр|отоплен|водоснаб|водоканал|(^|[\s,])свет|(^|[\s,])газ/, 'bulb', 'amber'],
  [/продукт|завтрак|кухн/, 'basket', 'green'], [/хими|моющ/, 'drop', 'sky'], [/^бар|напит/, 'glass', 'rose'],
  [/инвентар|ремонт|запчаст|стройматер/, 'tool', 'orange'], [/реклам|смм|маркет/, 'megaphone', 'rose'], [/интернет|связь|телефон/, 'wifi', 'sky'],
  [/канцеляр/, 'pencil', 'amber'], [/транспорт|трансфер|такси|бензин|гсм/, 'car', 'violet'], [/возврат/, 'undo', 'red'],
  [/представит/, 'cup', 'orange'], [/форм[аеуы]|одежд/, 'shirt', 'blue'], [/услуг/, 'briefcase', 'blue'], [/проч/, 'dots', 'grey']
];
const BUH_ACC_C = ['blue', 'green', 'sky', 'rose', 'violet', 'orange', 'amber', 'grey'];
const catMeta = (name, i) => { const t = String(name).toLowerCase().trim(); const r = CAT_RULES.find((x) => x[0].test(t)); return r ? [r[1], r[2]] : [null, BUH_ACC_C[(i || 0) % BUH_ACC_C.length]]; };
const BANK_RE = /банк|kisb|кисб|kkb|ккб|оптима|optima|бакай|bakai|демир|айыл|рск|rsk/;
// Откуда платили: касса, сейф, банк; всё остальное — деньги человека (учредителя)
const srcMeta = (name) => { const t = String(name).toLowerCase(); return /не указан/.test(t) ? ['dots', 'grey'] : /касс/.test(t) ? ['cash', 'green'] : /сейф/.test(t) ? ['safe', 'amber'] : BANK_RE.test(t) ? ['card', 'blue'] : ['user', 'violet']; };
const accMeta = (name, i) => { const t = String(name).toLowerCase(); return /налич/.test(t) ? ['cash', 'green'] : /usd|\$|долл/.test(t) ? ['dollar', 'amber'] : /rub|руб/.test(t) ? ['cash', 'sky'] : ['card', ['blue', 'violet', 'sky', 'rose'][(i || 0) % 4]]; };
const capFirst = (t, dflt) => { t = String(t || '').trim(); return t ? t[0].toUpperCase() + t.slice(1) : dflt; };
const catName = (t) => { t = String(t || '').trim(); return /^[A-ZА-ЯЁ]{2,4}$/.test(t) ? t : capFirst(t.toLowerCase(), 'Без статьи'); };
const srcName = (r) => capFirst(r.account, 'Источник не указан');
const accCol = (r) => (r.currency === 'KGS' ? r.account : String(r.account).toUpperCase() === r.currency ? r.currency : r.account + ', ' + r.currency);
const sumOf = (rows) => d3.sum(rows, (r) => +r.amount);
const share = (v, tot) => { const s = tot ? v / tot : 0; return s > 0 && s < 0.005 ? '<1%' : pct(s); };
const buhPl = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return n + ' ' + (a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b >= 2 && b <= 4 ? f[1] : f[2]); };
const tile = (meta, name) => {
  const t = document.createElement('span'); t.className = 'tile'; const c = 'var(--' + meta[1] + ')';
  t.style.color = c; t.style.background = 'color-mix(in srgb, ' + c + ' 14%, transparent)';
  if (meta[0]) t.innerHTML = bIcon(meta[0]); else { t.textContent = String(name).slice(0, 1).toUpperCase(); t.style.fontWeight = '700'; }
  return t;
};
const buhBars = (el, groups, unit, empty, meta, pick) => {
  el.replaceChildren();
  if (!groups.length) { const p = document.createElement('p'); p.className = 'empty-msg'; p.textContent = empty; el.append(p); return; }
  const tot = d3.sum(groups, (g) => g[1]), max = d3.max(groups, (g) => g[1]) || 1;
  groups.forEach(([name, v, extra], i) => {
    const mt = meta(name, i), c = 'var(--' + mt[1] + ')';
    const row = document.createElement('div'); row.className = 'pr';
    const body = document.createElement('div');
    const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = name + (extra ? ' · ' + extra : '');
    const tr = document.createElement('div'); tr.className = 'track';
    const f = document.createElement('div'); f.className = 'fill'; f.style.width = Math.max(2, v / max * 100) + '%'; f.style.background = c; tr.append(f);
    body.append(nm, tr);
    const amt = document.createElement('div'); amt.className = 'amt';
    const sp = document.createElement('span'); sp.textContent = fmt(v);
    const sm = document.createElement('small'); sm.textContent = share(v, tot) + ' ' + unit;
    amt.append(sp, sm); row.append(tile(mt, name), body, amt);
    if (pick) {
      const on = !!buhFilter && buhFilter.f === pick && buhFilter.v === name;
      row.classList.add('pickable'); row.classList.toggle('on', on); row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-pressed', String(on));
      row.title = on ? 'Убрать отбор' : 'Показать эти расходы в списке ниже';
      const go = () => {
        buhFilter = on ? null : {f: pick, v: name}; buhExpAll = false; window.kxRerender();
        if (!on) { const card = document.getElementById('buh-exp-card'); if (card) card.scrollIntoView({behavior: 'smooth', block: 'start'}); }
      };
      row.onclick = go; row.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    }
    el.append(row);
  });
};
const groupSum = (rows, keyFn, extraFn) => {
  const m = new Map();
  rows.forEach((r) => { const k = keyFn(r); const g = m.get(k) || {v: 0, n: 0, rows: []}; g.v += +r.amount; g.n++; g.rows.push(r); m.set(k, g); });
  return [...m.entries()].sort((a, b) => b[1].v - a[1].v).map(([k, g]) => [k, g.v, extraFn ? extraFn(g) : '']);
};

// Нестыковки за период: сначала серьёзные. Месячные (ИТОГО, расход без даты) видны только в отчёте за месяц
const buhAnomList = (g) => {
  const an = dash.data('buhanom'); if (an.status !== 'ok' || !g) return null;
  const rank = {error: 0, check: 1, info: 2};
  return an.data.filter((x) => x.date && (x.key === 'месяц' ? !!g.month && x.date.slice(0, 7) === g.month : x.date >= g.from && x.date <= g.to))
    .sort((a, b) => (rank[a.level] - rank[b.level]) || (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.amount || 0) - (a.amount || 0)));
};
// С чем сравнивать: прошлый день с записями, прошлая неделя, прошлый месяц. Если период ещё идёт — те же дни прошлого периода
const buhPrev = (g) => {
  const b = buhBounds(); if (!g || !b) return null;
  if (g.mode === 'day') { const p = buhDates().filter((d) => d < g.from).pop(); return p ? {prev: rangeOf(p, 'day'), cur: g, label: 'к ' + isoDM(p)} : null; }
  const part = b[1] >= g.from && b[1] < g.to, curTo = part ? b[1] : g.to;
  const cur = part ? {from: g.from, to: curTo, month: null} : g;
  if (g.mode === 'week') {
    const pf = addDays(g.from, -7), n = Math.round((new Date(curTo) - new Date(g.from)) / 864e5);
    return pf > b[1] || addDays(pf, 6) < b[0] ? null : {prev: {from: pf, to: addDays(pf, n), month: null}, cur, label: part ? 'к тем же дням прошлой недели' : 'к прошлой неделе'};
  }
  const pm = new Date(Date.UTC(+g.month.slice(0, 4), +g.month.slice(5, 7) - 2, 1)).toISOString().slice(0, 7);
  if (!buhMonths().includes(pm)) return null;
  if (!part) return {prev: rangeOf(pm + '-01', 'month'), cur, label: 'к прошлому месяцу'};
  const pto = [pm + '-' + curTo.slice(8), monEnd(pm)].sort()[0];
  return {prev: {from: pm + '-01', to: pto, month: null}, cur, label: 'к 1–' + (+pto.slice(8)) + ' ' + MONG[+pm.slice(5) - 1]};
};
const kgsIn = (g) => sumOf(buhOf('in', g).filter((r) => r.currency === 'KGS'));
live('buh-kpi', (el) => {
  el.replaceChildren();
  const g = buhRange();
  if (!buhRows() || !g) return;
  const inc = buhOf('in', g), exp = buhOf('out', g);
  const kgs = sumOf(inc.filter((r) => r.currency === 'KGS')), usd = sumOf(inc.filter((r) => r.currency === 'USD')), out = sumOf(buhKgs(exp)), outUsd = sumOf(exp.filter((r) => r.currency === 'USD')), moves = buhOf('move', g);
  const incD = [...new Set((buhRows() || []).filter((r) => r.kind === 'in' && r.date).map((r) => r.date))].sort();
  const expD = [...new Set((buhRows() || []).filter((r) => r.kind === 'out' && r.date).map((r) => r.date))].sort();
  const full = (d) => isoDM(d) + '.' + d.slice(0, 4);
  // Поступления ведутся не за все дни: за период без них «0» и «разница» вводили бы в заблуждение
  const noInc = !incD.length || g.to < incD[0] || g.from > incD[incD.length - 1];
  const upTo = (ds) => (ds.length && ds[ds.length - 1] >= g.from && ds[ds.length - 1] < g.to ? ' · по ' + isoDM(ds[ds.length - 1]) : '');
  const pv = buhPrev(g);
  const delta = (cur, prev, goodUp) => {
    if (!pv || !prev) return null;
    const d = (cur - prev) / prev;
    return [(d >= 0 ? '+' : '−') + Math.abs(Math.round(d * 100)) + '% ' + pv.label, Math.abs(d) < 0.005 ? '' : (d > 0) === goodUp ? 'up' : 'down'];
  };
  const am = statusMap(), an = (buhAnomList(g) || []).filter((x) => !isArch(x, am)), bad = an.filter((x) => x.level === 'error').length;
  const diff = kgs - out;
  const items = [
    ['green', 'up', 'Поступило, сом', noInc ? '—' : fmt(kgs), '',
      [[noInc ? (incD.length ? 'Нет данных: в таблице поступления с ' + full(incD[0]) + ' по ' + isoDM(incD[incD.length - 1]) : 'Лист «Доходы» пуст')
        : ((usd ? 'ещё ' + fmt(usd) + ' $' : buhPl(inc.length, ['запись', 'записи', 'записей'])) + (g.from < incD[0] ? ' · только с ' + isoDM(incD[0]) : '') + upTo(incD)), ''],
      noInc ? null : delta(sumOf(buhOf('in', pv ? pv.cur : g).filter((r) => r.currency === 'KGS')), pv ? kgsIn(pv.prev) : 0, true)]],
    ['orange', 'down', 'Потрачено, сом', fmt(out), '',
      [[buhPl(exp.length, ['расход', 'расхода', 'расходов']) + (outUsd ? ' · ещё ' + fmt(outUsd) + ' $' : '') + upTo(expD), ''],
        moves.length ? ['без переводов и размена: ' + buhMoney(moves), ''] : null,
        delta(sumOf(buhKgs(buhOf('out', pv ? pv.cur : g))), pv ? sumOf(buhKgs(buhOf('out', pv.prev))) : 0, false)]],
    [noInc ? 'blue' : diff < 0 ? 'red' : 'blue', 'scales', 'Разница, сом', noInc ? '—' : (diff < 0 ? '−' : '') + fmt(Math.abs(diff)), !noInc && diff < 0 ? 'down' : '',
      [[noInc ? 'Не посчитать: нет поступлений за период' : diff < 0 ? 'Расходы больше поступлений' : 'Поступления минус расходы', '']]],
    [an.length ? (bad ? 'red' : 'orange') : 'green', an.length ? 'alert' : 'ok', 'Нестыковок', String(an.length), bad ? 'down' : '',
      [[an.length ? (bad ? 'серьёзных: ' + bad : 'серьёзных нет') : 'Всё сходится', '']]]
  ];
  items.forEach(([color, icon, label, value, vCls, subs], idx) => {
    const k = document.createElement('div'); k.className = 'kpi rk';
    const c = document.createElement('span'); c.className = 'ic ' + color; c.innerHTML = bIcon(icon);
    const b = document.createElement('div');
    const a1 = document.createElement('div'); a1.className = 'l'; a1.textContent = label;
    const a2 = document.createElement('div'); a2.className = 'v' + (vCls ? ' ' + vCls : ''); a2.textContent = value;
    b.append(a1, a2);
    subs.filter(Boolean).forEach(([t, cls]) => { const s = document.createElement('div'); s.className = 's' + (cls ? ' ' + cls : ''); s.textContent = t; b.append(s); });
    k.append(c, b);
    if (idx === 3 && an.length) {
      k.classList.add('pickable'); k.tabIndex = 0; k.setAttribute('role', 'button'); k.title = 'Перейти к списку нестыковок';
      const go = () => { const card = document.getElementById('buh-anom-card'); if (card) card.scrollIntoView({behavior: 'smooth', block: 'start'}); };
      k.onclick = go; k.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    }
    el.append(k);
  });
});
live('buh-acc', (el) => {
  if (!buhRows()) { el.textContent = failText(dash.data('buh')); return; }
  const inc = buhOf('in');
  buhBars(el, groupSum(inc.filter((r) => r.currency === 'KGS'), (r) => r.account || 'Не указан', (g) => g.n + ' дн.'), 'поступлений', 'За этот период поступлений в таблице нет.', accMeta);
  const usd = sumOf(inc.filter((r) => r.currency === 'USD'));
  if (usd) { const p = document.createElement('p'); p.className = 'sub'; p.textContent = 'Плюс наличными в долларах: ' + fmt(usd) + ' $ (в сумму выше не входят).'; el.append(p); }
});
live('buh-cat', (el) => {
  if (!buhRows()) { el.textContent = failText(dash.data('buh')); return; }
  buhBars(el, groupSum(buhKgs(buhOf('out')), (r) => catName(r.category), (g) => g.n + ' шт.'), 'расходов', 'За этот период расходов в таблице нет.', catMeta, 'cat');
});
live('buh-src', (el) => {
  if (!buhRows()) { el.textContent = failText(dash.data('buh')); return; }
  buhBars(el, groupSum(buhKgs(buhOf('out')), srcName, (g) => g.n + ' шт.'), 'расходов', 'За этот период расходов в таблице нет.', srcMeta, 'src');
});
live('buh-days', (tb) => {
  tb.replaceChildren();
  const card = document.getElementById('buh-days-card'); if (card) card.hidden = buhMode === 'day';
  if (!buhRows() || buhMode === 'day') return;
  const inc = buhOf('in');
  const accs = [...new Set(inc.map(accCol))];
  const thead = tb.closest('table').querySelector('thead');
  const hr = document.createElement('tr'); ['День'].concat(accs, ['Итого, сом']).forEach((h, i) => { const th = document.createElement('th'); th.textContent = h; if (i) th.className = 'num'; hr.append(th); });
  thead.replaceChildren(hr);
  const days = [...new Set(inc.map((r) => r.date))].sort();
  if (!days.length) { const tr = document.createElement('tr'); td(tr, 'За этот период поступлений в таблице нет.', 'ok').colSpan = accs.length + 2; tb.append(tr); return; }
  const tot = accs.map(() => 0); let all = 0;
  days.forEach((d) => {
    const tr = document.createElement('tr'); td(tr, isoDM(d) + ', ' + wdOf(d));
    let s = 0;
    accs.forEach((a, i) => {
      const rows = inc.filter((r) => r.date === d && accCol(r) === a), v = sumOf(rows);
      td(tr, v, 'num'); tot[i] += v; if (rows.length && rows[0].currency === 'KGS') s += v;
    });
    td(tr, s, 'num'); all += s; tb.append(tr);
  });
  const tr = document.createElement('tr'); tr.className = 'total'; td(tr, 'Итого'); tot.forEach((v) => td(tr, v, 'num')); td(tr, all, 'num'); tb.append(tr);
});

// Список расходов: новые сверху, сначала первые 20; отбор по статье или источнику — нажатием на полоску выше
const buhExpList = () => {
  let l = buhOf('out');
  if (buhFilter) l = l.filter((r) => (buhFilter.f === 'cat' ? catName(r.category) : srcName(r)) === buhFilter.v);
  return l.sort((a, b) => ((a.date || '') < (b.date || '') ? 1 : (a.date || '') > (b.date || '') ? -1 : +b.amount - +a.amount));
};
const buhTag = (name, meta) => {
  const s = document.createElement('span'); s.className = 'tagc'; s.style.setProperty('--c', 'var(--' + meta[1] + ')');
  if (meta[0]) s.innerHTML = bIcon(meta[0]);
  s.append(document.createTextNode(name));
  return s;
};
live('buh-exp-title', (el) => {
  const g = buhRange(); if (!buhRows() || !g) { el.textContent = ''; return; }
  const n = buhExpList().length;
  el.textContent = buhFor(g) + (n ? ' · ' + n + ' шт.' : '');
});
live('buh-exp-chip', (el) => {
  el.replaceChildren(); el.hidden = !buhFilter;
  if (!buhFilter) return;
  const l = buhExpList();
  const b = document.createElement('button'); b.type = 'button'; b.className = 'chipx'; b.title = 'Убрать отбор и показать все расходы';
  b.textContent = (buhFilter.f === 'cat' ? 'Статья: ' : 'Источник: ') + buhFilter.v + '  ✕';
  b.onclick = () => { buhFilter = null; buhExpAll = false; window.kxRerender(); };
  const s = document.createElement('span'); s.className = 'sub'; s.textContent = l.length + ' шт. на ' + buhMoney(l);
  el.append(b, s);
});
live('buh-exp-rows', (tb) => {
  tb.replaceChildren();
  if (!buhRows()) return;
  const exp = buhExpList(), inp = buhSearch(), q = inp ? inp.value.trim() : '';
  tb.classList.toggle('lim', !buhExpAll && !q);
  if (!exp.length) { const tr = document.createElement('tr'); td(tr, 'За этот период расходов в таблице нет.', 'ok').colSpan = 6; tb.append(tr); applySearch(tb); return; }
  exp.forEach((r, i) => {
    const tr = document.createElement('tr'); if (i >= BUH_LIMIT) tr.className = 'more';
    const kgs = r.currency === 'KGS', big = kgs && +r.amount >= BUH_BIG;
    const c0 = document.createElement('td');
    const d0 = document.createElement('span'); d0.textContent = r.date ? isoDM(r.date) + ', ' + wdOf(r.date) : (r.date_raw || 'без даты');
    const m0 = document.createElement('b'); m0.className = 'm-amt'; m0.textContent = fmt(r.amount) + (kgs ? ' сом' : ' $');
    c0.append(d0, m0); tr.append(c0);
    td(tr, r.counterparty || '—');
    tdNode(tr, buhTag(catName(r.category), catMeta(catName(r.category), 7)));
    tdNode(tr, buhTag(srcName(r), srcMeta(srcName(r))));
    const a = td(tr, fmt(r.amount) + (kgs ? '' : ' $'), 'txtnum'); a.classList.add('amt');
    if (big) { a.classList.add('big'); a.title = 'Крупный расход: от ' + fmt(BUH_BIG) + ' сом'; tr.classList.add('bigrow'); }
    td(tr, r.note || '');
    tb.append(tr);
  });
  const tr = document.createElement('tr'); tr.className = 'total'; td(tr, 'Итого'); td(tr, ''); td(tr, ''); td(tr, ''); td(tr, fmt(sumOf(buhKgs(exp))), 'txtnum');
  const eu = sumOf(exp.filter((r) => r.currency === 'USD')); td(tr, eu ? 'и ещё ' + fmt(eu) + ' $' : '');
  tb.append(tr);
  applySearch(tb);
});
live('buh-exp-more', (el) => {
  el.replaceChildren();
  const n = buhRows() ? buhExpList().length : 0, inp = buhSearch();
  if (n <= BUH_LIMIT || (inp && inp.value.trim())) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn';
  b.textContent = buhExpAll ? 'Свернуть список' : 'Показать все ' + n;
  b.onclick = () => { buhExpAll = !buhExpAll; window.kxRerender(); if (!buhExpAll) { const card = document.getElementById('buh-exp-card'); if (card) card.scrollIntoView({block: 'start'}); } };
  const s = document.createElement('span'); s.className = 'sub'; s.textContent = buhExpAll ? 'Показаны все ' + n : 'Показаны последние ' + BUH_LIMIT + ' из ' + n;
  el.append(b, s);
});
{ const i = buhSearch(); if (i) i.addEventListener('input', () => { if (rer['buh-exp-rows']) rer['buh-exp-rows'](); if (rer['buh-exp-more']) rer['buh-exp-more'](); }); }
live('buh-anom-title', (el) => {
  const g = buhRange(), m = statusMap(), l = buhAnomList(g), n = l ? l.filter((x) => !isArch(x, m)).length : 0;
  el.textContent = l ? buhFor(g) + (n ? ' · ' + n : '') : '';
});
live('buh-anom', (el) => {
  el.replaceChildren();
  const g = buhRange(), l0 = buhAnomList(g);
  if (!l0) return;
  const canSt = !!(window.kxCan && window.kxCan.anom), canA = canArch(), m = statusMap();
  const nArch = l0.filter((x) => isArch(x, m)).length;
  if (buhArch && !nArch) buhArch = false;
  const l = l0.filter((x) => isArch(x, m) === buhArch);
  // «Архив N» и «всё в архив»: строка над списком
  if (canA && (nArch || l.length)) {
    const bar = document.createElement('div'); bar.className = 'arch-tools noprint';
    if (nArch) { const t = document.createElement('button'); t.type = 'button'; t.className = 'btn' + (buhArch ? ' on' : ''); t.setAttribute('aria-pressed', String(buhArch));
      t.append(svgIcon('archive'), document.createTextNode(buhArch ? 'Назад к списку' : 'Архив ' + nArch)); t.onclick = () => { buhArch = !buhArch; buhAnomAll = false; window.kxRerender(); }; bar.append(t); }
    if (l.length > 1) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn';
      b.append(svgIcon(buhArch ? 'undo' : 'archive'), document.createTextNode(buhArch ? 'Вернуть все ' + l.length : 'Убрать в архив все ' + l.length));
      b.onclick = async () => {
        const nn = buhPl(l.length, ['нестыковку', 'нестыковки', 'нестыковок']);
        if (!confirm(buhArch ? 'Вернуть из архива ' + nn + ' ' + buhFor(g) + '?' : 'Убрать в архив ' + nn + ' ' + buhFor(g) + '? Их можно будет вернуть из «Архива».')) return;
        b.disabled = true; if (!(await setArch(l, !buhArch))) b.disabled = false;
      }; bar.append(b); }
    el.append(bar);
  }
  if (!l.length) { const p = document.createElement('p'); p.className = 'empty-msg'; p.textContent = nArch ? 'Все расхождения за этот период убраны в архив.' : 'За этот период расхождений не найдено.'; el.append(p); return; }
  const tbl = document.createElement('table'); tbl.className = 'cards-m';
  tbl.innerHTML = '<thead><tr><th>Что</th><th>Уровень</th><th>День</th><th class="num">Сумма</th><th>Подробно</th>' + (canSt ? '<th>Статус</th>' : '') + (canA ? '<th>Архив</th>' : '') + '</tr></thead>';
  const tb = document.createElement('tbody'); if (!buhAnomAll) tb.className = 'lim';
  l.forEach((x, i) => {
    const tr = document.createElement('tr'); if (i >= BUH_ANOM_LIMIT) tr.className = 'more';
    td(tr, x.type, 'lbl');
    const [lt, lc] = LEVEL[x.level] || LEVEL.check; const pl = document.createElement('span'); pl.className = 'pill ' + lc; pl.textContent = lt; tdNode(tr, pl);
    td(tr, x.key === 'месяц' ? 'месяц' : x.day);
    td(tr, x.amount == null ? '' : fmt(x.amount), 'txtnum'); td(tr, x.text).classList.add('wide');
    if (canSt) statusCell(tr, x, m);
    if (canA) tdNode(tr, archBtn(x, !buhArch), 'archc noprint');
    tb.append(tr);
  });
  tbl.append(tb); labelCards(tbl);
  const sc = document.createElement('div'); sc.className = 'scroll'; sc.append(tbl); el.append(sc);
  if (l.length > BUH_ANOM_LIMIT) {
    const w = document.createElement('div'); w.className = 'buh-more noprint';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn';
    b.textContent = buhAnomAll ? 'Свернуть список' : 'Показать все ' + l.length;
    b.onclick = () => { buhAnomAll = !buhAnomAll; window.kxRerender(); };
    const s = document.createElement('span'); s.className = 'sub'; s.textContent = buhAnomAll ? 'Показаны все ' + l.length : 'Показаны первые ' + BUH_ANOM_LIMIT + ' из ' + l.length + ', сначала серьёзные';
    w.append(b, s); el.append(w);
  }
});
// Сверка доходов с ресепшеном за выбранный период. Правило — window.kxIncomeCheck в calcs.js
const SV_TEXT = {eq: ['Сходится', 'ok'], way: ['В пути', 'info'], late: ['За прошлые дни', 'info'], pool: ['Банк не указан', 'warn'], bad: ['Не сходится', 'bad'], nobuh: ['Нет колонки', 'info'], norec: ['Нет в кассе', 'info']};
const buhSv = (g) => {
  const rows = buhRows(), od = dash.data('ops');
  if (!g || !rows || od.status !== 'ok') return null;
  const model = window.kxIncomeModel(rows, od.data), bd = [...model.values()].flatMap((A) => A.buh.map((x) => x.date)).sort();
  if (!od.data.length || !bd.length) return {rows: [], none: !od.data.length ? 'Нет данных кассы ресепшена: сверить не с чем.' : 'В листе «Доходы» нет записей.'};
  // дальше последней записи бухгалтера не сверяем: эти дни она ещё не внесла
  const last = bd[bd.length - 1], to = g.to < last ? g.to : last;
  if (to < g.from) return {rows: [], none: 'За этот период записей бухгалтера ещё нет (последняя — ' + isoDM(last) + ').'};
  return {rows: window.kxIncomeCheck(model, g.from, to), to, cut: to < g.to && to < window.kxToday() ? to : null};
};
const svWhy = (r) => window.kxIncomeWhy(r);
live('buh-sv-title', (el) => { const g = buhRange(); el.textContent = g && buhRows() ? buhFor(g) : ''; });
live('buh-sv', (el) => {
  el.replaceChildren();
  const g = buhRange(), sv = buhSv(g);
  if (!sv) return;
  const note = (t) => { const p = document.createElement('p'); p.className = 'empty-msg'; p.textContent = t; el.append(p); };
  if (!sv.rows.length) { note(sv.none || 'За этот период поступлений нет ни у ресепшена, ни у бухгалтера.'); return; }
  const tbl = document.createElement('table'); tbl.className = 'cards-m sv';
  tbl.innerHTML = '<thead><tr><th>Счёт</th><th class="num">Принял ресепшен</th><th class="num">Поступило у бухгалтера</th><th class="num">Разница</th><th>Итог</th><th>Пояснение</th></tr></thead>';
  const tb = document.createElement('tbody');
  const money = (v, r) => (Math.abs(v) < 0.5 ? '—' : fmt(v) + (r.cur === 'KGS' ? '' : ' ' + r.cur));
  sv.rows.forEach((r) => {
    const tr = document.createElement('tr'); if (r.state === 'bad') tr.className = 'sv-bad';
    td(tr, window.kxAccName(r.acc), 'lbl'); td(tr, money(r.rec, r), 'txtnum'); td(tr, money(r.buh, r), 'txtnum');
    td(tr, Math.abs(r.diff) < 0.5 ? '—' : (r.diff > 0 ? '+' : '−') + fmt(Math.abs(r.diff)), 'txtnum');
    const [t, c] = SV_TEXT[r.state]; const pl = document.createElement('span'); pl.className = 'pill ' + c; pl.textContent = t; tdNode(tr, pl);
    td(tr, svWhy(r)).classList.add('wide');
    tb.append(tr);
  });
  const kgs = sv.rows.filter((r) => r.cur === 'KGS');
  if (kgs.length > 1) {
    const tr = document.createElement('tr'); tr.className = 'total'; const R = d3.sum(kgs, (r) => r.rec), B = d3.sum(kgs, (r) => r.buh);
    td(tr, 'Итого, сом', 'lbl'); td(tr, fmt(R), 'txtnum'); td(tr, fmt(B), 'txtnum'); td(tr, Math.abs(R - B) < 0.5 ? '—' : (R > B ? '+' : '−') + fmt(Math.abs(R - B)), 'txtnum'); td(tr, ''); td(tr, '');
    tb.append(tr);
  }
  tbl.append(tb); labelCards(tbl);
  const sc = document.createElement('div'); sc.className = 'scroll'; sc.append(tbl); el.append(sc);
  if (sv.cut) note('Сверено по ' + isoDM(sv.cut) + ': позже записей бухгалтера нет.');
});
// Excel: расходы, поступления по дням и нестыковки за выбранный период
{ const bx = document.getElementById('buh-xlsx'); if (bx) bx.onclick = () => {
  const g = buhRange(); if (!g || !buhRows() || !window.kxXlsx) return;
  const dfull = (d) => (d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : '');
  const byDay = (l) => l.sort((a, b) => ((a.date || '9') < (b.date || '9') ? -1 : (a.date || '9') > (b.date || '9') ? 1 : 0)), inc = buhOf('in', g);
  const xl = (exp) => [['День', 'Контрагент', 'Статья', 'Источник', 'Сумма, сом', 'Сумма, $', 'Примечание']]
    .concat(exp.map((r) => [r.date ? dfull(r.date) : (r.date_raw || 'без даты'), r.counterparty || '', catName(r.category), srcName(r), r.currency === 'KGS' ? +r.amount : '', r.currency === 'USD' ? +r.amount : '', r.note || '']),
      [['Итого', '', '', '', sumOf(buhKgs(exp)), sumOf(exp.filter((r) => r.currency === 'USD')) || '', '']]);
  const s1 = xl(byDay(buhOf('out', g))), s4 = xl(byDay(buhOf('move', g)));
  const accs = [...new Set(inc.map(accCol))], days = [...new Set(inc.map((r) => r.date))].sort();
  const s2 = [['День'].concat(accs, ['Итого, сом'])].concat(days.map((d) => {
    let s = 0; const row = accs.map((a) => { const rows = inc.filter((r) => r.date === d && accCol(r) === a), v = sumOf(rows); if (rows.length && rows[0].currency === 'KGS') s += v; return v || ''; });
    return [dfull(d)].concat(row, [s]);
  }));
  const am = statusMap(), s3 = [['День', 'Что', 'Уровень', 'Сумма', 'Подробно', 'Архив']].concat((buhAnomList(g) || []).map((x) => [x.key === 'месяц' ? 'месяц' : dfull(x.date), x.type, (LEVEL[x.level] || LEVEL.check)[0], x.amount == null ? '' : +x.amount, x.text, isArch(x, am) ? 'в архиве' : '']));
  const sv = buhSv(g), s5 = [['Счёт', 'Валюта', 'Принял ресепшен', 'Поступило у бухгалтера', 'Разница', 'Итог', 'Пояснение']].concat(((sv && sv.rows) || []).map((r) => [window.kxAccName(r.acc), r.cur, r.rec, r.buh, r.diff, SV_TEXT[r.state][0], svWhy(r)]));
  window.kxDownload(window.kxXlsx([{name: 'Расходы', rows: s1, widths: [12, 28, 24, 20, 14, 10, 40]}, {name: 'Переводы, не расход', rows: s4, widths: [12, 28, 24, 20, 14, 10, 40]}, {name: 'Поступления', rows: s2, widths: [12].concat(accs.map(() => 16), [14])},
    {name: 'Нестыковки', rows: s3, widths: [12, 28, 12, 14, 90]}, {name: 'Сверка доходов', rows: s5, widths: [22, 9, 18, 22, 14, 16, 80]}]), 'Бухгалтерия K Hotel ' + buhLabel(g) + '.xlsx');
}; }

// Вкладка «1С»: данные бухгалтерской базы (таблицы onec_*). Период — месяц, год или всё время — действует
// на все разделы, кроме справочников. Непроведённые и помеченные на удаление документы не показываются.
const OC_LIMIT = 20, OC_TOP = 8;
let ocSub = 'money', ocMode = 'month', ocMonth = null, ocDir = '', ocRef = 'counterparties', ocOpen = null;
const ocAll = {};
const ocData = (t) => { const d = dash.data('onec'); return d.status === 'ok' ? d.data[t] || [] : null; };
const ocDocs = (t) => (ocData(t) || []).filter((r) => r.posted && !r.deleted);
const ocMon = (r) => String(r.month || r.date).slice(0, 7);
const ocDay = (iso) => (iso ? isoDM(iso) + '.' + iso.slice(0, 4) : '');
const ocMonths = () => [...new Set([].concat(ocDocs('money'), ocDocs('purchases'), ocDocs('advance_reports'), ocData('postings') || [], ocData('payroll') || []).map(ocMon))].sort();
const ocCur = () => {
  const ms = ocMonths(), now = window.kxToday().slice(0, 7);
  if (ocMonth && ms.includes(ocMonth)) return ocMonth;
  return ms.filter((m) => m <= now).pop() || ms[ms.length - 1] || null;
};
const ocIn = (rows) => {
  if (ocMode === 'all') return rows;
  const m = ocCur() || '', p = ocMode === 'year' ? m.slice(0, 4) : m;
  return rows.filter((r) => ocMon(r).startsWith(p));
};
const ocLabel = () => { const m = ocCur(); return !m ? '' : ocMode === 'all' ? 'за всё время' : ocMode === 'year' ? 'за ' + m.slice(0, 4) + ' год' : 'за ' + monLabel(m); };
const ocKgs = (rows) => rows.filter((r) => !r.currency || r.currency === 'KGS');
const ocNew = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : +b.amount - +a.amount);
const ocCmp = (a, b) => String(a.name).localeCompare(String(b.name), 'ru');
const ocWho = (r) => r.counterparty || r.person || 'Не указан';
const ocOp = (r) => r.operation || 'Банковский ордер';
const ocMove = (r) => /перевод на другой счет/i.test(r.operation || '');
const OC_BANK = [[/инвестиционно-кредитн/i, 'KICB'], [/оптима/i, 'Оптима'], [/бакай/i, 'Бакай'], [/коммерцбанк/i, 'ККБ']];
const ocAcc = (t) => { const b = OC_BANK.find((x) => x[0].test(t || '')); return b ? b[1] : t || 'Не указан'; };
// Крупная сумма, которая пришла в кассу и ушла из неё целиком: оборот есть, а денег на деле не прибавилось
const ocMirror = () => {
  const cash = ocDocs('money').filter((r) => r.place === 'cash' && +r.amount >= 1e6), ids = new Set();
  const out = cash.filter((r) => r.direction === 'out');
  cash.filter((r) => r.direction === 'in').forEach((a) => {
    const b = out.find((x) => !ids.has(x.id) && +x.amount === +a.amount && Math.abs(new Date(x.date) - new Date(a.date)) <= 62 * 864e5);
    if (b) { ids.add(a.id); ids.add(b.id); }
  });
  return ids;
};

const ocKpis = (el, items) => {
  el.replaceChildren();
  items.forEach(([color, icon, label, value, subs, go]) => {
    const k = document.createElement('div'); k.className = 'kpi rk';
    const c = document.createElement('span'); c.className = 'ic ' + color; c.innerHTML = bIcon(icon);
    const b = document.createElement('div');
    [['l', label], ['v', value]].concat(subs.filter(Boolean).map((s) => ['s', s])).forEach(([cls, t]) => { const x = document.createElement('div'); x.className = cls; x.textContent = t; b.append(x); });
    k.append(c, b);
    if (go) {
      k.classList.add('pickable'); k.tabIndex = 0; k.setAttribute('role', 'button');
      k.onclick = () => ocGo(go); k.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ocGo(go); } };
    }
    el.append(k);
  });
};
const ocEmpty = (el, text) => { const p = document.createElement('p'); p.className = 'empty-msg'; p.textContent = text; el.append(p); };
// Таблица. cols: {h, v(r), kind}: kind 'num' — сумма, 'tag' — готовый узел, 'wide' — на телефоне во всю ширину.
// o.amount — сумма в первой строке карточки на телефоне; o.more(r) — раскрывающийся состав строки
const ocTable = (el, key, rows, cols, o) => {
  el.replaceChildren();
  if (!ocData('money')) { el.textContent = failText(dash.data('onec')); return; }
  const inp = document.querySelector('.kx input[data-oc-find="' + key + '"]'), q = inp ? norm(inp.value) : '';
  const hit = q ? rows.filter((r) => norm(o.hay(r)).includes(q)) : rows;
  const cnt = inp ? inp.parentElement.querySelector('.cnt') : null;
  if (cnt) cnt.textContent = q ? 'найдено ' + hit.length + ' из ' + rows.length : '';
  if (!hit.length) { ocEmpty(el, q ? 'Ничего не найдено.' : o.empty); return; }
  const t = document.createElement('table'); t.className = 'cards-m' + (o.amount ? ' buh-exp' : '');
  const hr = document.createElement('tr');
  cols.forEach((c) => { const th = document.createElement('th'); th.textContent = c.h; if (c.kind === 'num') th.className = 'num'; hr.append(th); });
  const th = document.createElement('thead'); th.append(hr);
  const tb = document.createElement('tbody');
  (ocAll[key] ? hit : hit.slice(0, OC_LIMIT)).forEach((r) => {
    const tr = document.createElement('tr');
    cols.forEach((c, i) => {
      const v = c.v(r);
      if (c.kind === 'num') { const x = td(tr, v == null ? null : +v, 'num'); if (o.amount && c.amt) x.classList.add('amt'); }
      else if (i === 0 && o.amount) {
        const x = document.createElement('td'), s = document.createElement('span'), b = document.createElement('b');
        s.textContent = v; b.className = 'm-amt'; b.textContent = fmt(o.amount(r)) + ' сом'; x.append(s, b); tr.append(x);
      } else if (v instanceof Node) tdNode(tr, v, c.kind === 'wide' ? 'wide' : '');
      else td(tr, v || '', c.kind === 'wide' ? 'wide' : '');
    });
    tb.append(tr);
    if (o.more) {
      const on = ocOpen === r.id;
      tr.classList.add('oc-open'); tr.tabIndex = 0; tr.setAttribute('aria-expanded', String(on));
      const go = () => { ocOpen = on ? null : r.id; window.kxRerender(); };
      tr.onclick = go; tr.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
      if (on) { const x = document.createElement('tr'); x.className = 'ax-row'; tdNode(x, o.more(r)).colSpan = cols.length; tb.append(x); }
    }
  });
  if (o.total) {
    const tr = document.createElement('tr'); tr.className = 'total';
    cols.forEach((c, i) => { const x = td(tr, i === 0 ? 'Итого' : c.kind === 'num' && !c.nosum ? d3.sum(hit, (r) => +c.v(r) || 0) : '', c.kind === 'num' && !c.nosum ? 'num' : ''); if (c.amt) x.classList.add('amt'); });
    tb.append(tr);
  }
  t.append(th, tb); labelCards(t);
  const sc = document.createElement('div'); sc.className = 'scroll'; sc.append(t); el.append(sc);
  if (hit.length > OC_LIMIT) {
    const w = document.createElement('div'); w.className = 'buh-more noprint';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn';
    b.textContent = ocAll[key] ? 'Свернуть список' : 'Показать все ' + hit.length;
    b.onclick = () => { ocAll[key] = !ocAll[key]; window.kxRerender(); };
    const s = document.createElement('span'); s.className = 'sub'; s.textContent = ocAll[key] ? 'Показаны все ' + hit.length : 'Показаны первые ' + OC_LIMIT + ' из ' + hit.length;
    w.append(b, s); el.append(w);
  }
};
const ocBars = (el, rows, keyFn, unit, empty, meta) => {
  if (!ocData('money')) { el.textContent = failText(dash.data('onec')); return; }
  const g = groupSum(rows, keyFn, (x) => x.n + ' шт.'), rest = g.slice(OC_TOP);
  buhBars(el, rest.length > 1 ? g.slice(0, OC_TOP).concat([['Остальные', d3.sum(rest, (x) => x[1]), rest.length + ' чел. и фирм']]) : g, unit, empty, meta);
};
const ocTwo = (a, b) => { const s = document.createElement('span'), x = document.createElement('span'); s.append(a); if (b) { x.className = 'oc-sub'; x.textContent = b; s.append(x); } return s; };

// Разделы и период
const ocSync = () => {
  document.querySelectorAll('#tab-onec [data-oc]').forEach((c) => { c.hidden = c.dataset.oc !== ocSub; });
  [['#oc-nav [data-oc-sub]', 'ocSub', ocSub], ['#oc-mode [data-mode]', 'mode', ocMode], ['#oc-dir [data-dir]', 'dir', ocDir], ['#oc-ref-nav [data-ref]', 'ref', ocRef]]
    .forEach(([q, k, v]) => document.querySelectorAll(q).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[k] === v))));
};
const ocClear = () => { Object.keys(ocAll).forEach((k) => { ocAll[k] = false; }); ocOpen = null; };
const ocGo = (sub) => { ocSub = sub; ocClear(); window.kxRerender(); };
document.querySelectorAll('#oc-nav [data-oc-sub]').forEach((b) => b.addEventListener('click', () => ocGo(b.dataset.ocSub)));
document.querySelectorAll('#oc-mode [data-mode]').forEach((b) => b.addEventListener('click', () => { ocMonth = ocCur(); ocMode = b.dataset.mode; ocClear(); window.kxRerender(); }));
document.querySelectorAll('#oc-dir [data-dir]').forEach((b) => b.addEventListener('click', () => { ocDir = b.dataset.dir; ocClear(); window.kxRerender(); }));
document.querySelectorAll('#oc-ref-nav [data-ref]').forEach((b) => b.addEventListener('click', () => { ocRef = b.dataset.ref; ocClear(); window.kxRerender(); }));
document.querySelectorAll('.kx input[data-oc-find]').forEach((i) => i.addEventListener('input', () => { const f = rer['oc-' + i.dataset.ocFind]; if (f) f(); }));
const ocStep = (dir) => {
  const ms = ocMonths(), m = ocCur(); if (!m || ocMode === 'all') return null;
  if (ocMode === 'month') return ms[ms.indexOf(m) + dir] || null;
  const l = ms.filter((x) => (dir < 0 ? x.slice(0, 4) < m.slice(0, 4) : x.slice(0, 4) > m.slice(0, 4)));
  if (!l.length) return null;
  const y = (dir < 0 ? l[l.length - 1] : l[0]).slice(0, 4);
  return l.filter((x) => x.startsWith(y)).pop();
};
[['oc-prev', -1], ['oc-next', 1]].forEach(([id, dir]) => { const b = document.getElementById(id); if (b) b.addEventListener('click', () => { const m = ocStep(dir); if (m) { ocMonth = m; ocClear(); window.kxRerender(); } }); });
const ocPick = document.getElementById('oc-pick');
if (ocPick) ocPick.addEventListener('change', () => { if (/^\d{4}-\d{2}$/.test(ocPick.value)) { ocMonth = ocPick.value; ocMode = 'month'; ocClear(); window.kxRerender(); } });
live('oc-pick-fill', () => {
  ocSync();
  if (!ocPick) return;
  const m = ocCur(), opts = ocMonths().reverse().map((x) => new Option(monLabel(x), x));
  if (m && ocMode === 'year') opts.unshift(new Option(m.slice(0, 4) + ' год', m.slice(0, 4)));
  if (ocMode === 'all') opts.unshift(new Option('Всё время', 'all'));
  ocPick.replaceChildren(...opts);
  if (m) ocPick.value = ocMode === 'all' ? 'all' : ocMode === 'year' ? m.slice(0, 4) : m;
  [['oc-prev', -1], ['oc-next', 1]].forEach(([id, dir]) => { const b = document.getElementById(id); if (b) b.disabled = !ocStep(dir); });
});
live('oc-period', (el) => { el.textContent = ocLabel(); });
live('oc-status', (el) => {
  const d = dash.data('onec');
  if (d.status !== 'ok') { el.textContent = d.status === 'error' ? 'Не удалось загрузить данные 1С.' : 'Загрузка…'; return; }
  const t = ['money', 'postings', 'counterparties'].flatMap((k) => (d.data[k] || []).map((r) => r.loaded_at)).filter(Boolean).sort().pop();
  el.textContent = t ? 'Данные 1С на ' + stamp2(t) + '. Только просмотр: в 1С отсюда ничего не меняется.' : 'Данные из 1С ещё не загружались.';
});

live('oc-kpi', (el) => {
  if (!ocData('money')) { el.replaceChildren(); return; }
  const m = ocKgs(ocIn(ocDocs('money'))).filter((r) => r.place === 'bank'), i = m.filter((r) => r.direction === 'in'), o = m.filter((r) => r.direction === 'out');
  const mv = sumOf(o.filter(ocMove)), buy = ocKgs(ocIn(ocDocs('purchases'))), acc = ocIn(ocData('payroll')).filter((r) => r.kind === 'accrual');
  const docs = (n) => buhPl(n, ['документ', 'документа', 'документов']);
  ocKpis(el, [
    ['green', 'up', 'Поступило в банк, сом', fmt(sumOf(i)), [docs(i.length)], 'money'],
    ['orange', 'down', 'Списано с банка, сом', fmt(sumOf(o)), [docs(o.length), mv ? 'из них между своими счетами: ' + fmt(mv) : ''], 'money'],
    ['blue', 'basket', 'Закупки, сом', fmt(sumOf(buy)), [docs(buy.length)], 'buy'],
    ['violet', 'users', 'Начислена зарплата, сом', acc.length ? fmt(sumOf(acc)) : '—', [acc.length ? buhPl(new Set(acc.map((r) => r.person_id)).size, ['сотрудник', 'сотрудника', 'сотрудников']) : 'Нет начислений за период'], 'pay']
  ]);
});

// Банк и касса
live('oc-acc', (el) => {
  const m = new Map(), rows = ocKgs(ocIn(ocDocs('money'))), mir = ocMirror();
  rows.forEach((r) => { const k = r.place === 'cash' ? r.account || 'Касса' : ocAcc(r.account); const g = m.get(k) || {id: k, name: k, cash: r.place === 'cash', in: 0, out: 0}; g[r.direction] += +r.amount; m.set(k, g); });
  const l = [...m.values()].sort((a, b) => a.cash - b.cash || b.in + b.out - a.in - a.out);
  ocTable(el, 'acc', l, [
    {h: 'Счёт', v: (r) => buhTag(r.name, r.cash ? ['cash', 'green'] : ['card', 'blue'])},
    {h: 'Поступило', v: (r) => r.in, kind: 'num'}, {h: 'Списано', v: (r) => r.out, kind: 'num'}
  ], {empty: 'За этот период платежей в 1С нет.'});
  const x = rows.filter((r) => mir.has(r.id));
  if (x.length) {
    const p = document.createElement('p'); p.className = 'sub stale oc-note';
    const s = (d) => sumOf(x.filter((r) => r.direction === d));
    p.textContent = 'Проверьте у бухгалтера: через кассу одной суммой прошли деньги, которые пришли и ушли целиком (приход ' + fmt(s('in')) + ', расход ' + fmt(s('out')) + ' сом). В графиках ниже эти суммы не учтены.';
    el.append(p);
  }
});
const ocSpent = () => { const mir = ocMirror(); return ocKgs(ocIn(ocDocs('money'))).filter((r) => r.direction === 'out' && !mir.has(r.id)); };
const OC_OPS = [[/налог/i, 'bank', 'violet'], [/поставщик/i, 'basket', 'orange'], [/подотчет/i, 'user', 'sky'], [/займ/i, 'safe', 'amber'], [/возврат/i, 'undo', 'red'], [/перевод/i, 'card', 'grey'], [/ордер/i, 'card', 'blue']];
live('oc-ops', (el) => ocBars(el, ocSpent(), ocOp, 'списаний', 'За этот период списаний нет.', (n) => { const x = OC_OPS.find((y) => y[0].test(n)); return x ? [x[1], x[2]] : ['dots', 'grey']; }));
live('oc-who', (el) => ocBars(el, ocSpent().filter((r) => !ocMove(r)), ocWho, 'списаний', 'За этот период списаний нет.', (n, i) => (n === 'Остальные' || n === 'Не указан' ? ['dots', 'grey'] : [null, BUH_ACC_C[i % BUH_ACC_C.length]])));
live('oc-money', (el) => ocTable(el, 'money', ocIn(ocDocs('money')).filter((r) => !ocDir || r.direction === ocDir).sort(ocNew), [
  {h: 'День', v: (r) => ocDay(r.date)},
  {h: 'Кто или кому', v: (r) => ocTwo(ocWho(r), ocOp(r))},
  {h: 'Счёт', v: (r) => (r.place === 'cash' ? buhTag(r.account || 'Касса', ['cash', 'green']) : buhTag(ocAcc(r.account), ['card', 'blue']))},
  {h: 'Направление', v: (r) => { const s = document.createElement('span'); s.className = 'pill ' + (r.direction === 'in' ? 'ok' : 'warn'); s.textContent = r.direction === 'in' ? 'Поступление' : 'Списание'; return s; }},
  {h: 'Сумма, сом', v: (r) => r.amount, kind: 'num', amt: true},
  {h: 'Назначение', v: (r) => r.purpose || r.comment || '', kind: 'wide'}
], {empty: 'За этот период документов нет.', amount: (r) => r.amount, hay: (r) => [ocDay(r.date), ocWho(r), ocOp(r), r.account, ocAcc(r.account), r.amount, r.purpose, r.comment, r.number].join(' ')}));

// Закупки
const ocLines = () => { const m = new Map(); (ocData('purchase_lines') || []).forEach((l) => { if (!m.has(l.purchase_id)) m.set(l.purchase_id, []); m.get(l.purchase_id).push(l); }); m.forEach((l) => l.sort((a, b) => a.line_no - b.line_no)); return m; };
live('oc-sup', (el) => ocBars(el, ocKgs(ocIn(ocDocs('purchases'))), (r) => r.counterparty || 'Не указан', 'закупок', 'За этот период поступлений товаров в 1С нет.', (n, i) => [null, BUH_ACC_C[i % BUH_ACC_C.length]]));
live('oc-buy', (el) => {
  const m = ocLines(), of = (r) => m.get(r.id) || [];
  ocTable(el, 'buy', ocIn(ocDocs('purchases')).sort(ocNew), [
    {h: 'День', v: (r) => ocDay(r.date)},
    {h: 'Поставщик', v: (r) => ocTwo(r.counterparty || 'Не указан', r.contract)},
    {h: 'Состав', v: (r) => { const l = of(r); return l.length ? ocTwo(l[0].item || '—', l.length > 1 ? 'и ещё ' + (l.length - 1) : '') : '—'; }, kind: 'wide'},
    {h: 'Склад', v: (r) => r.warehouse || ''},
    {h: 'Сумма, сом', v: (r) => r.amount, kind: 'num', amt: true}
  ], {
    empty: 'За этот период поступлений товаров в 1С нет.', amount: (r) => r.amount, total: true,
    hay: (r) => [ocDay(r.date), r.counterparty, r.contract, r.warehouse, r.amount, r.number].concat(of(r).map((l) => l.item)).join(' '),
    more: (r) => {
      const ul = document.createElement('ul'); ul.className = 'ax-ops';
      of(r).forEach((l) => {
        const li = document.createElement('li'), n = document.createElement('span'), t = document.createElement('span'), b = document.createElement('b');
        n.className = 'ax-n'; n.textContent = l.line_no;
        t.append(ocTwo(l.item || '—', l.quantity ? f1(l.quantity).replace(/,0$/, '') + ' × ' + fmt(l.price) + ' сом' : '')); b.textContent = fmt(l.total);
        li.append(n, t, b); ul.append(li);
      });
      return ul;
    }
  });
});
live('oc-adv', (el) => ocTable(el, 'adv', ocIn(ocDocs('advance_reports')).sort(ocNew), [
  {h: 'День', v: (r) => ocDay(r.date)}, {h: 'Сотрудник', v: (r) => r.person || 'Не указан'}, {h: 'Номер', v: (r) => r.number}, {h: 'Сумма, сом', v: (r) => r.amount, kind: 'num', amt: true}
], {empty: 'За этот период авансовых отчётов нет.', amount: (r) => r.amount, total: true}));

// Зарплата: из начисленного удерживаются ПФР, ГНПФР и подоходный (ПН); остальные взносы платит работодатель
const OC_HELD = ['ПФР', 'ГНПФР', 'ПН'];
const ocPay = () => ocIn(ocData('payroll') || []);
const ocHeld = (rows) => rows.filter((r) => r.kind === 'tax' && OC_HELD.includes(r.name));
live('oc-pay-sub', (el) => {
  const p = ocPay(), last = (ocData('payroll') || []).map(ocMon).sort().pop();
  el.replaceChildren();
  if (!ocData('payroll')) return;
  if (p.length) { el.textContent = 'Начисления ' + ocLabel() + '. Ставка — оклад за месяц или сумма за выход.'; return; }
  el.append('В 1С нет начислений ' + ocLabel() + '. Ниже — сотрудники и их ставки. ');
  if (last) { const b = document.createElement('button'); b.type = 'button'; b.className = 'link noprint'; b.textContent = 'Показать последние: ' + monLabel(last); b.onclick = () => { ocMonth = last; ocMode = 'month'; ocClear(); window.kxRerender(); }; el.append(b); }
});
live('oc-pay-kpi', (el) => {
  const p = ocPay(); el.hidden = !p.length; if (!p.length) { el.replaceChildren(); return; }
  const tax = p.filter((r) => r.kind === 'tax');
  ocKpis(el, [
    ['violet', 'users', 'Начислено, сом', fmt(sumOf(p.filter((r) => r.kind === 'accrual'))), []],
    ['orange', 'down', 'Удержано, сом', fmt(sumOf(ocHeld(p))), ['ПФР, ГНПФР и подоходный']],
    ['green', 'cash', 'К выплате, сом', fmt(sumOf(p.filter((r) => r.kind === 'payout'))), ['По ведомости']],
    ['blue', 'bank', 'Взносы отеля, сом', fmt(sumOf(tax) - sumOf(ocHeld(p))), ['Сверх начисленной зарплаты']]
  ]);
});
live('oc-pay', (el) => {
  const p = ocPay(), m = new Map();
  (ocData('employees') || []).forEach((e) => m.set(e.id, {id: e.id, name: e.name, position: e.position, salary: e.salary, type: e.salary_type, rows: []}));
  p.forEach((r) => { if (!m.has(r.person_id)) m.set(r.person_id, {id: r.person_id, name: r.person, position: '', salary: null, rows: []}); m.get(r.person_id).rows.push(r); });
  const cols = [{h: 'Сотрудник', v: (r) => r.name}, {h: 'Должность', v: (r) => r.position || ''}, {h: 'Ставка в 1С', v: (r) => (r.salary == null ? '' : ocTwo(fmt(r.salary) + ' сом', /^оклад/i.test(r.type || '') ? 'оклад за месяц' : r.type))}];
  if (p.length) cols.push(
    {h: 'Начислено', v: (r) => sumOf(r.rows.filter((x) => x.kind === 'accrual')), kind: 'num'},
    {h: 'Удержано', v: (r) => sumOf(ocHeld(r.rows)), kind: 'num'},
    {h: 'К выплате', v: (r) => sumOf(r.rows.filter((x) => x.kind === 'payout')), kind: 'num'});
  ocTable(el, 'pay', [...m.values()].sort(ocCmp), cols, {empty: 'Сотрудников в 1С нет.', total: !!p.length, hay: (r) => [r.name, r.position].join(' ')});
});

// Проводки
const ocPosts = () => ocIn(ocData('postings') || []).filter((r) => r.active);
live('oc-turn', (el) => {
  const m = new Map(), add = (c, n, k, v) => { if (!c) return; const g = m.get(c) || {id: c, name: n, dt: 0, kt: 0}; g[k] += +v || 0; m.set(c, g); };
  ocPosts().forEach((r) => { add(r.debit, r.debit_name, 'dt', r.amount); add(r.credit, r.credit_name, 'kt', r.amount); });
  ocTable(el, 'turn', [...m.values()].sort((a, b) => (a.id < b.id ? -1 : 1)), [
    {h: 'Счёт', v: (r) => ocTwo(r.id, r.name)}, {h: 'Дебет, сом', v: (r) => r.dt, kind: 'num'}, {h: 'Кредит, сом', v: (r) => r.kt, kind: 'num'}
  ], {empty: 'За этот период проводок нет.', total: true});
});
live('oc-post', (el) => {
  const side = (r, s) => ocTwo((r[s] || '—') + ' ' + (r[s + '_name'] || ''), [1, 2, 3].map((n) => r[s + '_sub' + n]).filter(Boolean).join(' · '));
  ocTable(el, 'post', ocPosts().sort((a, b) => ocNew(a, b) || a.line_no - b.line_no), [
    {h: 'День', v: (r) => ocDay(r.date)}, {h: 'Дебет', v: (r) => side(r, 'debit'), kind: 'wide'}, {h: 'Кредит', v: (r) => side(r, 'credit'), kind: 'wide'},
    {h: 'Сумма, сом', v: (r) => r.amount, kind: 'num', amt: true}, {h: 'Документ', v: (r) => ocTwo(r.content || r.doc || '', r.content ? r.doc : ''), kind: 'wide'}
  ], {empty: 'За этот период проводок нет.', amount: (r) => r.amount,
    hay: (r) => [ocDay(r.date), r.debit, r.debit_name, r.credit, r.credit_name, r.amount, r.content, r.doc, r.debit_sub1, r.debit_sub2, r.credit_sub1, r.credit_sub2].join(' ')});
});

// Справочники
const OC_REF = {
  counterparties: [{h: 'Название', v: (r) => r.name}, {h: 'Вид', v: (r) => r.kind}, {h: 'ИНН', v: (r) => r.inn}, {h: 'Группа', v: (r) => r.parent}],
  contracts: [{h: 'Договор', v: (r) => r.name}, {h: 'Контрагент', v: (r) => r.counterparty}, {h: 'Вид', v: (r) => r.kind}, {h: 'Валюта', v: (r) => r.currency}],
  items: [{h: 'Название', v: (r) => r.name}, {h: 'Группа', v: (r) => r.parent}, {h: 'Единица', v: (r) => r.unit}, {h: 'Артикул', v: (r) => r.article}],
  fixed_assets: [{h: 'Название', v: (r) => r.name}, {h: 'Код', v: (r) => r.code}, {h: 'Группа', v: (r) => r.parent}, {h: 'Заводской номер', v: (r) => r.serial_no}]
};
live('oc-ref', (el) => ocTable(el, 'ref', (ocData(ocRef) || []).filter((r) => !r.is_folder && !r.deleted).sort(ocCmp), OC_REF[ocRef],
  {empty: 'В этом справочнике пусто.', hay: (r) => [r.name, r.full_name, r.code, r.inn, r.article, r.counterparty, r.parent].join(' ')}));

// Excel за выбранный период
{ const bx = document.getElementById('oc-xlsx'); if (bx) bx.onclick = () => {
  if (!ocData('money') || !window.kxXlsx) return;
  const old = (a, b) => -ocNew(a, b), m = ocLines(), num = (v) => (v == null ? '' : +v);
  const money = [['День', 'Номер', 'Направление', 'Счёт', 'Кто или кому', 'Операция', 'Сумма', 'Валюта', 'Назначение']]
    .concat(ocIn(ocDocs('money')).sort(old).map((r) => [ocDay(r.date), r.number || '', r.direction === 'in' ? 'Поступление' : 'Списание', r.account || '', ocWho(r), ocOp(r), num(r.amount), r.currency || '', r.purpose || r.comment || '']));
  const buy = [['День', 'Номер', 'Поставщик', 'Товар', 'Количество', 'Цена', 'Всего, сом']]
    .concat(ocIn(ocDocs('purchases')).sort(old).flatMap((r) => (m.get(r.id) || []).map((l) => [ocDay(r.date), r.number || '', r.counterparty || '', l.item || '', num(l.quantity), num(l.price), num(l.total)])));
  const pay = [['Месяц', 'Сотрудник', 'Вид', 'Название', 'Сумма, сом']]
    .concat(ocPay().map((r) => [monLabel(ocMon(r)), r.person || '', {accrual: 'Начисление', tax: 'Налоги и взносы', payout: 'Выплата'}[r.kind], r.name || '', num(r.amount)]));
  const post = [['День', 'Дебет', 'Название', 'Кредит', 'Название', 'Сумма, сом', 'Содержание', 'Документ']]
    .concat(ocPosts().sort(old).map((r) => [ocDay(r.date), r.debit || '', r.debit_name || '', r.credit || '', r.credit_name || '', num(r.amount), r.content || '', r.doc || '']));
  window.kxDownload(window.kxXlsx([{name: 'Банк и касса', rows: money, widths: [12, 14, 14, 40, 32, 26, 14, 8, 50]}, {name: 'Закупки', rows: buy, widths: [12, 14, 32, 40, 12, 12, 14]},
    {name: 'Зарплата', rows: pay, widths: [16, 32, 18, 24, 14]}, {name: 'Проводки', rows: post, widths: [12, 10, 30, 10, 30, 14, 40, 50]}]), '1С K Hotel ' + ocLabel() + '.xlsx');
}; }

const SECTIONS = [['overview', 'Обзор'], ['anom', 'Нестыковки (и сверка смен)'], ['income', 'Поступления'], ['expenses', 'Расходы'], ['avans', 'Авансы и выдачи'], ['buh', 'Бухгалтерия (таблица бухгалтера)'], ['onec', '1С: банк, касса, закупки, зарплата, проводки'],
  ['zakup', 'Закуп: писать заявки и принимать покупки'], ['zakup_buy', 'Закуп: закупщик (покупать, чеки, подотчёт)'], ['zakup_ctrl', 'Закуп: контроль (все суммы, выдача денег, «можно / не покупать»)'],
  ['week', 'Аналитика: неделя'], ['analytics', 'Аналитика: прогноз и кассиры'], ['rooms', 'Номера'],
  ['tabel', 'Персонал: всё (табель, зарплата, штатное)'], ['tabel_cal', 'Персонал: только календарь смен'],
  ['tabel_past', 'Персонал: менять прошедшие смены (уже заполненные)']];
const SECT_NAME = new Map(SECTIONS);
// Отделы в календаре смен (те же группы, что window.kxDept; база проверяет по private.dept_of)
const DEPTS = [['admin', 'Администрация'], ['reception', 'Ресепшен'], ['hk', 'Housekeeping'], ['bell', 'Беллбои'], ['kitchen', 'Кухня'], ['tech', 'Техслужба и охрана'], ['other', 'Другие']];
const DEPT_NAME = new Map(DEPTS);
const deptGrid = (depts, onChange) => {
  const w = document.createElement('div'); w.className = 'acc-depts';
  const h = document.createElement('div'); h.className = 'acc-dh'; h.textContent = 'Какие отделы видит в календаре смен';
  const sm = document.createElement('small'); sm.textContent = depts.length ? '' : 'Ничего не отмечено — видит все отделы';
  h.append(sm); w.append(h);
  const grid = document.createElement('div'); grid.className = 'acc-grid acc-dgrid';
  DEPTS.forEach(([id, label]) => {
    const l = document.createElement('label'); l.className = 'chk acc-chk';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = depts.includes(id);
    cb.onchange = () => onChange(cb.checked ? depts.filter((x) => x !== id).concat(id) : depts.filter((x) => x !== id));
    const sp = document.createElement('span'); sp.textContent = label;
    l.append(cb, sp); grid.append(l);
  });
  w.append(grid);
  return w;
};
const seesTabel = (perms) => perms.includes('tabel') || perms.includes('tabel_cal');
const deptText = (d) => (d && d.length ? d.map((x) => DEPT_NAME.get(x) || x).join(', ') : 'все отделы');
let accRows = [], accRoles = [], accDirty = new Map(), accRoleDirty = new Map();
const accState = () => {
  const n = accDirty.size + accRoleDirty.size;
  const st = document.getElementById('acc-state'), sv = document.getElementById('acc-save');
  if (sv) sv.disabled = !n;
  if (st) st.textContent = n ? 'Есть несохранённые изменения: ' + n : '';
};
const permGrid = (perms, onChange) => {
  const grid = document.createElement('div'); grid.className = 'acc-grid';
  SECTIONS.forEach(([id, label]) => {
    const l = document.createElement('label'); l.className = 'chk acc-chk';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = perms.includes(id);
    cb.onchange = () => {
      let p = perms.filter((x) => x !== id);
      if (cb.checked) { p.push(id); if (id === 'tabel') p = p.filter((x) => x !== 'tabel_cal'); if (id === 'tabel_cal') p = p.filter((x) => x !== 'tabel'); }
      onChange(p);
    };
    const sp = document.createElement('span'); sp.textContent = label;
    l.append(cb, sp); grid.append(l);
  });
  return grid;
};
const sameSet = (a, b) => JSON.stringify([...(a || [])].sort()) === JSON.stringify([...(b || [])].sort());
const roleCur = (r) => accRoleDirty.get(r.key) || {name: r.name, perms: r.perms || [], depts: r.depts || []};
const accRender = () => {
  const box = document.getElementById('acc-list'); if (!box) return;
  box.replaceChildren();
  // Роли
  const h1 = document.createElement('h3'); h1.className = 'rh acc-sec'; h1.textContent = 'Роли и их разделы'; box.append(h1);
  const p1 = document.createElement('p'); p1.className = 'sub acc-sec'; p1.textContent = 'Отметьте, что видит каждая роль. Все сотрудники с этой ролью получат одинаковый доступ.'; box.append(p1);
  accRoles.forEach((r) => {
    const cur = roleCur(r);
    const card = document.createElement('div'); card.className = 'acc-person acc-role' + (accRoleDirty.has(r.key) ? ' dirty' : '');
    const nl = document.createElement('label'); nl.className = 'acc-note';
    const ns = document.createElement('span'); ns.textContent = 'Название роли';
    const ni = document.createElement('input'); ni.type = 'text'; ni.value = cur.name;
    const setR = (name, perms, depts) => {
      if (name === r.name && sameSet(perms, r.perms) && sameSet(depts, r.depts)) accRoleDirty.delete(r.key); else accRoleDirty.set(r.key, {name, perms, depts});
      accRender(); accState();
    };
    ni.onchange = () => setR(ni.value.trim() || r.name, cur.perms, cur.depts);
    nl.append(ns, ni); card.append(nl);
    const users = accRows.filter((u) => (accDirty.get(u.email) || u).role === r.key).length;
    const cnt = document.createElement('small'); cnt.className = 'acc-cnt'; cnt.textContent = users ? 'Сотрудников с этой ролью: ' + users : 'Пока ни у кого нет этой роли';
    card.append(cnt, permGrid(cur.perms, (p) => setR(cur.name, p, cur.depts)));
    if (seesTabel(cur.perms)) card.append(deptGrid(cur.depts, (d) => setR(cur.name, cur.perms, d)));
    box.append(card);
  });
  const addR = document.createElement('div'); addR.className = 'acc-person acc-add';
  const ab = document.createElement('button'); ab.type = 'button'; ab.className = 'btn'; ab.textContent = '+ Новая роль';
  ab.onclick = async () => {
    const name = prompt('Название новой роли, например «Администратор» или «Шеф-повар»:');
    if (!name || !name.trim()) return;
    try { accRoles.push(await window.kxAccess.addRole({key: 'r' + Date.now().toString(36), name: name.trim(), perms: [], sort: accRoles.length + 1})); accRender(); } catch (e) { fail(e); }
  };
  addR.append(ab); box.append(addR);
  // Сотрудники
  const h2 = document.createElement('h3'); h2.className = 'rh acc-sec'; h2.textContent = 'Сотрудники'; box.append(h2);
  const p2 = document.createElement('p'); p2.className = 'sub acc-sec'; p2.textContent = 'Выберите роль каждому. «Своя настройка» — отметить разделы для одного человека отдельно.'; box.append(p2);
  box.append(accNewCard());
  accRows.forEach((u) => {
    const cur = accDirty.get(u.email) || {note: u.note || '', role: u.role, perms: u.perms || [], depts: u.depts || []};
    const card = document.createElement('div'); card.className = 'acc-person' + (accDirty.has(u.email) ? ' dirty' : '');
    const head = document.createElement('div'); head.className = 'acc-h';
    head.append(person(cur.note || whoLogin(u.email)));
    const lg = document.createElement('small'); lg.textContent = u.email.endsWith('@kassa.khotel') ? 'логин: ' + whoLogin(u.email) : 'вход по почте: ' + u.email;
    head.append(lg); card.append(head);
    if (u.role === 'owner') {
      const p = document.createElement('p'); p.className = 'sub'; p.textContent = 'Владелец: видит все разделы, «Доступы» и «Изменения».';
      card.append(p); box.append(card); return;
    }
    const set = (patch) => {
      const n = Object.assign({}, cur, patch);
      if (n.note === (u.note || '') && n.role === u.role && sameSet(n.perms, u.perms) && sameSet(n.depts, u.depts)) accDirty.delete(u.email); else accDirty.set(u.email, n);
      accRender(); accState();
    };
    const nl = document.createElement('label'); nl.className = 'acc-note';
    const ns = document.createElement('span'); ns.textContent = 'Имя и должность';
    const ni = document.createElement('input'); ni.type = 'text'; ni.value = cur.note; ni.placeholder = 'например, Айгуль, старшая housekeeping';
    ni.onchange = () => set({note: ni.value.trim()});
    nl.append(ns, ni); card.append(nl);
    const rl = document.createElement('label'); rl.className = 'acc-note';
    const rs = document.createElement('span'); rs.textContent = 'Роль';
    const sel = document.createElement('select'); sel.className = 'acc-sel';
    accRoles.forEach((r) => { const o = document.createElement('option'); o.value = r.key; o.textContent = roleCur(r).name; o.selected = cur.role === r.key; sel.append(o); });
    const oc = document.createElement('option'); oc.value = 'custom'; oc.textContent = 'Своя настройка'; oc.selected = cur.role === 'custom' || !accRoles.some((r) => r.key === cur.role); sel.append(oc);
    sel.onchange = () => {
      const r = accRoles.find((x) => x.key === sel.value);
      const was = accRoles.find((x) => x.key === cur.role);
      set({role: sel.value, perms: sel.value === 'custom' ? (r ? roleCur(r).perms : cur.perms.length ? cur.perms : (was ? roleCur(was).perms : [])) : cur.perms,
        depts: sel.value === 'custom' && was ? roleCur(was).depts : cur.depts});
    };
    rl.append(rs, sel); card.append(rl);
    const role = accRoles.find((r) => r.key === cur.role);
    if (cur.role === 'custom' || !role) {
      card.append(permGrid(cur.perms, (p) => set({perms: p})));
      if (seesTabel(cur.perms)) card.append(deptGrid(cur.depts, (d) => set({depts: d})));
    } else {
      const rc = roleCur(role), list = rc.perms.map((x) => SECT_NAME.get(x) || x);
      const p = document.createElement('p'); p.className = 'acc-sum';
      p.textContent = (list.length ? 'Видит: ' + list.join(', ') + '.' : 'У этой роли пока нет разделов.') + (seesTabel(rc.perms) ? ' Календарь смен: ' + deptText(rc.depts) + '.' : '');
      card.append(p);
    }
    const act = document.createElement('div'); act.className = 'acc-act';
    if (u.email.endsWith('@kassa.khotel')) {
      const pw = document.createElement('button'); pw.type = 'button'; pw.className = 'btn sm'; pw.textContent = 'Сменить пароль';
      pw.onclick = () => openPop(pw, 'Новый пароль для «' + (u.note || whoLogin(u.email)) + '»', (pp) => {
        const l = document.createElement('div'); l.className = 'pl'; l.textContent = 'Не короче 8 символов. После смены откроется окно с данными для отправки.'; pp.append(l);
        const inp = popInput(pp, {type: 'text', ok: 'Сменить'}, async (v) => {
          if (v.length < 8) { alert('Пароль должен быть не короче 8 символов.'); return; }
          closePop();
          try { await window.kxAccess.call({action: 'password', login: whoLogin(u.email), password: v}); showCreds('Пароль сменён', credsText(u.note, whoLogin(u.email), v)); } catch (e) { fail(e); }
        });
        inp.autocomplete = 'new-password';
      });
      const cpb = document.createElement('button'); cpb.type = 'button'; cpb.className = 'btn sm'; cpb.textContent = 'Скопировать вход';
      cpb.title = 'Ссылка и логин одним текстом. Пароль не хранится в открытом виде: чтобы отправить его, нажмите «Сменить пароль»';
      cpb.onclick = async () => { const ok = await copyText(credsText(u.note, whoLogin(u.email), '')); cpb.textContent = ok ? 'Скопировано ✓' : 'Не скопировалось'; setTimeout(() => { cpb.textContent = 'Скопировать вход'; }, 2000); };
      act.append(cpb, pw);
    }
    const del = document.createElement('button'); del.type = 'button'; del.className = 'link danger'; del.textContent = 'Закрыть доступ';
    del.onclick = async () => {
      if (!confirm('Закрыть доступ для «' + (u.note || whoLogin(u.email)) + '»? Войти на сайт он(а) больше не сможет. Вернуть доступ можно командой users.py.')) return;
      try { await window.kxAccess.remove(u.email); accRows = accRows.filter((x) => x.email !== u.email); accDirty.delete(u.email); accRender(); accState(); } catch (e) { fail(e); }
    };
    act.append(del); card.append(act);
    box.append(card);
  });
};
// Данные для входа одним текстом: владелец копирует и отправляет сотруднику
const siteLink = () => location.origin + location.pathname;
const credsText = (name, login, password) => ['K Hotel — отчёт' + (name ? ' для: ' + name : ''), 'Ссылка: ' + siteLink(), 'Логин: ' + login,
  ['Пароль', password || 'тот, что вам выдали (если забыли — попросите владельца сменить)'].join(': ')].join('\n');
const copyText = async (text) => {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (er) {} t.remove(); return ok;
  }
};
// Окно с готовым текстом и кнопкой «Скопировать»
const showCreds = (title, text) => {
  const d = document.createElement('dialog'); d.className = 'kx-creds';
  const h = document.createElement('h3'); h.textContent = title;
  const ta = document.createElement('textarea'); ta.readOnly = true; ta.value = text; ta.rows = text.split('\n').length;
  const hint = document.createElement('p'); hint.className = 'sub'; hint.textContent = 'Скопируйте и отправьте сотруднику. Пароль хранится только в зашифрованном виде: после закрытия окна его будет не увидеть, только сменить.';
  const act = document.createElement('div'); act.className = 'acc-act';
  const cp = document.createElement('button'); cp.type = 'button'; cp.className = 'btn primary'; cp.textContent = 'Скопировать';
  cp.onclick = async () => { const ok = await copyText(text); cp.textContent = ok ? 'Скопировано ✓' : 'Выделите текст и скопируйте'; if (!ok) ta.select(); };
  const cl = document.createElement('button'); cl.type = 'button'; cl.className = 'btn'; cl.textContent = 'Закрыть';
  cl.onclick = () => { d.close(); d.remove(); };
  act.append(cp, cl); d.append(h, ta, hint, act);
  (document.getElementById('app') || document.body).append(d); d.showModal(); ta.style.height = ta.scrollHeight + 2 + 'px';
};
// Новый сотрудник: имя, логин, пароль, роль
let accNewOpen = false;
const accNewCard = () => {
  const card = document.createElement('div'); card.className = 'acc-person acc-new';
  if (!accNewOpen) {
    card.classList.add('acc-add');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn primary'; b.textContent = '+ Добавить сотрудника';
    b.onclick = () => { accNewOpen = true; accRender(); const f = document.querySelector('.acc-new input'); if (f) f.focus(); };
    card.append(b); return card;
  }
  const f = document.createElement('form'); f.className = 'acc-form'; f.autocomplete = 'off';
  const field = (label, el, hint) => { const l = document.createElement('label'); l.className = 'acc-note'; const sp = document.createElement('span'); sp.textContent = label; l.append(sp, el); if (hint) { const sm = document.createElement('small'); sm.textContent = hint; l.append(sm); } f.append(l); return el; };
  const inp = (type, ph) => { const i = document.createElement('input'); i.type = type; i.placeholder = ph || ''; i.required = true; return i; };
  const h = document.createElement('div'); h.className = 'ph'; h.textContent = 'Новый сотрудник'; f.append(h);
  const nm = field('Имя и должность', inp('text', 'например, Айгуль, старшая горничная'));
  const lg = field('Логин для входа', inp('text', 'например, aigul'), 'Латинские буквы и цифры, 3–32 символа');
  lg.autocapitalize = 'none'; lg.spellcheck = false;
  const pw = field('Пароль', inp('text', 'не короче 8 символов'), 'Пароль виден, пока вы его вводите. После создания откроется окно: ссылка, логин и пароль одним текстом для отправки сотруднику');
  pw.autocomplete = 'new-password'; pw.minLength = 8;
  const sel = document.createElement('select'); sel.className = 'acc-sel';
  accRoles.forEach((r, i) => { const o = document.createElement('option'); o.value = r.key; o.textContent = roleCur(r).name; if (r.key === 'reception' || (!accRoles.some((x) => x.key === 'reception') && i === 0)) o.selected = true; sel.append(o); });
  const oc = document.createElement('option'); oc.value = 'custom'; oc.textContent = 'Своя настройка'; sel.append(oc);
  field('Роль', sel);
  const act = document.createElement('div'); act.className = 'acc-act';
  const ok = document.createElement('button'); ok.type = 'submit'; ok.className = 'btn primary'; ok.textContent = 'Создать';
  const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn'; cancel.textContent = 'Отмена';
  cancel.onclick = () => { accNewOpen = false; accRender(); };
  act.append(ok, cancel); f.append(act);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const login = lg.value.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(login)) { alert('Логин: 3–32 символа, латинские буквы, цифры, точка, дефис или подчёркивание.'); return; }
    if (pw.value.length < 8) { alert('Пароль должен быть не короче 8 символов.'); return; }
    ok.disabled = true; ok.textContent = 'Создаём…';
    try {
      const pass = pw.value;
      await window.kxAccess.call({action: 'create', login, password: pass, note: nm.value.trim(), role: sel.value});
      pw.value = ''; accNewOpen = false;
      await accLoad();
      showCreds('Логин «' + login + '» создан', credsText(nm.value.trim(), login, pass));
    } catch (err) { fail(err); ok.disabled = false; ok.textContent = 'Создать'; }
  };
  card.append(f);
  return card;
};
const accLoad = async () => {
  if (!window.kxAccess) return;
  try { [accRows, accRoles] = await Promise.all([window.kxAccess.list(), window.kxAccess.roles()]); } catch (e) { fail(e); }
  accDirty = new Map(); accRoleDirty = new Map(); accRender(); accState();
};
window.kxAccessOpen = () => { if (window.kxRole === 'owner') accLoad(); };
const accSave = document.getElementById('acc-save');
if (accSave) accSave.onclick = async () => {
  accSave.disabled = true;
  const st = document.getElementById('acc-state'); if (st) st.textContent = 'Сохраняем…';
  try {
    for (const [key, v] of accRoleDirty) {
      const row = await window.kxAccess.saveRole(key, {name: v.name, perms: v.perms, depts: v.depts || []});
      accRoles = accRoles.map((x) => (x.key === key ? row : x));
    }
    for (const [email, v] of accDirty) {
      const row = await window.kxAccess.save(email, {note: v.note || null, role: v.role, perms: v.perms, depts: v.depts || []});
      accRows = accRows.map((x) => (x.email === email ? row : x));
    }
    accDirty = new Map(); accRoleDirty = new Map(); accRender(); accState();
    if (st) { st.textContent = 'Сохранено'; setTimeout(() => { if (!accDirty.size && !accRoleDirty.size) st.textContent = ''; }, 3000); }
  } catch (e) { fail(e); accState(); }
};
window.addEventListener('beforeunload', (e) => { if (accDirty.size || accRoleDirty.size) { e.preventDefault(); e.returnValue = ''; } });

// Вкладка «Авансы и выдачи»
dash.draw('avans-rows', (tb) => {
  const rows = rowsOf(tb, 'avans');
  if (!rows) return;
  if (!rows.length) { const tr = document.createElement('tr'); td(tr, 'За этот период авансов не было.', 'ok').colSpan = 4; tb.append(tr); return; }
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.name;
    if (r.name === 'Итого') tr.className = 'total';
    td(tr, r.name, 'lbl'); td(tr, r.count, 'num'); td(tr, r.amount, 'num'); td(tr, r.last);
    tb.append(tr);
  });
});

dash.draw('avlist-rows', (tb) => {
  tb.replaceChildren();
  const list = opsInPeriod((r) => r.kind === 'Расход' && r.category === 'Авансы и выдачи');
  if (!list) return;
  if (!list.length) { const tr = document.createElement('tr'); td(tr, 'За этот период авансов не было.', 'ok').colSpan = 5; tb.append(tr); return; }
  list.forEach((r) => opRow(tb, r, [[r.day + ', ' + WD[new Date(r.date + 'T00:00:00Z').getUTCDay()]], [r.shift], [window.kxPerson(r)], [r.amount_kgs, 'amt'], [r.note]]));
  applySearch(tb);
});

dash.draw('inc-total', (el) => setNum(el, 'incsum', 'total', fmt));
dash.draw('inc-count', (el) => setNum(el, 'incsum', 'count', fmt));
dash.draw('inc-fx', (el) => {
  const d = dash.data('incsum'), r = d.status === 'ok' ? d.data[0] : null, l = r ? fxList(r) : [];
  el.textContent = l.length ? 'сом, из них валютой ' + l.join(', ') : 'сом';
});
dash.draw('inc-avg', (el) => setNum(el, 'incsum', 'avg', fmt));
dash.draw('inc-last', (el) => {
  const d = dash.data('incsum');
  const r = d.status === 'ok' ? d.data[0] : null;
  el.textContent = r && r.last ? 'последний раз ' + r.last : '';
});

dash.draw('inclist-rows', (tb) => {
  tb.replaceChildren();
  const list = opsInPeriod((r) => r.kind === 'Расход' && r.category === 'Инкассация');
  const sh = dash.data('shifts');
  if (!list) return;
  if (!list.length) { const tr = document.createElement('tr'); td(tr, 'За этот период наличные из кассы не сдавали.', 'ok').colSpan = 6; tb.append(tr); return; }
  const who = new Map(sh.status === 'ok' ? sh.data.map((x) => [x.sheet, x.handed_by]) : []);
  list.forEach((r) => opRow(tb, r, [[r.day + ', ' + WD[new Date(r.date + 'T00:00:00Z').getUTCDay()]], [r.shift], [who.get(r.sheet) || ''], [r.amount, 'amt'], [r.currency], [r.note]]));
});

// Вкладка «Неделя»
dash.draw('week-label', (el) => {
  const w = dash.data('week'), d = dash.data('daily');
  const ok = w.status === 'ok' && w.data.length && d.status === 'ok';
  el.textContent = ok ? w.data[0].day + ' – ' + w.data[6].day + '.' + w.data[6].date.slice(0, 4) : '—';
  const dates = d.status === 'ok' ? d.data.map((r) => r.date) : [];
  const first = ok ? w.data[0].date : null, lastD = ok ? w.data[6].date : null;
  document.querySelectorAll('.kx [data-week="prev"]').forEach((b) => { b.disabled = !ok || !dates.some((x) => x < first); });
  document.querySelectorAll('.kx [data-week="next"]').forEach((b) => { b.disabled = !ok || !dates.some((x) => x > lastD); });
  document.querySelectorAll('.kx [data-week="last"]').forEach((b) => { b.disabled = !ok || !dates.length || dates[dates.length - 1] <= lastD; });
});

dash.draw('wh', (el) => {
  const w = dash.data('week');
  const i = +el.dataset.i;
  const r = w.status === 'ok' ? w.data[i] : null;
  el.textContent = r ? r.wd + '\n' + r.day : '—';
  if (el.parentElement) el.parentElement.classList.toggle('off', !!r && !r.has);
});

// Полоса дней недели
dash.draw('weekstrip', (el) => {
  const w = dash.data('week');
  if (w.status !== 'ok') { el.textContent = failText(w); return; }
  el.replaceChildren();
  const last = w.data.slice().reverse().find((r) => r.has);
  const max = d3.max(w.data, (r) => r.income) || 1;
  w.data.forEach((r, i) => {
    const b = document.createElement('button'); b.type = 'button';
    b.className = 'day' + (last && r.date === last.date ? ' on' : '');
    b.disabled = !r.has;
    const wd = document.createElement('span'); wd.className = 'wd'; wd.textContent = r.wd;
    const dt = document.createElement('span'); dt.className = 'dt'; dt.textContent = r.day;
    const inn = document.createElement('span'); inn.className = 'in';
    const out = document.createElement('span'); out.className = 'out';
    const bar = document.createElement('span'); bar.className = 'bar';
    if (r.has) {
      const v = document.createElement('span'); v.textContent = fmt(r.income);
      v.dataset.source = 'week'; v.dataset.field = 'income'; v.dataset.row = String(i);
      inn.append(v);
      out.textContent = r.expense ? 'расход ' + fmt(r.expense) : 'без расходов';
      const f = document.createElement('span'); f.style.width = Math.max(2, r.income / max * 100) + '%'; bar.append(f);
      b.setAttribute('aria-label', r.wd + ' ' + r.day + ': поступило ' + fmt(r.income) + ' сом');
      b.onclick = () => { dash.setParams({day: r.date}); window.kxShowTab('overview'); };
    } else {
      inn.textContent = 'нет данных';
    }
    b.append(wd, dt, inn, out, bar);
    el.append(b);
  });
});

const weekNum = (el, id, key, keyVal) => {
  const d = dash.data(id);
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  const r = d.status === 'ok' ? d.data.find((x) => x[key] === keyVal) : null;
  el.textContent = r && r.total != null ? fmt(r.total) : '—';
};
dash.draw('wk-in', (el) => weekNum(el, 'weekin', 'source', 'Итого поступлений'));
dash.draw('wk-out', (el) => weekNum(el, 'weekout', 'category', 'Итого расходов'));
dash.draw('wk-close', (el) => weekNum(el, 'weekout', 'category', 'Наличные в кассе на конец дня'));

live('weekchart', (el) => {
  const w = dash.data('week');
  if (w.status !== 'ok') { el.textContent = failText(w); return; }
  barChart(el, w.data.map((r) => ({key: r.date, label: r.wd + ' ' + r.day, title: r.wd + ', ' + r.day + '.' + r.date.slice(0, 4),
    cash: r.cash, card: r.card, income: r.income, expense: r.expense, close: r.close, on: r.has, one: false, empty: !r.has})),
    (r) => { if (r.empty) return; dash.setParams({day: r.key}); window.kxShowTab('overview'); });
});

const weekRows = (tb, id, key, totalName, asideNames) => {
  const rows = rowsOf(tb, id);
  if (!rows) return;
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r[key];
    if (r[key] === totalName) tr.className = 'total';
    else if (asideNames.includes(r[key])) tr.className = 'aside';
    const lbl = r[key] === 'Не указан' ? 'Банк не указан' : r[key] === 'Наличные' ? 'Наличные в кассу' : r[key];
    if (BANK[r[key]]) tdNode(tr, chip(lbl, bankColor(r[key]), BANK[r[key]][1]), 'lbl'); else td(tr, lbl, 'lbl');
    [0, 1, 2, 3, 4, 5, 6].forEach((i) => td(tr, r['d' + i], 'num'));
    td(tr, r.total, 'num');
    tb.append(tr);
  });
};
dash.draw('weekin-rows', (tb) => weekRows(tb, 'weekin', 'source', 'Итого поступлений', Object.keys(window.KX_FX).map((c) => window.KX_FX[c][1] + ', ' + c + ' (не в итоге)')));
dash.draw('weekout-rows', (tb) => weekRows(tb, 'weekout', 'category', 'Итого расходов', ['Размен, сдача, инкассация (не в итоге)', 'Наличные в кассе на конец дня']));
// Неделя против прошлой
dash.draw('wk-cmp', (el) => {
  const d = dash.data('weektot');
  const r = d.status === 'ok' ? d.data[0] : null;
  el.replaceChildren();
  if (!r || !r.days || !r.prev_days || !r.prev_income) return;
  const p = Math.round((r.income - r.prev_income) / r.prev_income * 100);
  if (p === 0) { el.textContent = ' Поступления такие же, как в те же дни неделей раньше.'; return; }
  const b = document.createElement('b'); b.textContent = Math.abs(p) + '%';
  b.style.color = p > 0 ? 'var(--green)' : 'var(--red)';
  el.append(document.createTextNode(' Это на '), b, document.createTextNode((p > 0 ? ' больше' : ' меньше') + ', чем в те же дни неделей раньше.'));
});

// Настройки, которые меняются без перезагрузки
const settings = () => {
  let st = {};
  try { st = JSON.parse(localStorage.getItem('kx-settings') || '{}') || {}; } catch (e) {}
  return {cash_limit: st.cash_limit != null ? +st.cash_limit : 50000, budgets: st.budgets || {}};
};
const linkBtn = (text) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.textContent = text;
  b.onclick = () => window.kxGoSettings();
  return b;
};

// Пора инкассировать
live('incasso', (el) => {
  const d = dash.data('daily');
  const lim = settings().cash_limit;
  el.replaceChildren();
  const r = d.status === 'ok' && d.data.length ? d.data[d.data.length - 1] : null;
  if (!r || !lim || r.close <= lim) { el.hidden = true; return; }
  el.hidden = false;
  const ic = document.createElement('span'); ic.className = 'ic'; ic.append(svgIcon('alert'));
  const p = document.createElement('p');
  const v = document.createElement('b'); v.textContent = fmt(r.close) + ' сом';
  v.dataset.source = 'daily'; v.dataset.field = 'close'; v.dataset.row = String(d.data.length - 1);
  const t = document.createElement('strong'); t.textContent = 'Пора сдать наличные. ';
  p.append(t, document.createTextNode('В кассе '), v, document.createTextNode(' на конец ' + r.day + ', это больше порога ' + fmt(lim) + ' сом.'));
  el.append(ic, p, linkBtn('Изменить порог'));
});

// Лимиты расходов на месяц
live('budget', (el) => {
  const d = dash.data('expmonth');
  if (d.status !== 'ok') { el.textContent = failText(d); return; }
  el.replaceChildren();
  const b = settings().budgets;
  d.data.forEach((r, i) => {
    const lim = +b[r.category] || 0;
    if (!lim && !r.spent) return;
    const [ic, c0] = CAT[r.category] || CAT['Хозрасходы'];
    const ratio = lim ? r.spent / lim : 0, fr = lim ? r.forecast / lim : 0;
    const c = !lim ? 'var(--grey)' : ratio > 1 ? 'var(--red)' : (ratio > 0.8 || fr > 1) ? 'var(--orange)' : 'var(--green)';
    const row = document.createElement('div'); row.className = 'pr';
    const tile = document.createElement('span'); tile.className = 'tile'; tile.style.color = c0;
    tile.style.background = 'color-mix(in srgb, ' + c0 + ' 14%, transparent)'; tile.append(svgIcon(ic));
    const body = document.createElement('div');
    const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = r.category;
    const tr = document.createElement('div'); tr.className = 'track';
    const f = document.createElement('div'); f.className = 'fill'; f.style.background = c;
    f.style.width = lim ? Math.max(2, Math.min(100, ratio * 100)) + '%' : '0';
    tr.append(f); body.append(nm, tr);
    const amt = document.createElement('div'); amt.className = 'amt';
    const v = document.createElement('span'); v.textContent = fmt(r.spent);
    v.dataset.source = 'expmonth'; v.dataset.field = 'spent'; v.dataset.row = String(i);
    amt.append(v);
    if (lim) amt.append(document.createTextNode(' из ' + fmt(lim)));
    const sm = document.createElement('small');
    if (!lim) sm.textContent = 'лимит не задан';
    else if (ratio > 1) { sm.textContent = 'превышен на ' + fmt(r.spent - lim); sm.style.color = 'var(--red)'; }
    else if (fr > 1) { sm.textContent = pct(ratio) + ' · к концу месяца ~' + short(r.forecast); sm.style.color = 'var(--orange)'; }
    else sm.textContent = pct(ratio) + ' лимита';
    amt.append(sm);
    row.append(tile, body, amt); el.append(row);
  });
  if (!el.children.length) { const p = document.createElement('p'); p.className = 'empty-msg'; p.textContent = 'В этом месяце расходов пока нет.'; el.append(p); }
});

// Прогноз на месяц
dash.draw('fc-month', (el) => {
  const d = dash.data('forecast');
  el.textContent = d.status === 'ok' && d.data[0] ? d.data[0].name : '—';
});
dash.draw('fc-sub', (el) => {
  const d = dash.data('forecast');
  const r = d.status === 'ok' ? d.data[0] : null;
  if (!r) { el.textContent = d.status === 'ok' ? 'Нет данных за этот месяц.' : failText(d); return; }
  el.textContent = r.done ? 'Месяц закончился: показаны фактические итоги.'
    : 'Средний день из ' + r.days + ' дн. с данными × ' + r.left + ' дн. до конца месяца.' + (r.days < 7 ? ' Данных пока мало, прогноз приблизительный.' : '');
});
[['fc-avg', 'avg_income'], ['fc-inc', 'f_income'], ['fc-exp', 'f_expense']].forEach(([n, fld]) => dash.draw(n, (el) => setNum(el, 'forecast', fld, fmt)));

live('fcchart', (el) => {
  const f = dash.data('forecast'), d = dash.data('daily');
  if (f.status !== 'ok' || d.status !== 'ok') { el.textContent = failText(f.status !== 'ok' ? f : d); return; }
  el.replaceChildren();
  const r = f.data[0];
  if (!r) { el.textContent = 'Нет данных за этот месяц.'; return; }
  let ci = 0, ce = 0;
  const act = d.data.filter((x) => x.month === r.month).map((x) => { ci += x.income; ce += x.expense; return {dom: +x.date.slice(8, 10), inc: ci, exp: ce, day: x.day}; });
  const last = act[act.length - 1];
  const W = el.clientWidth || 600, H = 260, m = {t: 18, r: 70, b: 26, l: 56};
  const x = d3.scaleLinear().domain([1, r.dim]).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([0, Math.max(r.f_income, r.f_expense, last.inc) || 1]).nice(4).range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('height', H).attr('role', 'img').attr('aria-label', 'Накопленные поступления и расходы за месяц и прогноз до конца месяца');
  const ticks = y.ticks(4);
  svg.append('g').selectAll('line').data(ticks).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (t) => y(t)).attr('y2', (t) => y(t)).style('stroke', 'var(--line)').style('stroke-dasharray', (t) => t ? '3 4' : null);
  svg.append('g').selectAll('text').data(ticks).join('text').attr('x', m.l - 6).attr('y', (t) => y(t) + 4).attr('text-anchor', 'end').text((t) => t ? short(t) : '0');
  const xt = [1, 5, 10, 15, 20, 25, r.dim].filter((v, i, a) => a.indexOf(v) === i && (v === r.dim || r.dim - v >= 3));
  svg.append('g').selectAll('text').data(xt).join('text').attr('x', (v) => x(v)).attr('y', H - 8).attr('text-anchor', 'middle').text((v) => v);
  [['inc', 'f_income', 0], ['exp', 'f_expense', 2]].forEach(([k, fk, ci2]) => {
    const line = d3.line().x((p) => x(p.dom)).y((p) => y(p[k]));
    svg.append('path').attr('d', line(act)).style('fill', 'none').style('stroke', col(ci2)).style('stroke-width', 2.5).style('stroke-linejoin', 'round');
    if (last.dom < r.dim) {
      svg.append('path').attr('d', line([last, {dom: r.dim, [k]: r[fk]}])).style('fill', 'none').style('stroke', col(ci2)).style('stroke-width', 2).style('stroke-dasharray', '5 5').style('opacity', 0.8);
    }
    svg.append('circle').attr('cx', x(last.dom)).attr('cy', y(last[k])).attr('r', 4.5).style('fill', col(ci2)).style('stroke', 'var(--panel)').style('stroke-width', 2);
    svg.append('text').attr('class', 'val').attr('x', x(r.dim) + 8).attr('y', y(r[fk]) + 4).text(short(r[fk]));
  });
  if (act.length === 1) svg.append('text').attr('x', x(last.dom) + 8).attr('y', y(last.inc) - 8).text(last.day);
});

// По дням недели
live('wdchart', (el) => {
  const d = dash.data('weekdays');
  if (d.status !== 'ok') { el.textContent = failText(d); return; }
  barChart(el, d.data.map((r) => ({key: r.wd, label: r.wd + ' (' + r.n + ')', title: r.name + ': в среднем за ' + r.n + ' дн.',
    cash: r.cash, card: r.card, income: r.income, expense: r.expense, close: null, on: r.n > 0, one: false, empty: r.n === 0})), () => {});
});
dash.draw('wd-best', (el) => {
  const d = dash.data('weekdays');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  const rs = d.data.map((r, i) => ({...r, i})).filter((r) => r.n > 0);
  const total = d3.sum(d.data, (r) => r.n);
  if (rs.length < 2) { el.textContent = 'Когда накопятся данные хотя бы за два разных дня недели, здесь появится сравнение.'; return; }
  const hi = rs.reduce((a, r) => r.income > a.income ? r : a), lo = rs.reduce((a, r) => r.income < a.income ? r : a);
  const num = (r) => { const b = document.createElement('b'); b.textContent = fmt(r.income); b.dataset.source = 'weekdays'; b.dataset.field = 'income'; b.dataset.row = String(r.i); return b; };
  const w = (t) => { const b = document.createElement('b'); b.textContent = t; return b; };
  el.append(document.createTextNode('Больше всего поступает по '), w(hi.po), document.createTextNode(': в среднем '), num(hi),
    document.createTextNode(' сом. Меньше всего по '), w(lo.po), document.createTextNode(': '), num(lo), document.createTextNode(' сом.'));
  if (total < 21) el.append(document.createTextNode(' Пока в данных ' + total + ' дн., картина станет точнее через несколько недель.'));
});

// Кассиры
dash.draw('cashier-rows', (tb) => {
  const rows = rowsOf(tb, 'cashiers');
  if (!rows) return;
  if (!rows.length) { const tr = document.createElement('tr'); td(tr, 'За этот период смен нет.').colSpan = 9; tb.append(tr); return; }
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.name;
    tdNode(tr, r.name === 'Не указан' ? document.createTextNode('Кассир не указан') : person(r.name), 'lbl');
    td(tr, String(r.shifts), 'txtnum');
    td(tr, r.income, 'num'); td(tr, r.avg, 'num'); td(tr, r.expense, 'num');
    const iss = td(tr, String(r.issues), 'txtnum'); if (r.issues) iss.classList.add('warn');
    const sh = td(tr, r.short, 'num'); if (r.short) sh.classList.add('down');
    td(tr, r.surplus, 'num');
    const nb = td(tr, String(r.nobank), 'txtnum'); if (r.nobank) nb.classList.add('warn');
    tb.append(tr);
  });
});
}

// Выбор дня и месяца в стиле iPhone поверх обычных списков (список остаётся источником значения)
{
  const root = document.getElementById('app') || document.querySelector('.kx');
  const MN = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const MS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const WDH = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v), isMon = (v) => /^\d{4}-\d{2}$/.test(v);
  const today = () => (window.kxToday ? window.kxToday() : new Date().toISOString().slice(0, 10));
  const sheet = document.createElement('div'); sheet.className = 'ios-pick'; sheet.hidden = true; sheet.setAttribute('role', 'dialog');
  const back = document.createElement('div'); back.className = 'ios-back'; back.hidden = true;
  if (root) root.append(back, sheet);
  let cur = null;
  const close = () => { sheet.hidden = true; back.hidden = true; if (cur) cur.btn.setAttribute('aria-expanded', 'false'); cur = null; };
  back.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cur) close(); });
  window.addEventListener('resize', () => { if (cur) place(); });
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const choose = (v) => { const s = cur.sel; s.value = v; s.dispatchEvent(new Event('change', {bubbles: true})); close(); };
  const place = () => {
    if (!cur) return;
    if (window.matchMedia('(max-width: 640px)').matches) { sheet.style.left = ''; sheet.style.top = ''; return; }
    const r = cur.btn.getBoundingClientRect(), w = sheet.offsetWidth, h = sheet.offsetHeight;
    let x = Math.min(r.left, window.innerWidth - w - 12), y = r.bottom + 8;
    if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 8);
    sheet.style.left = Math.max(12, x) + 'px'; sheet.style.top = y + 'px';
  };
  const head = (title, onPrev, onNext, canPrev, canNext) => {
    const h = el('div', 'ip-h');
    const t = el('div', 'ip-t', title);
    const nav = el('div', 'ip-nav');
    const pb = el('button', 'ip-arr', '‹'); pb.type = 'button'; pb.disabled = !canPrev; pb.setAttribute('aria-label', 'Назад'); pb.onclick = onPrev;
    const nb = el('button', 'ip-arr', '›'); nb.type = 'button'; nb.disabled = !canNext; nb.setAttribute('aria-label', 'Вперёд'); nb.onclick = onNext;
    nav.append(pb, nb); h.append(t, nav); return h;
  };
  const render = () => {
    const {sel, mode} = cur;
    const opts = [...sel.options].map((o) => ({v: o.value, t: o.textContent}));
    const val = sel.value;
    sheet.replaceChildren(el('div', 'ip-grab'));
    if (mode === 'month') {
      const months = opts.filter((o) => isMon(o.v)).map((o) => o.v);
      const years = [...new Set(months.map((m) => m.slice(0, 4)))].sort();
      if (!cur.year) cur.year = (isMon(val) ? val : months[0] || today()).slice(0, 4);
      const yi = years.indexOf(cur.year);
      sheet.append(head(cur.year, () => { cur.year = years[yi - 1]; render(); }, () => { cur.year = years[yi + 1]; render(); }, yi > 0, yi >= 0 && yi < years.length - 1));
      const g = el('div', 'ip-months');
      for (let i = 1; i <= 12; i++) {
        const m = cur.year + '-' + String(i).padStart(2, '0');
        const b = el('button', 'ip-m', MS[i - 1]); b.type = 'button';
        if (!months.includes(m)) b.disabled = true;
        if (m === val) b.classList.add('sel');
        if (m === today().slice(0, 7)) b.classList.add('now');
        b.onclick = () => choose(m);
        g.append(b);
      }
      sheet.append(g);
    } else {
      const days = opts.filter((o) => isDay(o.v)).map((o) => o.v);
      const monthsOpt = new Set(opts.filter((o) => isMon(o.v)).map((o) => o.v));
      const specials = opts.filter((o) => !isDay(o.v) && !isMon(o.v));
      const allMonths = [...new Set(days.map((d) => d.slice(0, 7)))].sort();
      if (!cur.month) cur.month = isDay(val) ? val.slice(0, 7) : isMon(val) ? val : allMonths[allMonths.length - 1] || today().slice(0, 7);
      if (specials.length) {
        const ch = el('div', 'ip-chips');
        specials.forEach((o) => { const b = el('button', 'ip-chip' + (o.v === val ? ' sel' : ''), o.t); b.type = 'button'; b.onclick = () => choose(o.v); ch.append(b); });
        sheet.append(ch);
      }
      const mi = allMonths.indexOf(cur.month);
      sheet.append(head(MN[+cur.month.slice(5) - 1] + ' ' + cur.month.slice(0, 4),
        () => { cur.month = allMonths[mi - 1]; render(); }, () => { cur.month = allMonths[mi + 1]; render(); }, mi > 0, mi >= 0 && mi < allMonths.length - 1));
      const wk = el('div', 'ip-wd'); WDH.forEach((w) => wk.append(el('span', null, w))); sheet.append(wk);
      const g = el('div', 'ip-days');
      const first = new Date(cur.month + '-01T00:00:00Z'), n = new Date(Date.UTC(+cur.month.slice(0, 4), +cur.month.slice(5), 0)).getUTCDate();
      for (let i = 0; i < (first.getUTCDay() + 6) % 7; i++) g.append(el('span'));
      for (let d = 1; d <= n; d++) {
        const iso = cur.month + '-' + String(d).padStart(2, '0');
        const b = el('button', 'ip-d', String(d)); b.type = 'button';
        if (!days.includes(iso)) b.disabled = true;
        if (iso === val) b.classList.add('sel');
        if (sel.dataset.from && iso >= sel.dataset.from && iso <= sel.dataset.to) b.classList.add('rng');
        if (iso === today()) b.classList.add('now');
        const wd = new Date(iso + 'T00:00:00Z').getUTCDay(); if (wd === 0 || wd === 6) b.classList.add('we');
        b.onclick = () => choose(iso);
        g.append(b);
      }
      sheet.append(g);
      if (monthsOpt.has(cur.month)) {
        const b = el('button', 'ip-whole' + (val === cur.month ? ' sel' : ''), 'Весь ' + MN[+cur.month.slice(5) - 1].toLowerCase()); b.type = 'button';
        b.onclick = () => choose(cur.month); sheet.append(b);
      }
    }
    place();
  };
  const open = (sel, btn, mode) => {
    if (cur && cur.sel === sel) { close(); return; }
    cur = {sel, btn, mode, month: null, year: null};
    btn.setAttribute('aria-expanded', 'true');
    sheet.hidden = false; back.hidden = false;
    render();
  };
  const attach = (id, mode) => {
    const sel = document.getElementById(id); if (!sel || sel.dataset.ios) return;
    sel.dataset.ios = '1'; sel.classList.add('ios-native');
    const btn = el('button', 'ios-btn'); btn.type = 'button'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
    const lab = el('span', 'ios-lab'); const chev = el('span', 'ios-chev', '⌄');
    btn.append(lab, chev);
    sel.after(btn);
    const sync = () => { const o = sel.options[sel.selectedIndex]; lab.textContent = o ? o.textContent : '—'; };
    new MutationObserver(sync).observe(sel, {childList: true, subtree: true});
    sel.addEventListener('change', sync); setTimeout(sync, 0);
    btn.addEventListener('click', (e) => { e.preventDefault(); open(sel, btn, mode); });
    const orig = window.kxRerender; // после перерисовки подпись берётся заново
    if (orig && !window.kxIosHooked) { window.kxIosHooked = true; window.kxRerender = () => { orig(); document.querySelectorAll('.kx select.ios-native').forEach((s) => s.dispatchEvent(new Event('kx-sync'))); }; }
    sel.addEventListener('kx-sync', sync);
  };
  attach('day-pick', 'day'); attach('rooms-pick', 'day'); attach('tabel-pick', 'month'); attach('pr-pick', 'month'); attach('buh-pick', 'day'); attach('oc-pick', 'month');
  dash.onData(() => document.querySelectorAll('.kx select.ios-native').forEach((s) => s.dispatchEvent(new Event('kx-sync'))));
}
