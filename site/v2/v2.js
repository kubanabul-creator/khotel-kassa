// Отчёт K-Hotel 2.0 — прототип. Данные те же, что в основном отчёте (Supabase, правила доступа RLS).
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const NOT_REVENUE = ['Размен валюты'];
const NOT_COST = ['Размен валюты', 'Сдача гостю', 'Инкассация'];
const EXP_CATS = ['Закуп', 'Авансы и выдачи', 'Вода', 'Трансфер', 'Хозрасходы', 'Возврат гостю'];
const EXP_COL = {'Закуп': '#1f9d55', 'Авансы и выдачи': '#0f3d24', 'Вода': '#7fb3e8', 'Трансфер': '#f2c14e', 'Хозрасходы': '#9fd8b5', 'Возврат гостю': '#e9932b'};
const INC_SER = [{k: 'cash', n: 'Наличные', c: '#1f9d55'}, {k: 'card', n: 'Карта и QR', c: '#9fd8b5'}, {k: 'dir', n: 'Директор QR', c: '#f2c14e'}, {k: 'nob', n: 'Без банка', c: '#e9932b'}];
const MON = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONS = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const IC = {
  in: '<svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  out: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12l7 7 7-7"/></svg>',
  cash: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.5"/></svg>',
  card: '<svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/></svg>',
  safe: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="12" cy="12" r="3"/><path d="M12 9v-1M7 20v1M17 20v1"/></svg>',
  trend: '<svg viewBox="0 0 24 24"><path d="M3 17l5-5 4 4 8-8M15 8h5v5"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
  pie: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 2.5A9 9 0 0 1 21.5 9H15z"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M9 14l-5-5 5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>'
};

// ---------- форматирование ----------
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const f0 = (v) => Math.round(+v || 0).toLocaleString('ru-RU').replace(/[ ,]/g, ' ');
const fs = (v) => { const a = Math.abs(+v || 0); return a >= 1e6 ? (v / 1e6).toFixed(2).replace('.', ',') + ' млн' : a >= 1e4 ? (v / 1e3).toFixed(0) + ' тыс' : f0(v); };
const fAx = (v) => v >= 1e6 ? String(+(v / 1e6).toFixed(2)).replace('.', ',') + ' млн' : v >= 1e3 ? Math.round(v / 1e3) + ' тыс' : String(Math.round(v));
const pct = (a, b) => (b ? (a - b) / Math.abs(b) * 100 : null);
const delta = (a, b, invert) => {
  const p = pct(a, b);
  if (p == null || !isFinite(p)) return '<span class="d nt">нет данных</span>';
  const good = invert ? p <= 0 : p >= 0;
  return '<span class="d ' + (Math.abs(p) < 0.5 ? 'nt' : good ? 'up' : 'dn') + '">' + (p > 0 ? '+' : '') + p.toFixed(1).replace('.', ',') + '%</span>';
};
const dmy = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7);
const dLong = (iso) => +iso.slice(8, 10) + ' ' + MONG[+iso.slice(5, 7) - 1];
const monName = (m) => MON[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
const monShort = (m) => MONS[+m.slice(5) - 1];
const dim = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
const prevMonth = (m) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 2, 1)); return d.toISOString().slice(0, 7); };
const initials = (s) => String(s || '?').replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const sum = (rows, f) => rows.reduce((a, r) => a + (f ? f(r) : +r.amount_kgs || 0), 0);
const person = (r) => {
  const raw = String(r.item || '').trim() && !/^\s*аванс\s*$/i.test(r.item) ? r.item : (r.note || '');
  const t = String(raw).replace(/\(.*?\)/g, ' ').replace(/аванс\S*/gi, ' ').replace(/[\s ]+/g, ' ').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : 'Без имени';
};
const isInc = (r) => r.kind === 'Приход' && !NOT_REVENUE.includes(r.category) && (r.method !== 'Наличные' || r.currency === 'KGS');
const isExp = (r) => r.kind === 'Расход' && r.currency === 'KGS' && !NOT_COST.includes(r.category);
const incKey = (r) => (r.method === 'Наличные' ? 'cash' : r.channel === 'Директор QR' ? 'dir' : (!r.channel || r.channel === 'Не указан') ? 'nob' : 'card');
const chanOf = (r) => (r.method === 'Наличные' ? 'Наличные' : r.channel || 'Не указан');

// ---------- состояние ----------
const S = {ops: [], shifts: [], months: [], month: null, tab: 'overview', page: {}, filter: {}, q: {}, who: ''};
let D = null; // производные данные по месяцам
const derive = () => {
  const byMonth = new Map();
  const get = (m) => { if (!byMonth.has(m)) byMonth.set(m, {m, ops: [], inc: [], exp: [], days: new Set()}); return byMonth.get(m); };
  S.shifts.forEach((s) => get(s.date.slice(0, 7)).days.add(s.date));
  S.ops.forEach((r) => {
    const x = get(r.date.slice(0, 7)); x.ops.push(r);
    if (isInc(r)) x.inc.push(r);
    if (isExp(r)) x.exp.push(r);
  });
  // остаток наличных на конец каждого дня
  const close = new Map();
  [...S.shifts].sort((a, b) => (a.date + a.shift).localeCompare(b.date + b.shift)).forEach((s) => close.set(s.date, s.rec_kgs == null ? +s.calc_kgs : +s.rec_kgs));
  S.months = [...byMonth.keys()].filter((m) => byMonth.get(m).days.size).sort();
  D = {byMonth, close, dates: [...close.keys()].sort()};
};
const M = (m) => (D.byMonth.get(m) || {m, ops: [], inc: [], exp: [], days: new Set()});
const lastDay = (m) => { const d = [...M(m).days].sort(); return d[d.length - 1] || null; };
// те же дни прошлого месяца (для сравнения неполного месяца)
const sameDays = (m, rows) => { const ld = lastDay(m); const n = ld ? +ld.slice(8) : 31; return rows.filter((r) => +r.date.slice(8) <= n); };
const isOpen = (m) => { const ld = lastDay(m); return ld && +ld.slice(8) < dim(m); };
const forecast = (m) => { const x = M(m), ld = lastDay(m); if (!ld) return 0; const n = +ld.slice(8); return sum(x.inc) / n * dim(m); };

// ---------- графики (SVG) ----------
const tip = () => $('tip');
const showTip = (e, html) => { const t = tip(); t.innerHTML = html; t.hidden = false; const r = e.currentTarget.getBoundingClientRect(); let x = r.left + r.width / 2; x = Math.max(110, Math.min(innerWidth - 110, x)); t.style.left = x + 'px'; t.style.top = Math.max(r.top, 150) + 'px'; };
const hideTip = () => { tip().hidden = true; };
const tipHtml = (title, rows, total) => '<div class="tt">' + esc(title) + '</div>' + rows.filter((r) => r.v).map((r) => '<div class="tr"><span><i style="background:' + r.c + '"></i>' + esc(r.n) + '</span><b>' + f0(r.v) + '</b></div>').join('') +
  (total != null ? '<div class="tr tot"><span>Итого</span><b>' + f0(total) + ' сом</b></div>' : '');
const niceMax = (v) => { if (v <= 0) return 4; const st = v / 4, p = Math.pow(10, Math.floor(Math.log10(st))), n = st / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p * 4; };
// столбцы с накоплением: items [{label, sub?, parts:[{v,c,n}], ghost?:number, hi?:bool, title}]
const barChart = (items, opt) => {
  opt = opt || {};
  const phone = innerWidth < 760, W = opt.w || (phone ? Math.max(320, innerWidth - 50) : 760), H = phone ? Math.min(opt.h || 260, 220) : (opt.h || 260), L = phone ? 40 : 46, B = 26, T = 22, n = Math.max(items.length, 1);
  const max = niceMax(Math.max(1, ...items.map((it) => sum(it.parts, (p) => p.v) + (it.ghost || 0))));
  const bw = Math.min(46, (W - L) / n * 0.62), step = (W - L) / n, y = (v) => T + (H - T - B) * (1 - v / max);
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opt.label || 'График') + '">';
  for (let i = 0; i <= 4; i++) { const v = max * i / 4; s += '<line class="grid" x1="' + L + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="ax" x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + fAx(v) + '</text>'; }
  items.forEach((it, i) => {
    const x = L + step * i + (step - bw) / 2; let acc = 0;
    const dim0 = items.some((o) => o.hi) && !it.hi;
    s += '<g class="bar" data-i="' + i + '" opacity="' + (dim0 ? 0.55 : 1) + '">';
    s += '<rect x="' + (x - 4) + '" y="' + T + '" width="' + (bw + 8) + '" height="' + (H - T - B) + '" fill="transparent"/>';
    const parts = it.parts.filter((p) => p.v > 0), tot = sum(parts, (p) => p.v);
    parts.forEach((p, j) => {
      const h = (H - T - B) * p.v / max, yy = y(acc + p.v), last = j === parts.length - 1 && !it.ghost;
      const r = Math.min(6, bw / 2, h);
      s += last ? '<path d="M' + x + ' ' + (yy + h) + 'V' + (yy + r) + 'Q' + x + ' ' + yy + ' ' + (x + r) + ' ' + yy + 'H' + (x + bw - r) + 'Q' + (x + bw) + ' ' + yy + ' ' + (x + bw) + ' ' + (yy + r) + 'V' + (yy + h) + 'Z" fill="' + (it.hi && opt.hiDark && j === 0 ? '#0f3d24' : p.c) + '"/>'
        : '<rect x="' + x + '" y="' + yy + '" width="' + bw + '" height="' + Math.max(h - 1.5, 0.5) + '" fill="' + (it.hi && opt.hiDark && j === 0 ? '#0f3d24' : p.c) + '"/>';
      acc += p.v;
    });
    if (it.ghost) {
      const h = (H - T - B) * it.ghost / max, yy = y(acc + it.ghost);
      s += '<rect x="' + x + '" y="' + yy + '" width="' + bw + '" height="' + h + '" rx="6" fill="#e8ece7" stroke="#c9d3cb" stroke-dasharray="3 3"/>';
    }
    if (it.hi && opt.todayLabel) s += '<text class="today" x="' + (x + bw / 2) + '" y="' + (T - 8) + '" text-anchor="middle">' + esc(opt.todayLabel) + '</text>';
    const every = step < 16 ? 5 : step < 24 ? 2 : 1;
    if (it.hi || i % every === 0 || (every === 5 && i === items.length - 1)) s += '<text class="ax" x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle"' + (it.hi ? ' style="fill:#141a15;font-weight:700"' : '') + '>' + esc(it.label) + '</text>';
    s += '</g>';
    it._tot = tot;
  });
  s += '</svg>';
  const box = document.createElement('div'); box.className = 'chart'; box.innerHTML = s;
  box.querySelectorAll('.bar').forEach((g) => {
    const it = items[+g.dataset.i];
    const enter = (e) => showTip(e, tipHtml(it.title || it.label, it.parts.map((p) => ({n: p.n, c: p.c, v: p.v})).concat(it.ghost ? [{n: 'Ожидается ещё', c: '#c9d3cb', v: it.ghost}] : []), it._tot + (it.ghost || 0)));
    g.addEventListener('mouseenter', enter); g.addEventListener('mouseleave', hideTip);
    g.addEventListener('click', (e) => { enter(e); if (opt.onPick) opt.onPick(it); });
  });
  return box;
};
// линия остатка с прогнозом
const lineChart = (pts, fc, opt) => {
  const W = innerWidth < 760 ? Math.max(320, innerWidth - 50) : 760, H = innerWidth < 760 ? 220 : (opt.h || 250), L = 46, B = 26, T = 18;
  const all = pts.concat(fc);
  const vals = all.map((p) => p.v).concat(fc.map((p) => p.hi || p.v), fc.map((p) => p.lo || p.v));
  const max = niceMax(Math.max(1, ...vals)), n = Math.max(opt.days, 2);
  const x = (d) => L + (W - L - 10) * (d - 1) / (n - 1), y = (v) => T + (H - T - B) * (1 - Math.max(v, 0) / max);
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Остаток наличных">';
  for (let i = 0; i <= 4; i++) { const v = max * i / 4; s += '<line class="grid" x1="' + L + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="ax" x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + fAx(v) + '</text>'; }
  [1, 5, 10, 15, 20, 25, n].forEach((d) => { s += '<text class="ax" x="' + x(d) + '" y="' + (H - 8) + '" text-anchor="middle">' + d + '</text>'; });
  if (fc.length) {
    const band = fc.map((p) => x(p.d) + ',' + y(p.hi)).join(' ') + ' ' + fc.slice().reverse().map((p) => x(p.d) + ',' + y(p.lo)).join(' ');
    s += '<polygon points="' + band + '" fill="#1f9d55" opacity=".09"/>';
    s += '<polyline points="' + fc.map((p) => x(p.d) + ',' + y(p.v)).join(' ') + '" fill="none" stroke="#1f9d55" stroke-width="2" stroke-dasharray="5 5"/>';
  }
  if (pts.length) {
    s += '<polygon points="' + x(pts[0].d) + ',' + y(0) + ' ' + pts.map((p) => x(p.d) + ',' + y(p.v)).join(' ') + ' ' + x(pts[pts.length - 1].d) + ',' + y(0) + '" fill="url(#lg)"/>';
    s += '<defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f9d55" stop-opacity=".18"/><stop offset="1" stop-color="#1f9d55" stop-opacity="0"/></linearGradient></defs>';
    s += '<polyline points="' + pts.map((p) => x(p.d) + ',' + y(p.v)).join(' ') + '" fill="none" stroke="#141a15" stroke-width="2.2" stroke-linejoin="round"/>';
    const lp = pts[pts.length - 1];
    s += '<line x1="' + x(lp.d) + '" x2="' + x(lp.d) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="#1f9d55" stroke-dasharray="3 3"/><text class="today" x="' + x(lp.d) + '" y="' + (T - 4) + '" text-anchor="middle">Сегодня</text>';
    pts.forEach((p) => { s += '<circle class="bar" data-d="' + p.d + '" cx="' + x(p.d) + '" cy="' + y(p.v) + '" r="' + (p === lp ? 5 : 3) + '" fill="' + (p === lp ? '#1f9d55' : '#fff') + '" stroke="#141a15" stroke-width="1.6"/>'; });
  }
  s += '</svg>';
  const box = document.createElement('div'); box.className = 'chart'; box.innerHTML = s;
  box.querySelectorAll('circle.bar').forEach((c) => {
    const p = pts.find((q) => q.d === +c.dataset.d);
    const enter = (e) => showTip(e, '<div class="tt">' + esc(p.t) + '</div><div class="tr tot" style="border:0;margin:0;padding:0"><span>Наличные в кассе</span><b>' + f0(p.v) + ' сом</b></div>');
    c.addEventListener('mouseenter', enter); c.addEventListener('mouseleave', hideTip); c.addEventListener('click', enter);
  });
  return box;
};

// ---------- кусочки разметки ----------
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const card = (title, icon, sub, right) => h('<section class="card"><div class="ch"><h2><span class="hi">' + (IC[icon] || '') + '</span>' + esc(title) + (sub ? ' <span class="sub">' + esc(sub) + '</span>' : '') + '</h2>' + (right || '') + '</div></section>');
const kpi = (label, icon, value, sub, d) => '<section class="card kpi"><div class="kl"><i>' + (IC[icon] || '') + '</i>' + esc(label) + '</div><div class="kv">' + value + '<small>сом</small></div><div class="ks">' + (d || '') + '<span>' + esc(sub || '') + '</span></div></section>';
const legend = (ser) => '<div class="legend">' + ser.map((s) => '<span><i style="background:' + s.c + '"></i>' + esc(s.n) + '</span>').join('') + '</div>';
const barRow = (name, val, max, color, right) => '<div class="br"><div class="bt"><b>' + esc(name) + '</b><span>' + (right || f0(val) + ' сом') + '</span></div><div class="track"><i style="width:' + (max ? Math.max(1.5, val / max * 100) : 0) + '%;background:' + (color || 'var(--g)') + '"></i></div></div>';
const pageHead = (title, sub) => h('<div class="ph"><div><h1>' + esc(title) + '</h1><p>' + esc(sub) + '</p></div></div>');
const opTitle = (r) => {
  const it = String(r.item || '').trim(), nt = String(r.note || '').trim();
  if (r.kind === 'Приход') return (r.category || 'Поступление') + (it ? ' · ном. ' + it : '');
  if (r.category === 'Авансы и выдачи') return 'Аванс · ' + person(r);
  return (r.category || 'Расход') + (it ? ' · ' + it : nt ? ' · ' + nt : '');
};
const opIcon = (r) => (r.kind === 'Приход' ? (r.method === 'Наличные' ? '<span class="ic g">' + IC.cash + '</span>' : '<span class="ic g">' + IC.card + '</span>')
  : r.category === 'Авансы и выдачи' ? '<span class="ic">' + esc(initials(person(r))) + '</span>' : r.category === 'Возврат гостю' ? '<span class="ic o">' + IC.back + '</span>' : '<span class="ic">' + IC.box + '</span>');
const opStatus = (r) => {
  if (r.kind === 'Приход' && r.method !== 'Наличные' && (!r.channel || r.channel === 'Не указан')) return '<span class="st o">Без банка</span>';
  if (r.channel === 'Директор QR') return '<span class="st v">Директор QR</span>';
  if (r.kind === 'Расход' && +r.amount_kgs >= 10000) return '<span class="st o">Крупная</span>';
  if (r.kind === 'Расход' && !String(r.item || '').trim() && !String(r.note || '').trim()) return '<span class="st r">Без пояснения</span>';
  return '<span class="st g">В норме</span>';
};
const lastOps = (rows, n) => '<div class="list">' + rows.slice().sort((a, b) => (b.date + b.shift + String(b.n).padStart(6, '0')).localeCompare(a.date + a.shift + String(a.n).padStart(6, '0'))).slice(0, n).map((r) =>
  '<div class="li">' + opIcon(r) + '<div class="tx"><b>' + esc(opTitle(r)) + '</b><small>' + esc(chanOf(r) + ' · ' + dLong(r.date) + ', смена ' + (r.shift || '—')) + '</small></div><div class="am' + (r.kind === 'Приход' ? ' p' : '') + '">' + (r.kind === 'Приход' ? '+' : '−') + f0(r.amount_kgs) + ' сом</div></div>').join('') + '</div>';

// таблица операций с фильтрами, поиском и «Показать ещё»
const opsTable = (key, rows, filters, cols) => {
  const box = document.createElement('div');
  const draw = () => {
    const f = S.filter[key] || 'all', q = (S.q[key] || '').toLowerCase().trim(), lim = S.page[key] || 12;
    const flt = filters.find((x) => x.k === f) || filters[0];
    let list = rows.filter(flt.f);
    if (q) list = list.filter((r) => (opTitle(r) + ' ' + (r.note || '') + ' ' + (r.item || '') + ' ' + chanOf(r) + ' ' + r.category).toLowerCase().includes(q));
    list.sort((a, b) => (b.date + b.shift + String(b.n).padStart(6, '0')).localeCompare(a.date + a.shift + String(a.n).padStart(6, '0')));
    box.innerHTML = '<div class="tools">' + filters.map((x) => '<button type="button" class="chip' + (x.k === f ? ' on' : '') + '" data-f="' + x.k + '">' + esc(x.n) + ' <span class="n">' + rows.filter(x.f).length + '</span></button>').join('') +
      '<label class="search">' + IC.search + '<input type="search" placeholder="Поиск: номер, имя, комментарий" value="' + esc(S.q[key] || '') + '" aria-label="Поиск по операциям"></label></div>' +
      (list.length ? '<div class="tbl-w"><table><thead><tr>' + cols.map((c) => '<th' + (c.num ? ' class="num"' : '') + '>' + c.n + '</th>').join('') + '</tr></thead><tbody>' +
        list.slice(0, lim).map((r) => '<tr>' + cols.map((c) => c.td(r)).join('') + '</tr>').join('') + '</tbody></table></div>'
        : '<div class="empty">Ничего не найдено</div>') +
      '<div class="tfoot"><span>Показано ' + Math.min(lim, list.length) + ' из ' + list.length + ' · сумма ' + f0(sum(list)) + ' сом</span>' + (list.length > lim ? '<button type="button" class="btn" data-more>Показать ещё</button>' : '') + '</div>';
    box.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { S.filter[key] = b.dataset.f; S.page[key] = 12; draw(); }; });
    const inp = box.querySelector('input');
    inp.oninput = () => { S.q[key] = inp.value; S.page[key] = 12; const pos = inp.selectionStart; draw(); const ni = box.querySelector('input'); ni.focus(); ni.setSelectionRange(pos, pos); };
    const more = box.querySelector('[data-more]'); if (more) more.onclick = () => { S.page[key] = lim + 24; draw(); };
  };
  draw();
  return box;
};
const whoTd = (r) => '<td><div class="who">' + opIcon(r).replace('class="ic', 'class="ic') + '<div><b>' + esc(opTitle(r)) + '</b><small>' + esc(String(r.note || '').trim() || (r.item ? 'номер/статья: ' + r.item : '—')) + '</small></div></div></td>';
const dateTd = (r) => '<td class="num">' + dmy(r.date) + ' · ' + esc(r.shift || '') + '</td>';
const amtTd = (r) => '<td class="num ' + (r.kind === 'Приход' ? 'p' : 'm') + '">' + (r.kind === 'Приход' ? '+' : '−') + f0(r.amount_kgs) + '</td>';

// ---------- разделы ----------
const V = {};
V.overview = (root) => {
  const m = S.month, x = M(m), pm = prevMonth(m), px = M(pm), ld = lastDay(m);
  const inc = sum(x.inc), exp = sum(x.exp), incP = sum(sameDays(m, px.inc)), expP = sum(sameDays(m, px.exp));
  const close = ld ? D.close.get(ld) : 0, fc = forecast(m), open = isOpen(m);
  root.append(pageHead('Обзор', monName(m) + (ld ? ' · данные по ' + dLong(ld) : '')));
  root.append(h('<div class="kpis">' +
    kpi('Поступления, ' + MON[+m.slice(5) - 1], 'in', f0(inc), 'к тем же дням ' + MONG[+pm.slice(5) - 1].replace(/я$/, 'я'), delta(inc, incP)) +
    kpi('Расходы из кассы', 'out', f0(exp), 'к тем же дням прошлого месяца', delta(exp, expP, true)) +
    kpi('Наличные в кассе', 'safe', f0(close), ld ? 'на конец ' + dLong(ld) : '', '') +
    kpi(open ? 'Прогноз на месяц' : 'Итог месяца', 'trend', f0(open ? fc : inc), open ? 'по темпу ' + (+ld.slice(8)) + ' дн., осталось ' + f0(Math.max(fc - inc, 0)) : 'месяц закрыт', open ? delta(fc, sum(px.inc)) : '') + '</div>'));
  const g = h('<div class="g-main"><div class="col"></div><div class="col"></div></div>'); root.append(g);
  const [cl, cr] = g.children;
  // столбцы по месяцам
  const c1 = card('Поступления по месяцам', 'chart', '', '<span class="chip">' + IC.cal.replace('<svg', '<svg width="14" height="14" style="fill:none;stroke:currentColor;stroke-width:2"') + 'с ' + monShort(S.months[Math.max(0, S.months.indexOf(m) - 10)]) + ' по ' + monShort(m) + '</span>');
  c1.append(h(legend(INC_SER.concat([{n: 'Ожидается', c: '#c9d3cb'}]))));
  const ms = S.months.slice(Math.max(0, S.months.indexOf(m) - 10), S.months.indexOf(m) + 1);
  c1.append(barChart(ms.map((mm) => {
    const r = M(mm).inc, part = (k) => sum(r.filter((o) => incKey(o) === k));
    return {label: monShort(mm), title: monName(mm) + (mm === m && open ? ' · факт и прогноз' : ''), hi: mm === m, ghost: mm === m && open ? Math.max(fc - sum(r), 0) : 0,
      parts: INC_SER.map((s) => ({n: s.n, c: s.c, v: part(s.k)})), m: mm};
  }), {label: 'Поступления по месяцам', todayLabel: open ? 'Сейчас' : '', onPick: (it) => { if (it.m !== S.month) setMonth(it.m); }}));
  cl.append(c1);
  // расходы по статьям к прошлому месяцу
  const c2 = card('Расходы по статьям', 'pie', 'к тем же дням прошлого месяца');
  const rows = EXP_CATS.map((c) => ({c, v: sum(x.exp.filter((r) => r.category === c)), p: sum(sameDays(m, px.exp).filter((r) => r.category === c))})).filter((r) => r.v || r.p);
  const mx = Math.max(1, ...rows.map((r) => Math.max(r.v, r.p)));
  c2.append(h('<div class="bars">' + (rows.length ? rows.map((r) => barRow(r.c, r.v, mx, EXP_COL[r.c], f0(r.v) + ' · было ' + f0(r.p) + ' <em>' + delta(r.v, r.p, true) + '</em>')).join('') : '<div class="empty">Расходов пока нет</div>') + '</div>'));
  cl.append(c2);
  // требует внимания
  cr.append(attentionCard(m));
  const c4 = card('Последние операции', 'list', '', '<button type="button" class="chip" data-go="income">Все</button>');
  c4.append(h(lastOps(x.ops.filter((r) => isInc(r) || isExp(r)), 6)));
  c4.querySelector('[data-go]').onclick = () => go('income');
  cr.append(c4);
};
const issues = (m) => {
  const x = M(m), sh = S.shifts.filter((s) => s.date.slice(0, 7) === m);
  const short = sh.filter((s) => s.diff_kgs != null && +s.diff_kgs < -0.5);
  const nob = x.inc.filter((r) => r.method !== 'Наличные' && (!r.channel || r.channel === 'Не указан'));
  const dir = x.ops.filter((r) => r.channel === 'Директор QR');
  const big = x.exp.filter((r) => +r.amount_kgs >= 10000);
  const nonote = x.exp.filter((r) => !String(r.item || '').trim() && !String(r.note || '').trim());
  const ref = x.exp.filter((r) => r.category === 'Возврат гостю');
  return {short, nob, dir, big, nonote, ref};
};
const attentionCard = (m) => {
  const I = issues(m), c = card('Требует внимания', 'bell', '');
  const shortSum = -sum(I.short, (s) => +s.diff_kgs);
  if (I.short.length) {
    const w = I.short.slice().sort((a, b) => +a.diff_kgs - +b.diff_kgs)[0];
    c.append(h('<div class="alert warn"><div class="at"><span>Недостача в кассе</span><span>' + I.short.length + ' смен</span></div><b>Не хватает ' + f0(shortSum) + ' сом за ' + MON[+m.slice(5) - 1] + '</b><p>Самая большая — ' + f0(-w.diff_kgs) + ' сом, смена ' + esc(w.day + ' ' + w.shift) + (w.handed_by ? ', сдавал(а) ' + esc(w.handed_by) : '') + '. Подробно — во вкладке «Нестыковки» основного отчёта.</p><div class="acts"><a class="btn primary" href="../#tab-anom" style="text-decoration:none">Открыть нестыковки</a></div></div>'));
  } else c.append(h('<div class="alert"><div class="at"><span>Касса</span><span>' + IC.check.replace('<svg', '<svg width="14" height="14" style="fill:none;stroke:currentColor;stroke-width:2.4"') + '</span></div><b>Недостач по сменам нет</b><p>Остаток на конец каждой смены сходится с расчётом.</p></div>'));
  const li = (icCls, icon, title, sub, amount, st) => '<div class="li"><span class="ic ' + icCls + '">' + IC[icon] + '</span><div class="tx"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></div><div style="text-align:right"><div class="am">' + amount + '</div>' + st + '</div></div>';
  c.append(h('<div class="list">' +
    li(I.nob.length ? 'o' : 'g', 'card', 'Карта без банка', I.nob.length + ' оплат без указания банка', f0(sum(I.nob)) + ' сом', I.nob.length ? '<span class="st o">Разобрать</span>' : '<span class="st g">В норме</span>') +
    li(I.dir.length ? 'v' : 'g', 'safe', 'Оплаты на Директор QR', I.dir.length + ' операций мимо кассы', f0(sum(I.dir)) + ' сом', I.dir.length ? '<span class="st v">Сверить</span>' : '<span class="st g">Нет</span>') +
    li(I.big.length ? 'o' : 'g', 'warn', 'Крупные выдачи', I.big.length + ' выдач от 10 000 сом', f0(sum(I.big)) + ' сом', I.big.length ? '<span class="st o">Проверить</span>' : '<span class="st g">Нет</span>') +
    li(I.nonote.length ? 'r' : 'g', 'list', 'Расход без пояснения', I.nonote.length + ' записей без комментария', f0(sum(I.nonote)) + ' сом', I.nonote.length ? '<span class="st r">Уточнить</span>' : '<span class="st g">Нет</span>') + '</div>'));
  return c;
};

V.income = (root) => {
  const m = S.month, x = M(m), px = M(prevMonth(m)), ld = lastDay(m), n = ld ? +ld.slice(8) : 1;
  const inc = sum(x.inc), part = (k, rows) => sum((rows || x.inc).filter((r) => incKey(r) === k));
  const pRows = sameDays(m, px.inc);
  root.append(pageHead('Поступления', monName(m) + ' · без размена валюты'));
  root.append(h('<div class="kpis">' +
    kpi('Всего поступило', 'in', f0(inc), 'к тем же дням прошлого месяца', delta(inc, sum(pRows))) +
    kpi('Наличными', 'cash', f0(part('cash')), Math.round(inc ? part('cash') / inc * 100 : 0) + '% от всех', delta(part('cash'), part('cash', pRows))) +
    kpi('Картой и QR', 'card', f0(inc - part('cash')), Math.round(inc ? (inc - part('cash')) / inc * 100 : 0) + '% от всех', delta(inc - part('cash'), sum(pRows) - part('cash', pRows))) +
    kpi('В среднем за день', 'trend', f0(inc / n), 'за ' + n + ' дн. месяца', delta(inc / n, sum(px.inc) / Math.max(px.days.size, 1))) + '</div>'));
  const g = h('<div class="g-main"><div class="col"></div><div class="col"></div></div>'); root.append(g);
  const [cl, cr] = g.children;
  const c1 = card('Поступления по дням', 'chart', monName(m));
  c1.append(h(legend(INC_SER)));
  const days = []; for (let d = 1; d <= dim(m); d++) days.push(m + '-' + String(d).padStart(2, '0'));
  c1.append(barChart(days.map((iso) => {
    const r = x.inc.filter((o) => o.date === iso), wd = new Date(iso + 'T00:00:00Z').getUTCDay();
    return {label: String(+iso.slice(8)), title: dLong(iso) + ', ' + WD[wd], hi: iso === ld, parts: INC_SER.map((s) => ({n: s.n, c: s.c, v: sum(r.filter((o) => incKey(o) === s.k))}))};
  }), {label: 'Поступления по дням', h: 240}));
  cl.append(c1);
  const c2 = card('Операции', 'list', 'поступления за ' + MON[+m.slice(5) - 1]);
  c2.append(opsTable('inc', x.inc, [
    {k: 'all', n: 'Все', f: () => true}, {k: 'cash', n: 'Наличные', f: (r) => r.method === 'Наличные'}, {k: 'card', n: 'Карта и QR', f: (r) => r.method !== 'Наличные'},
    {k: 'nob', n: 'Без банка', f: (r) => r.method !== 'Наличные' && (!r.channel || r.channel === 'Не указан')}, {k: 'dir', n: 'Директор QR', f: (r) => r.channel === 'Директор QR'}],
  [{n: 'Операция', td: whoTd}, {n: 'Способ', td: (r) => '<td><span class="tag">' + esc(chanOf(r) + (r.method !== 'Наличные' && r.pay && !/^не указ/i.test(r.pay) ? ' · ' + r.pay : '')) + '</span></td>'},
    {n: 'Статус', td: (r) => '<td>' + opStatus(r) + '</td>'}, {n: 'Дата', num: 1, td: dateTd}, {n: 'Сумма, сом', num: 1, td: amtTd}]));
  cl.append(c2);
  // каналы
  const ch = new Map(); x.inc.forEach((r) => ch.set(chanOf(r), (ch.get(chanOf(r)) || 0) + (+r.amount_kgs)));
  const chs = [...ch].sort((a, b) => b[1] - a[1]), cmx = Math.max(1, ...chs.map((c) => c[1]));
  const PAL = ['#1f9d55', '#0f3d24', '#9fd8b5', '#f2c14e', '#7fb3e8', '#e9932b', '#d6dcd7'];
  const c3 = card('По каналам', 'pie', '');
  c3.append(h('<div><p class="big">' + fs(inc) + ' сом</p><p class="bigs">поступило за ' + MON[+m.slice(5) - 1] + '</p><div class="stack">' + chs.map((c, i) => '<i style="flex:' + c[1] + ';background:' + PAL[i % PAL.length] + '"></i>').join('') + '</div><div class="bars">' +
    chs.map((c, i) => barRow(c[0], c[1], cmx, PAL[i % PAL.length], f0(c[1]) + ' · ' + (inc ? (c[1] / inc * 100).toFixed(1).replace('.', ',') : 0) + '%')).join('') + '</div></div>'));
  cr.append(c3);
  const cat = new Map(); x.inc.forEach((r) => cat.set(r.category, (cat.get(r.category) || 0) + (+r.amount_kgs)));
  const cats = [...cat].sort((a, b) => b[1] - a[1]), kmx = Math.max(1, ...cats.map((c) => c[1]));
  const c4 = card('По статьям', 'list', '');
  c4.append(h('<div class="bars">' + cats.map((c) => barRow(c[0], c[1], kmx, 'var(--g)')).join('') + '</div>'));
  cr.append(c4);
};

V.expenses = (root) => {
  const m = S.month, x = M(m), px = M(prevMonth(m)), I = issues(m);
  const exp = sum(x.exp), byCat = (c, rows) => sum((rows || x.exp).filter((r) => r.category === c)), pRows = sameDays(m, px.exp);
  const other = exp - byCat('Закуп') - byCat('Авансы и выдачи'), otherP = sum(pRows) - byCat('Закуп', pRows) - byCat('Авансы и выдачи', pRows);
  root.append(pageHead('Расходы', monName(m) + ' · выдачи из кассы, без размена, сдачи и инкассации'));
  root.append(h('<div class="kpis">' +
    kpi('Всего расходов', 'out', f0(exp), 'к тем же дням прошлого месяца', delta(exp, sum(pRows), true)) +
    kpi('Закуп', 'box', f0(byCat('Закуп')), Math.round(exp ? byCat('Закуп') / exp * 100 : 0) + '% расходов', delta(byCat('Закуп'), byCat('Закуп', pRows), true)) +
    kpi('Авансы сотрудникам', 'user', f0(byCat('Авансы и выдачи')), Math.round(exp ? byCat('Авансы и выдачи') / exp * 100 : 0) + '% расходов', delta(byCat('Авансы и выдачи'), byCat('Авансы и выдачи', pRows), true)) +
    kpi('Прочие расходы', 'list', f0(other), 'вода, трансфер, хозрасходы, возвраты', delta(other, otherP, true)) + '</div>'));
  const g = h('<div class="g-main"><div class="col"></div><div class="col"></div></div>'); root.append(g);
  const [cl, cr] = g.children;
  const c1 = card('Расходы по месяцам', 'chart', 'по статьям');
  const ser = EXP_CATS.map((c) => ({n: c, c: EXP_COL[c]}));
  c1.append(h(legend(ser)));
  const ms = S.months.slice(Math.max(0, S.months.indexOf(m) - 10), S.months.indexOf(m) + 1);
  c1.append(barChart(ms.map((mm) => ({label: monShort(mm), title: monName(mm), hi: mm === m, m: mm, parts: EXP_CATS.map((c) => ({n: c, c: EXP_COL[c], v: sum(M(mm).exp.filter((r) => r.category === c))}))})),
    {label: 'Расходы по месяцам', todayLabel: monShort(m), onPick: (it) => { if (it.m !== S.month) setMonth(it.m); }}));
  cl.append(c1);
  const c2 = card('Операции', 'list', 'расходы за ' + MON[+m.slice(5) - 1]);
  c2.append(opsTable('exp', x.exp, [{k: 'all', n: 'Все', f: () => true}].concat(EXP_CATS.filter((c) => byCat(c)).map((c) => ({k: c, n: c, f: (r) => r.category === c}))),
    [{n: 'Операция', td: whoTd}, {n: 'Статья', td: (r) => '<td><span class="tag" style="box-shadow:inset 3px 0 0 ' + (EXP_COL[r.category] || '#ccc') + '">' + esc(r.category) + '</span></td>'},
      {n: 'Статус', td: (r) => '<td>' + opStatus(r) + '</td>'}, {n: 'Дата', num: 1, td: dateTd}, {n: 'Сумма, сом', num: 1, td: amtTd}]));
  cl.append(c2);
  const c3 = card('Нужно проверить', 'warn', '');
  const row = (t, s, v, cls) => '<div class="li"><div class="tx"><b>' + esc(t) + '</b><small>' + esc(s) + '</small></div><div class="am' + (cls ? '' : '') + '">' + f0(v) + ' сом</div></div>';
  const incas = x.ops.filter((r) => r.kind === 'Расход' && r.category === 'Инкассация');
  c3.append(h('<div class="list">' + row('Крупные выдачи', I.big.length + ' выдач от 10 000 сом', sum(I.big)) + row('Без пояснения', I.nonote.length + ' записей без комментария', sum(I.nonote)) +
    row('Возвраты гостям', I.ref.length + ' возвратов', sum(I.ref)) + row('Инкассация', incas.length + ' раз, в расходы не входит', sum(incas)) + '</div>'));
  const b = h('<button type="button" class="btn primary" style="width:100%;margin-top:12px">Показать крупные выдачи</button>');
  b.onclick = () => { S.q.exp = ''; S.filter.exp = 'all'; S.page.exp = 50; render(); setTimeout(() => { const t = document.querySelectorAll('.card')[6]; if (t) t.scrollIntoView({behavior: 'smooth'}); }, 50); };
  c3.append(b);
  cr.append(c3);
  const c4 = card('Расходы по статьям', 'pie', '');
  const rows = EXP_CATS.map((c) => [c, byCat(c)]).filter((r) => r[1]).sort((a, b) => b[1] - a[1]);
  c4.append(h('<div><p class="big">' + fs(exp) + ' сом</p><p class="bigs">выдано за ' + MON[+m.slice(5) - 1] + '</p><div class="stack">' + rows.map((r) => '<i style="flex:' + r[1] + ';background:' + EXP_COL[r[0]] + '"></i>').join('') + '</div><div class="bars">' +
    rows.map((r) => barRow(r[0], r[1], rows[0][1], EXP_COL[r[0]], f0(r[1]) + ' · ' + (r[1] / exp * 100).toFixed(1).replace('.', ',') + '%')).join('') + '</div></div>'));
  cr.append(c4);
};

V.avans = (root) => {
  const m = S.month, x = M(m), px = M(prevMonth(m));
  const av = x.exp.filter((r) => r.category === 'Авансы и выдачи'), avP = sameDays(m, px.exp.filter((r) => r.category === 'Авансы и выдачи'));
  const ppl = new Map(); av.forEach((r) => { const k = person(r); const p = ppl.get(k) || {name: k, n: 0, v: 0, last: ''}; p.n++; p.v += +r.amount_kgs; if (r.date > p.last) p.last = r.date; ppl.set(k, p); });
  const list = [...ppl.values()].sort((a, b) => b.v - a.v), tot = sum(av);
  root.append(pageHead('Авансы и выдачи', monName(m) + ' · выдано из кассы сотрудникам'));
  root.append(h('<div class="kpis">' +
    kpi('Выдано авансов', 'user', f0(tot), 'к тем же дням прошлого месяца', delta(tot, sum(avP), true)) +
    '<section class="card kpi"><div class="kl"><i>' + IC.user + '</i>Сотрудников</div><div class="kv">' + list.length + '</div><div class="ks"><span>получали аванс в этом месяце</span></div></section>' +
    '<section class="card kpi"><div class="kl"><i>' + IC.list + '</i>Выдач</div><div class="kv">' + av.length + '</div><div class="ks"><span>' + (av.length ? 'в среднем ' + f0(tot / av.length) + ' сом' : 'выдач не было') + '</span></div></section>' +
    kpi('Больше всех', 'trend', list[0] ? f0(list[0].v) : '0', list[0] ? list[0].name : '—', '') + '</div>'));
  const g = h('<div class="g-main"><div class="col"></div><div class="col"></div></div>'); root.append(g);
  const [cl, cr] = g.children;
  const c1 = card('По сотрудникам', 'user', MON[+m.slice(5) - 1]);
  const mx = list[0] ? list[0].v : 1;
  c1.append(h(list.length ? '<div class="tbl-w"><table><thead><tr><th>Сотрудник</th><th class="num">Выдач</th><th>Доля</th><th class="num">Последняя</th><th class="num">Сумма, сом</th></tr></thead><tbody>' +
    list.map((p) => '<tr><td><div class="who"><span class="ic">' + esc(initials(p.name)) + '</span><div><b>' + esc(p.name) + '</b><small>' + (tot ? (p.v / tot * 100).toFixed(1).replace('.', ',') : 0) + '% всех авансов</small></div></div></td><td class="num">' + p.n + '</td><td style="min-width:120px"><div class="mini-bar"><div class="track"><i style="width:' + (p.v / mx * 100) + '%"></i></div></div></td><td class="num">' + dmy(p.last) + '</td><td class="num m">' + f0(p.v) + '</td></tr>').join('') +
    '<tr><td><b>Итого</b></td><td class="num"><b>' + av.length + '</b></td><td></td><td></td><td class="num m">' + f0(tot) + '</td></tr></tbody></table></div>' : '<div class="empty">В этом месяце авансов не выдавали</div>'));
  cl.append(c1);
  const c2 = card('Авансы по месяцам', 'chart', '');
  const ms = S.months.slice(Math.max(0, S.months.indexOf(m) - 10), S.months.indexOf(m) + 1);
  c2.append(barChart(ms.map((mm) => ({label: monShort(mm), title: monName(mm), hi: mm === m, m: mm, parts: [{n: 'Авансы', c: '#9fd8b5', v: sum(M(mm).exp.filter((r) => r.category === 'Авансы и выдачи'))}]})),
    {label: 'Авансы по месяцам', hiDark: true, h: 220, todayLabel: monShort(m), onPick: (it) => { if (it.m !== S.month) setMonth(it.m); }}));
  cl.append(c2);
  const c3 = card('Последние выдачи', 'list', '');
  c3.append(h(av.length ? lastOps(av, 8) : '<div class="empty">Выдач нет</div>'));
  cr.append(c3);
  const c4 = card('Как считается', 'bell', '');
  c4.append(h('<p class="muted" style="margin:0;font-size:13px;line-height:1.5">Сюда попадают все выдачи из кассы со статьёй «Авансы и выдачи». Имя берётся из графы «номер/статья» или из комментария смены. Сверка авансов с ведомостью зарплаты — во вкладке «Нестыковки» основного отчёта.</p>'));
  cr.append(c4);
};

V.analytics = (root) => {
  const m = S.month, x = M(m), ld = lastDay(m), n = ld ? +ld.slice(8) : 0, N = dim(m);
  const dates = D.dates.filter((d) => d.slice(0, 7) === m);
  const pts = dates.map((d) => ({d: +d.slice(8), v: D.close.get(d), t: dLong(d)}));
  // средний дневной прирост наличных за последние 14 дней
  const allD = D.dates.filter((d) => d <= (ld || '9999'));
  const tail = allD.slice(-15), diffs = tail.slice(1).map((d, i) => D.close.get(d) - D.close.get(tail[i]));
  const avg = diffs.length ? sum(diffs, (v) => v) / diffs.length : 0;
  const sd = diffs.length > 1 ? Math.sqrt(sum(diffs, (v) => (v - avg) * (v - avg)) / (diffs.length - 1)) : 0;
  const last = pts.length ? pts[pts.length - 1].v : 0;
  const fc = isOpen(m) && pts.length ? [{d: n, v: last, hi: last, lo: last}].concat(Array.from({length: N - n}, (_, i) => { const k = i + 1, v = last + avg * k, e = sd * Math.sqrt(k); return {d: n + k, v, hi: v + e, lo: Math.max(v - e, 0)}; })) : [];
  const endV = Math.max(fc.length ? fc[fc.length - 1].v : last, 0);
  const zero = fc.find((p) => p.v <= 0);
  const inc = sum(x.inc), exp = sum(x.exp), fcInc = forecast(m), fcExp = n ? exp / n * N : exp;
  root.append(pageHead('Аналитика', monName(m) + ' · остаток, прогноз и динамика'));
  root.append(h('<div class="kpis">' +
    kpi('Наличные сегодня', 'safe', f0(last), ld ? 'на конец ' + dLong(ld) : '', '') +
    kpi('Прогноз на конец месяца', 'trend', f0(endV), zero ? 'по темпу касса опустеет около ' + dLong(m + '-' + String(zero.d).padStart(2, '0')) : fc.length ? 'диапазон ' + fs(fc[fc.length - 1].lo) + ' – ' + fs(fc[fc.length - 1].hi) : 'месяц закрыт', zero ? '<span class="d dn">внимание</span>' : fc.length ? delta(endV, last) : '') +
    kpi('Чистый поток', 'chart', (inc - exp < 0 ? '−' : '') + f0(Math.abs(inc - exp)), 'поступления минус расходы', '') +
    kpi('Расходы к поступлениям', 'pie', inc ? Math.round(exp / inc * 100) + '%' : '—', 'какая часть выручки ушла на расходы', '').replace('<small>сом</small></div><div class="ks"><span>какая', '</div><div class="ks"><span>какая') + '</div>'));
  const g = h('<div class="g-main"><div class="col"></div><div class="col"></div></div>'); root.append(g);
  const [cl, cr] = g.children;
  const c1 = card('Остаток наличных', 'safe', 'факт и прогноз', '<span class="chip on">Вероятный</span>');
  c1.append(h(legend([{n: 'Факт', c: '#141a15'}, {n: 'Прогноз', c: '#1f9d55'}, {n: 'Вероятный диапазон', c: '#cfead9'}])));
  c1.append(pts.length ? lineChart(pts, fc, {days: N}) : h('<div class="empty">Нет данных по сменам</div>'));
  cl.append(c1);
  // по месяцам
  const c2 = card('По месяцам', 'cal', '');
  const ms = S.months.slice().reverse();
  c2.append(h('<div class="tbl-w"><table><thead><tr><th>Месяц</th><th class="num">Поступления</th><th class="num">Расходы</th><th class="num">Чистый поток</th><th class="num">В день</th><th class="num">К прошлому</th></tr></thead><tbody>' +
    ms.map((mm, i) => { const a = sum(M(mm).inc), e = sum(M(mm).exp), dd = Math.max(M(mm).days.size, 1), prev = ms[i + 1] ? sum(M(ms[i + 1]).inc) / Math.max(M(ms[i + 1]).days.size, 1) : null;
      return '<tr' + (mm === m ? ' style="background:var(--gs)"' : '') + '><td><b>' + esc(monName(mm)) + '</b>' + (isOpen(mm) ? ' <span class="tag">идёт</span>' : '') + '</td><td class="num">' + f0(a) + '</td><td class="num">' + f0(e) + '</td><td class="num ' + (a - e >= 0 ? 'p' : '') + '">' + (a - e < 0 ? '−' : '') + f0(Math.abs(a - e)) + '</td><td class="num">' + f0(a / dd) + '</td><td class="num">' + (prev ? delta(a / dd, prev) : '') + '</td></tr>'; }).join('') +
    '</tbody></table></div>'));
  cl.append(c2);
  const c3 = card('Что движет прогнозом', 'trend', '', '<span class="chip">' + monShort(m) + '</span>');
  const bar2 = (t, fact, all, col) => '<div class="br" style="margin-bottom:14px"><div class="bt"><b>' + t + '</b><span><b style="color:var(--ink)">' + f0(all) + ' сом</b></span></div><div class="stack" style="margin:0 0 6px"><i style="flex:' + Math.max(fact, 1) + ';background:' + col + '"></i><i style="flex:' + Math.max(all - fact, 0.001) + ';background:#e8ece7"></i></div><div class="bt" style="margin:0"><span>Факт ' + f0(fact) + '</span><span>Ожидается ещё ' + f0(Math.max(all - fact, 0)) + '</span></div></div>';
  c3.append(h('<div>' + bar2('Поступления', inc, Math.max(fcInc, inc), '#1f9d55') + bar2('Расходы', exp, Math.max(fcExp, exp), '#0f3d24') +
    '<p class="bigs" style="margin:6px 0 8px">Главные допущения</p><div class="list">' +
    '<div class="li"><span class="ic">' + IC.trend + '</span><div class="tx"><b>Темп как в последние две недели</b><small>в среднем ' + (avg >= 0 ? '+' : '−') + f0(Math.abs(avg)) + ' сом наличных в день</small></div><span class="st ' + (avg >= 0 ? 'g' : 'o') + '">' + (avg >= 0 ? 'Растёт' : 'Убывает') + '</span></div>' +
    '<div class="li"><span class="ic">' + IC.cal + '</span><div class="tx"><b>Осталось дней в месяце</b><small>' + Math.max(N - n, 0) + ' из ' + N + '</small></div><span class="st m">План</span></div>' +
    '<div class="li"><span class="ic">' + IC.safe + '</span><div class="tx"><b>Инкассация не учтена</b><small>если сдадите деньги, остаток будет меньше</small></div><span class="st o">Риск</span></div></div></div>'));
  cr.append(c3);
  // по дням недели
  const c4 = card('Средняя выручка по дням недели', 'chart', '');
  const wd = [1, 2, 3, 4, 5, 6, 0].map((w) => { const ds = [...x.days].filter((d) => new Date(d + 'T00:00:00Z').getUTCDay() === w); return {w, v: ds.length ? sum(x.inc.filter((r) => ds.includes(r.date))) / ds.length : 0}; });
  const best = wd.reduce((a, b) => (b.v > a.v ? b : a), wd[0]);
  c4.append(barChart(wd.map((o) => ({label: WD[o.w], title: WD[o.w] + ' · в среднем за день', hi: o === best, parts: [{n: 'Выручка в среднем', c: '#9fd8b5', v: o.v}]})), {label: 'Выручка по дням недели', w: 380, h: 230, hiDark: true}));
  c4.append(h('<p class="muted" style="margin:8px 0 0;font-size:12.5px">Лучший день — ' + ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'][best.w] + ': в среднем ' + f0(best.v) + ' сом.</p>'));
  cr.append(c4);
};

// ---------- навигация ----------
const render = () => {
  hideTip();
  const root = $('view'); root.replaceChildren();
  if (!S.month) { root.append(h('<div class="loading">Данных пока нет.</div>')); return; }
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
  V[S.tab](root);
};
const go = (tab) => { if (!V[tab]) tab = 'overview'; S.tab = tab; history.replaceState(null, '', '#' + tab); render(); scrollTo({top: 0}); };
const setMonth = (m) => { S.month = m; $('month').value = m; S.page = {}; render(); };
document.querySelectorAll('#nav button').forEach((b) => { b.onclick = () => go(b.dataset.tab); });
$('month').onchange = () => setMonth($('month').value);
addEventListener('scroll', hideTip, {passive: true});
document.addEventListener('click', (e) => { if (!e.target.closest('.bar')) hideTip(); });

const start = (ops, shifts) => {
  S.ops = ops; S.shifts = shifts; derive();
  const sel = $('month'); sel.replaceChildren();
  S.months.slice().reverse().forEach((m) => { const o = document.createElement('option'); o.value = m; o.textContent = monName(m); sel.append(o); });
  S.month = S.months[S.months.length - 1] || null; sel.value = S.month || '';
  const t = location.hash.slice(1); S.tab = V[t] ? t : 'overview';
  render();
};

// ---------- вход и данные ----------
const show = (w) => { $('auth').hidden = w !== 'auth'; $('app').hidden = w !== 'app'; };
// Локальная проверка без базы: ?mock=1 на localhost подгружает тестовые данные
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]mock=1/.test(location.search)) {
  const s = document.createElement('script'); s.src = '../js/mock2.js';
  s.onload = () => { show('app'); $('ava').textContent = 'ВЛ'; start(window.MOCK2.ops, window.MOCK2.shifts); };
  document.body.append(s);
  return;
}
const cfg = window.KX_CONFIG || {};
const sb = window.supabase.createClient(cfg.url, cfg.key, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true}});
const fetchAll = async (table, order) => {
  const out = [];
  for (;;) {
    let q = sb.from(table).select('*');
    order.forEach((c) => { q = q.order(c, {ascending: true}); });
    const {data, error} = await q.range(out.length, out.length + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
};
let booted = false;
const boot = async (session) => {
  if (!session) { booted = false; show('auth'); return; }
  if (booted) return;
  booted = true;
  const {data: acc, error} = await sb.rpc('my_access');
  const a = Array.isArray(acc) ? acc[0] : acc;
  const P = (a && a.perms) || [];
  const cash = a && (a.role === 'owner' || ['overview', 'income', 'expenses', 'avans', 'week', 'analytics', 'anom'].some((k) => P.includes(k)));
  show('app');
  $('ava').textContent = initials(a && a.note ? a.note : (session.user.email || '').replace(/@.*/, ''));
  if (error || !cash) { $('view').innerHTML = '<div class="loading">У этого входа нет доступа к денежным отчётам. <a href="../">Открыть основной отчёт</a></div>'; return; }
  try {
    const [ops, shifts] = await Promise.all([fetchAll('operations', ['n']), fetchAll('shifts', ['date', 'shift'])]);
    start(ops, shifts);
  } catch (e) { console.error(e); $('view').innerHTML = '<div class="loading">Не удалось загрузить данные. Обновите страницу.</div>'; }
};
$('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const login = $('auth-login').value.trim().toLowerCase(), password = $('auth-pass').value;
  if (!login || !password) return;
  const email = login.includes('@') ? login : login + '@kassa.khotel';
  $('auth-btn').disabled = true; $('auth-msg').textContent = 'Проверяем…'; $('auth-msg').className = 'msg';
  const {error} = await sb.auth.signInWithPassword({email, password});
  $('auth-btn').disabled = false; $('auth-pass').value = '';
  if (error) { $('auth-msg').textContent = error.status === 429 ? 'Слишком много попыток. Подождите несколько минут.' : 'Неверный логин или пароль.'; $('auth-msg').className = 'msg err'; }
  else $('auth-msg').textContent = '';
});
$('ava').onclick = async () => { if (confirm('Выйти из отчёта?')) { await sb.auth.signOut(); location.reload(); } };
sb.auth.onAuthStateChange((_e, session) => { setTimeout(() => boot(session), 0); });
})();
