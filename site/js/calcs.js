{
const NOT_REVENUE = ['Размен валюты'];
// Источники поступлений в одном порядке для всех таблиц. Банк, которого сайт ещё не знает, идёт в «Не указан», а не ломает расчёт
const SOURCES = ['Наличные', 'Оптима', 'KICB', 'ККБ', 'Бакай', 'MBank', 'Dingo', 'Директор QR', 'Не указан'];
const srcOf = (r) => (r.method === 'Наличные' ? 'Наличные' : SOURCES.includes(r.channel) ? r.channel : 'Не указан');
window.kxSources = SOURCES; window.kxSrcOf = srcOf;
const NOT_COST = ['Размен валюты', 'Сдача гостю', 'Инкассация'];
// Наличная валюта: код → приставка полей смены, название, знак
window.KX_FX = {USD: ['usd', 'Доллары', '$', 'долларов', 'долларах'], EUR: ['eur', 'Евро', '€', 'евро', 'евро'], RUB: ['rub', 'Рубли', '₽', 'рублей', 'рублях']};
window.kxPick = (dates, p) => {
  if (p === 'all') return dates.slice();
  if (/^\d{4}-\d{2}$/.test(p)) return dates.filter((d) => d.slice(0, 7) === p);
  if (dates.includes(p)) return [p];
  return dates.slice(-1);
};
window.kxMonth = (dates, p) => /^\d{4}-\d{2}$/.test(p || '') ? p : dates.includes(p) ? p.slice(0, 7) : dates.length ? dates[dates.length - 1].slice(0, 7) : null;
window.kxWeek = (dates, p) => {
  const monday = (iso) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
  const days = (mon) => [0, 1, 2, 3, 4, 5, 6].map((n) => { const d = new Date(mon + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); });
  const base = /^\d{4}-\d{2}-\d{2}$/.test(p || '') ? p : dates[dates.length - 1];
  return base ? days(monday(base)) : [];
};

dash.calc('daily', {
  title: 'Итоги по дням',
  description: 'Приход наличными и картой, расходы и остаток на конец каждого дня.',
  inputs: ['ops', 'shifts'],
  fn: (ops, shifts) => {
    const dates = [...new Set(shifts.map((s) => s.date))].sort();
    return dates.map((date) => {
      const o = ops.filter((r) => r.date === date);
      const sum = (f) => o.filter(f).reduce((a, r) => a + (+r.amount_kgs), 0);
      const cash = sum((r) => r.kind === 'Приход' && r.method === 'Наличные' && r.currency === 'KGS' && !NOT_REVENUE.includes(r.category));
      const card = sum((r) => r.kind === 'Приход' && r.method === 'Карта/QR');
      const expense = sum((r) => r.kind === 'Расход' && r.currency === 'KGS' && !NOT_COST.includes(r.category));
      const dirqr = sum((r) => r.channel === 'Директор QR');
      const fxIn = (cur) => o.filter((r) => r.kind === 'Приход' && r.currency === cur && !NOT_REVENUE.includes(r.category)).reduce((a, r) => a + (+r.amount), 0);
      const sh = shifts.filter((s) => s.date === date);
      const last = sh[sh.length - 1];
      const close = last.rec_kgs == null ? +last.calc_kgs : +last.rec_kgs;
      const fxClose = (p) => +(last['rec_' + p] == null ? last['calc_' + p] : last['rec_' + p]) || 0;
      return {date, day: last.day, month: date.slice(0, 7), cash, card, income: cash + card, expense, dirqr, close,
        usd_in: fxIn('USD'), eur_in: fxIn('EUR'), rub_in: fxIn('RUB'), usd_close: fxClose('usd'), eur_close: fxClose('eur'), rub_close: fxClose('rub')};
    });
  }
});

dash.calc('kpi', {
  title: 'Итоги выбранного периода',
  description: 'Сумма по дням выбранного периода (день, месяц или весь период); для дня — сравнение с предыдущим днём, для месяца — с теми же днями прошлого месяца.',
  inputs: ['daily'],
  fn: (daily) => {
    const p = dash.params().day || 'last';
    const sel = window.kxPick(daily.map((d) => d.date), p);
    const rows = daily.filter((d) => sel.includes(d.date));
    if (!rows.length) return [];
    const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
    const full = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
    const tot = (k) => rows.reduce((a, r) => a + r[k], 0);
    const first = rows[0], lastRow = rows[rows.length - 1];
    const isMonth = /^\d{4}-\d{2}$/.test(p);
    let period;
    if (isMonth) period = MONTHS[+p.slice(5, 7) - 1] + ' ' + p.slice(0, 4);
    else if (rows.length === 1) period = full(first.date);
    else period = (first.date.slice(0, 4) === lastRow.date.slice(0, 4) ? first.day : full(first.date)) + '–' + full(lastRow.date);
    const i = daily.indexOf(first);
    const MDAT = ['январю', 'февралю', 'марту', 'апрелю', 'маю', 'июню', 'июлю', 'августу', 'сентябрю', 'октябрю', 'ноябрю', 'декабрю'];
    const MGEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
    let prevRows = null, prevLabel = null;
    if (!isMonth && rows.length === 1 && i > 0) { prevRows = [daily[i - 1]]; prevLabel = daily[i - 1].day; }
    if (isMonth) {
      const yy = +p.slice(0, 4), mm = +p.slice(5, 7);
      const pm = mm === 1 ? (yy - 1) + '-12' : yy + '-' + String(mm - 1).padStart(2, '0');
      const lastDom = +lastRow.date.slice(8, 10);
      const dimPrev = new Date(Date.UTC(+pm.slice(0, 4), +pm.slice(5, 7), 0)).getUTCDate();
      const pr = daily.filter((d) => d.month === pm && +d.date.slice(8, 10) <= lastDom);
      if (pr.length) { prevRows = pr; prevLabel = lastDom >= dimPrev ? MDAT[+pm.slice(5, 7) - 1] : 'тем же дням ' + MGEN[+pm.slice(5, 7) - 1]; }
    }
    const ptot = (k) => prevRows ? prevRows.reduce((a, r) => a + r[k], 0) : null;
    const prevLast = prevRows ? prevRows[prevRows.length - 1] : null;
    const card = tot('card');
    return [{
      period, days: rows.length,
      income: tot('income'), cash: tot('cash'), card, expense: tot('expense'),
      close: lastRow.close, usd_close: lastRow.usd_close, eur_close: lastRow.eur_close, rub_close: lastRow.rub_close,
      usd_in: tot('usd_in'), eur_in: tot('eur_in'), rub_in: tot('rub_in'),
      dirqr: tot('dirqr'), dirqr_share: card ? tot('dirqr') / card : 0,
      prev_day: prevLabel,
      prev_income: ptot('income'), prev_cash: ptot('cash'), prev_card: ptot('card'),
      prev_expense: ptot('expense'), prev_close: prevLast ? prevLast.close : null, prev_usd: prevLast ? prevLast.usd_close : null
    }];
  }
});

dash.calc('channels', {
  title: 'Поступления по источникам',
  description: 'Наличные в кассу и безнал по банкам за выбранный период.',
  inputs: ['ops'],
  fn: (ops) => {
    const sel = window.kxPick([...new Set(ops.map((r) => r.date))].sort(), dash.params().day || 'last');
    const m = new Map();
    ops.filter((r) => sel.includes(r.date) && r.kind === 'Приход' && r.currency === 'KGS' && !NOT_REVENUE.includes(r.category))
      .forEach((r) => { const k = srcOf(r); m.set(k, (m.get(k) || 0) + (+r.amount_kgs)); });
    const total = [...m.values()].reduce((a, b) => a + b, 0);
    return [...m].map(([channel, amount]) => ({channel, amount, share: total ? amount / total : 0})).sort((a, b) => b.amount - a.amount);
  }
});

dash.calc('sources', {
  title: 'Источники поступлений: банк и способ оплаты',
  description: 'Поступления в сомах за выбранный период по банкам, с разбивкой на QR и карту; способ берётся из примечания.',
  inputs: ['ops'],
  fn: (ops) => {
    const sel = window.kxPick([...new Set(ops.map((r) => r.date))].sort(), dash.params().day || 'last');
    const ORDER = SOURCES;
    const rows = ORDER.map((source) => ({source, qr: 0, card: 0, nopay: 0, total: 0, count: 0}));
    ops.filter((r) => sel.includes(r.date) && r.kind === 'Приход' && r.currency === 'KGS' && !NOT_REVENUE.includes(r.category)).forEach((r) => {
      const row = rows[ORDER.indexOf(srcOf(r))];
      const v = +r.amount_kgs;
      row.total += v; row.count += 1;
      if (r.method !== 'Наличные') { if (r.pay === 'QR') row.qr += v; else if (r.pay === 'Карта') row.card += v; else row.nopay += v; }
    });
    const out = rows.filter((r) => r.count);
    const total = out.reduce((a, r) => a + r.total, 0);
    out.forEach((r) => { r.share = total ? r.total / total : 0; });
    out.sort((a, b) => b.total - a.total);
    out.push({source: 'Итого', qr: out.reduce((a, r) => a + r.qr, 0), card: out.reduce((a, r) => a + r.card, 0), nopay: out.reduce((a, r) => a + r.nopay, 0), total, count: out.reduce((a, r) => a + r.count, 0), share: total ? 1 : 0});
    return out;
  }
});

dash.calc('inctype', {
  title: 'Поступления по видам',
  description: 'За что поступили деньги (проживание, предоплата, трансфер, мини-бар и т.д.) за выбранный период.',
  inputs: ['ops'],
  fn: (ops) => {
    const sel = window.kxPick([...new Set(ops.map((r) => r.date))].sort(), dash.params().day || 'last');
    const m = new Map();
    ops.filter((r) => sel.includes(r.date) && r.kind === 'Приход' && r.currency === 'KGS' && !NOT_REVENUE.includes(r.category)).forEach((r) => {
      const row = m.get(r.category) || {category: r.category, cash: 0, card: 0, total: 0};
      if (r.method === 'Наличные') row.cash += +r.amount_kgs; else row.card += +r.amount_kgs;
      row.total += +r.amount_kgs;
      m.set(r.category, row);
    });
    const out = [...m.values()].sort((a, b) => b.total - a.total);
    const total = out.reduce((a, r) => a + r.total, 0);
    out.forEach((r) => { r.share = total ? r.total / total : 0; });
    return out;
  }
});

dash.calc('incdaily', {
  title: 'Поступления по дням и источникам',
  description: 'Каждый день выбранного периода: наличные и безнал по банкам, в сомах.',
  inputs: ['ops', 'daily'],
  fn: (ops, daily) => {
    const sel = window.kxPick(daily.map((d) => d.date), dash.params().day || 'last');
    const KEY = {'Наличные': 'cash', 'Оптима': 'optima', 'KICB': 'kicb', 'ККБ': 'kkb', 'Бакай': 'bakai', 'MBank': 'mbank', 'Dingo': 'dingo', 'Директор QR': 'dirqr', 'Не указан': 'unknown'};
    const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    const blank = () => ({cash: 0, optima: 0, kicb: 0, kkb: 0, bakai: 0, mbank: 0, dingo: 0, dirqr: 0, unknown: 0, total: 0, usd: 0, eur: 0, rub: 0});
    const rows = daily.filter((d) => sel.includes(d.date)).map((d) => ({day: d.day, date: d.date, wd: WD[new Date(d.date + 'T00:00:00Z').getUTCDay()], ...blank()}));
    const tot = {day: 'Итого', date: '', wd: '', ...blank()};
    ops.filter((r) => sel.includes(r.date) && r.kind === 'Приход' && !NOT_REVENUE.includes(r.category)).forEach((r) => {
      const row = rows.find((x) => x.date === r.date);
      const fx = window.KX_FX[r.currency];
      if (fx) { row[fx[0]] += +r.amount; tot[fx[0]] += +r.amount; return; }
      if (r.currency !== 'KGS') return;
      const k = KEY[srcOf(r)];
      row[k] += +r.amount_kgs; row.total += +r.amount_kgs; tot[k] += +r.amount_kgs; tot.total += +r.amount_kgs;
    });
    return rows.length > 1 ? [...rows, tot] : rows;
  }
});

dash.calc('expcat', {
  title: 'Расходы по статьям',
  description: 'Выдачи из кассы в сомах за выбранный период; размен и сдача отмечены отдельно.',
  inputs: ['ops'],
  fn: (ops) => {
    const sel = window.kxPick([...new Set(ops.map((r) => r.date))].sort(), dash.params().day || 'last');
    const m = new Map();
    ops.filter((r) => sel.includes(r.date) && r.kind === 'Расход' && r.currency === 'KGS')
      .forEach((r) => m.set(r.category, (m.get(r.category) || 0) + (+r.amount_kgs)));
    return [...m].map(([category, amount]) => ({category, amount, counted: !NOT_COST.includes(category)}))
      .sort((a, b) => (b.counted - a.counted) || (b.amount - a.amount));
  }
});

dash.calc('expdaily', {
  title: 'Расходы по дням и статьям',
  description: 'Каждый день выбранного периода: выдачи из кассы по статьям, в сомах. Размен, сдача и инкассация — отдельной колонкой, в итог не входят.',
  inputs: ['ops', 'daily'],
  fn: (ops, daily) => {
    const sel = window.kxPick(daily.map((d) => d.date), dash.params().day || 'last');
    const KEY = {'Закуп': 'zakup', 'Авансы и выдачи': 'avans', 'Вода': 'voda', 'Трансфер': 'transfer', 'Хозрасходы': 'hoz', 'Возврат гостю': 'refund'};
    const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    const blank = () => ({zakup: 0, avans: 0, voda: 0, transfer: 0, hoz: 0, refund: 0, total: 0, excluded: 0});
    const rows = daily.filter((d) => sel.includes(d.date)).map((d) => ({day: d.day, date: d.date, wd: WD[new Date(d.date + 'T00:00:00Z').getUTCDay()], ...blank()}));
    const tot = {day: 'Итого', date: '', wd: '', ...blank()};
    ops.filter((r) => sel.includes(r.date) && r.kind === 'Расход' && r.currency === 'KGS').forEach((r) => {
      const row = rows.find((x) => x.date === r.date);
      const v = +r.amount_kgs;
      if (NOT_COST.includes(r.category)) { row.excluded += v; tot.excluded += v; return; }
      const k = KEY[r.category] || 'hoz';
      row[k] += v; row.total += v; tot[k] += v; tot.total += v;
    });
    return rows.length > 1 ? [...rows, tot] : rows;
  }
});

dash.calc('week', {
  title: 'Неделя по дням',
  description: 'Семь дней выбранной недели (пн–вс): поступления наличными и безналом, расходы и наличные в кассе на конец дня.',
  inputs: ['daily'],
  fn: (daily) => {
    const days = window.kxWeek(daily.map((d) => d.date), dash.params().week);
    const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
    return days.map((date, i) => {
      const d = daily.find((x) => x.date === date);
      return {date, day: date.slice(8, 10) + '.' + date.slice(5, 7), wd: WD[i], has: !!d,
        cash: d ? d.cash : 0, card: d ? d.card : 0, income: d ? d.income : 0, expense: d ? d.expense : 0,
        close: d ? d.close : null, usd_in: d ? d.usd_in : 0};
    });
  }
});

dash.calc('weekin', {
  title: 'Поступления за неделю по дням',
  description: 'Строки — источники (наличные и банки), колонки — дни недели с понедельника, в сомах.',
  inputs: ['ops', 'daily'],
  fn: (ops, daily) => {
    const days = window.kxWeek(daily.map((d) => d.date), dash.params().week);
    const ORDER = SOURCES;
    const blank = (source) => ({source, d0: 0, d1: 0, d2: 0, d3: 0, d4: 0, d5: 0, d6: 0, total: 0});
    const rows = ORDER.map(blank), tot = blank('Итого поступлений');
    const fxRows = Object.keys(window.KX_FX).map((cur) => [cur, blank(window.KX_FX[cur][1] + ', ' + cur + ' (не в итоге)')]);
    ops.filter((r) => days.includes(r.date) && r.kind === 'Приход' && !NOT_REVENUE.includes(r.category)).forEach((r) => {
      const k = 'd' + days.indexOf(r.date);
      const fx = fxRows.find((x) => x[0] === r.currency);
      if (fx) { fx[1][k] += +r.amount; fx[1].total += +r.amount; return; }
      if (r.currency !== 'KGS') return;
      const row = rows[ORDER.indexOf(srcOf(r))];
      row[k] += +r.amount_kgs; row.total += +r.amount_kgs; tot[k] += +r.amount_kgs; tot.total += +r.amount_kgs;
    });
    const out = rows.filter((r) => r.total);
    out.push(tot);
    fxRows.forEach(([, row]) => { if (row.total) out.push(row); });
    return out;
  }
});

dash.calc('weekout', {
  title: 'Расходы за неделю по дням',
  description: 'Строки — статьи расходов, колонки — дни недели с понедельника, в сомах; ниже — наличные в кассе на конец дня.',
  inputs: ['ops', 'daily'],
  fn: (ops, daily) => {
    const days = window.kxWeek(daily.map((d) => d.date), dash.params().week);
    const ORDER = ['Закуп', 'Авансы и выдачи', 'Вода', 'Трансфер', 'Хозрасходы', 'Возврат гостю'];
    const blank = (category) => ({category, d0: 0, d1: 0, d2: 0, d3: 0, d4: 0, d5: 0, d6: 0, total: 0});
    const rows = ORDER.map(blank), tot = blank('Итого расходов'), excl = blank('Размен, сдача, инкассация (не в итоге)');
    ops.filter((r) => days.includes(r.date) && r.kind === 'Расход' && r.currency === 'KGS').forEach((r) => {
      const k = 'd' + days.indexOf(r.date), v = +r.amount_kgs;
      if (NOT_COST.includes(r.category)) { excl[k] += v; excl.total += v; return; }
      const row = rows[ORDER.indexOf(r.category)] || rows[4];
      row[k] += v; row.total += v; tot[k] += v; tot.total += v;
    });
    const out = rows.filter((r) => r.total);
    out.push(tot);
    if (excl.total) out.push(excl);
    const close = blank('Наличные в кассе на конец дня');
    days.forEach((date, i) => { const d = daily.find((x) => x.date === date); close['d' + i] = d ? d.close : null; });
    const lastDay = days.slice().reverse().find((date) => daily.some((x) => x.date === date));
    close.total = lastDay ? daily.find((x) => x.date === lastDay).close : null;
    out.push(close);
    return out;
  }
});
dash.calc('weektot', {
  title: 'Неделя против прошлой',
  description: 'Поступления и расходы выбранной недели и тех же дней неделей раньше.',
  inputs: ['daily'],
  fn: (daily) => {
    const days = window.kxWeek(daily.map((d) => d.date), dash.params().week);
    const back = (iso) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 7); return d.toISOString().slice(0, 10); };
    const cur = daily.filter((d) => days.includes(d.date));
    const pd = cur.map((d) => back(d.date));
    const prev = daily.filter((d) => pd.includes(d.date));
    const s = (rs, k) => rs.reduce((a, r) => a + r[k], 0);
    return [{income: s(cur, 'income'), expense: s(cur, 'expense'), days: cur.length,
      prev_income: s(prev, 'income'), prev_expense: s(prev, 'expense'), prev_days: prev.length}];
  }
});

dash.calc('forecast', {
  title: 'Прогноз на месяц',
  description: 'Месяц выбранного периода: средний день и прогноз поступлений и расходов до конца месяца (средний день × оставшиеся дни).',
  inputs: ['daily'],
  fn: (daily) => {
    const month = window.kxMonth(daily.map((d) => d.date), dash.params().day || 'last');
    const rows = month ? daily.filter((d) => d.month === month) : [];
    if (!rows.length) return [];
    const MN = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
    const dim = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
    const lastDom = +rows[rows.length - 1].date.slice(8, 10);
    const n = rows.length, left = Math.max(0, dim - lastDom);
    const s = (k) => rows.reduce((a, r) => a + r[k], 0);
    const income = s('income'), expense = s('expense');
    return [{month, name: MN[+month.slice(5, 7) - 1] + ' ' + month.slice(0, 4), dim, days: n, last_dom: lastDom, left,
      income, expense, avg_income: income / n, avg_expense: expense / n,
      f_income: income + income / n * left, f_expense: expense + expense / n * left, done: left === 0}];
  }
});

dash.calc('weekdays', {
  title: 'По дням недели',
  description: 'Средние поступления и расходы за один день для каждого дня недели, по всем данным.',
  inputs: ['daily'],
  fn: (daily) => {
    const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
    const FULL = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
    const PO = ['понедельникам', 'вторникам', 'средам', 'четвергам', 'пятницам', 'субботам', 'воскресеньям'];
    return WD.map((wd, i) => {
      const rs = daily.filter((d) => (new Date(d.date + 'T00:00:00Z').getUTCDay() + 6) % 7 === i);
      const n = rs.length;
      const a = (k) => n ? rs.reduce((x, r) => x + r[k], 0) / n : 0;
      return {wd, name: FULL[i], po: PO[i], n, cash: a('cash'), card: a('card'), income: a('income'), expense: a('expense')};
    });
  }
});

dash.calc('cashiers', {
  title: 'Кассиры за период',
  description: 'По кассиру, сдавшему смену: число смен, поступления и расходы, смены с замечаниями, недостача и излишек по остатку, безнал без банка.',
  inputs: ['shifts', 'ops'],
  fn: (shifts, ops) => {
    const sel = window.kxPick([...new Set(shifts.map((s) => s.date))].sort(), dash.params().day || 'last');
    const m = new Map();
    shifts.filter((s) => sel.includes(s.date)).forEach((s) => {
      const name = s.handed_by || 'Не указан';
      const r = m.get(name) || {name, shifts: 0, income: 0, cash: 0, card: 0, expense: 0, issues: 0, short: 0, surplus: 0, nobank: 0};
      r.shifts += 1;
      ops.filter((x) => x.date === s.date && x.shift === s.shift).forEach((x) => {
        const v = +x.amount_kgs;
        if (x.kind === 'Приход' && x.currency === 'KGS' && !NOT_REVENUE.includes(x.category)) {
          r.income += v;
          if (x.method === 'Наличные') r.cash += v; else { r.card += v; if (x.channel === 'Не указан') r.nobank += 1; }
        }
        if (x.kind === 'Расход' && x.currency === 'KGS' && !NOT_COST.includes(x.category)) r.expense += v;
      });
      if (s.notes) r.issues += 1;
      if (s.diff_kgs != null) { if (s.diff_kgs < 0) r.short += -s.diff_kgs; else r.surplus += s.diff_kgs; }
      m.set(name, r);
    });
    return [...m.values()].map((r) => ({...r, avg: r.shifts ? r.income / r.shifts : 0})).sort((a, b) => b.income - a.income);
  }
});

dash.calc('expmonth', {
  title: 'Расходы месяца по статьям',
  description: 'Месяц выбранного периода: сколько выдано по каждой статье и сколько будет к концу месяца при том же темпе.',
  inputs: ['ops', 'daily'],
  fn: (ops, daily) => {
    const month = window.kxMonth(daily.map((d) => d.date), dash.params().day || 'last');
    const rows = month ? daily.filter((d) => d.month === month) : [];
    const ORDER = ['Закуп', 'Авансы и выдачи', 'Вода', 'Трансфер', 'Хозрасходы', 'Возврат гостю'];
    if (!rows.length) return [];
    const dim = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
    const left = Math.max(0, dim - +rows[rows.length - 1].date.slice(8, 10)), n = rows.length;
    const spent = ORDER.map(() => 0);
    ops.filter((r) => r.date.slice(0, 7) === month && r.kind === 'Расход' && r.currency === 'KGS' && !NOT_COST.includes(r.category)).forEach((r) => {
      const k = ORDER.indexOf(r.category);
      spent[k < 0 ? 4 : k] += +r.amount_kgs;
    });
    return ORDER.map((category, i) => ({category, month, spent: spent[i], forecast: spent[i] + spent[i] / n * left}));
  }
});

// Вкладка «Авансы и выдачи»
window.kxPerson = (r) => {
  const raw = String(r.item || '').trim() && !/^\s*аванс\s*$/i.test(r.item) ? r.item : (r.note || '');
  const t = String(raw).replace(/\(.*?\)/g, ' ').replace(/аванс\S*/gi, ' ').replace(/[\s ]+/g, ' ').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : 'Без имени';
};

dash.calc('avans', {
  title: 'Авансы по сотрудникам',
  description: 'Сколько выдано из кассы авансами каждому сотруднику за выбранный период, в сомах.',
  inputs: ['ops'],
  fn: (ops) => {
    const sel = window.kxPick([...new Set(ops.map((r) => r.date))].sort(), dash.params().day || 'last');
    const m = new Map();
    ops.filter((r) => sel.includes(r.date) && r.kind === 'Расход' && r.category === 'Авансы и выдачи').forEach((r) => {
      const name = window.kxPerson(r);
      const x = m.get(name) || {name, count: 0, amount: 0, last: '', last_date: ''};
      x.count++; x.amount += +r.amount_kgs;
      if (r.date >= x.last_date) { x.last_date = r.date; x.last = r.day; }
      m.set(name, x);
    });
    const rows = [...m.values()].sort((a, b) => b.amount - a.amount);
    if (rows.length > 1) rows.push({name: 'Итого', count: rows.reduce((a, r) => a + r.count, 0), amount: rows.reduce((a, r) => a + r.amount, 0), last: '', last_date: ''});
    return rows;
  }
});

dash.calc('incsum', {
  title: 'Инкассация за период',
  description: 'Сколько наличных сдано из кассы владельцу или бухгалтеру за выбранный период: сумма (валюта по курсу из листа смены), сколько раз и в среднем за раз.',
  inputs: ['ops'],
  fn: (ops) => {
    const sel = window.kxPick([...new Set(ops.map((r) => r.date))].sort(), dash.params().day || 'last');
    const list = ops.filter((r) => sel.includes(r.date) && r.kind === 'Расход' && r.category === 'Инкассация');
    const total = list.reduce((a, r) => a + (+r.amount_kgs), 0);
    const last = list.length ? list[list.length - 1] : null;
    const by = (cur) => list.filter((r) => r.currency === cur).reduce((a, r) => a + (+r.amount), 0);
    // Одна сдача кассы в нескольких валютах — это одна строка листа, считаем её за один раз
    const count = new Set(list.map((r) => r.sheet + '|' + r.row_no)).size;
    return [{total, count, avg: count ? total / count : 0, last: last ? last.day : null, kgs: by('KGS'), usd: by('USD'), eur: by('EUR'), rub: by('RUB')}];
  }
});

// Вкладка «Сводка»: ошибки в ежедневной сводке по номерам
window.kxToday = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
dash.calc('roomerr', {
  title: 'Ошибки в сводке по номерам',
  description: 'Что в ежедневной сводке не сходится: даты заезда и выезда, отметка «с/о», число гостей, заезд в занятый номер, дата вверху листа, нет листа на сегодня.',
  inputs: ['rooms'],
  fn: (rooms) => {
    const dm = (iso) => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) : '';
    const dmy = (iso) => iso ? dm(iso) + '.' + iso.slice(0, 4) : '';
    const CO = /[сc]\s*\/\s*[оo]/i;
    const out = [];
    const add = (date, rs, level, text) => out.push({id: date + '|' + out.length, date, rooms: rs, level, text});
    const days = [...new Set(rooms.map((r) => r.date))].sort();
    const today = window.kxToday();
    if (days.length && today >= days[0] && !days.includes(today)) add(today, [], 'error', 'Листа сводки на сегодня (' + dmy(today) + ') нет. Ресепшен заполняет его каждое утро.');
    days.forEach((day) => {
      const rows = rooms.filter((r) => r.date === day);
      const h = rows.find((r) => r.head_date);
      if (h && h.head_date !== day) add(day, [], 'check', 'Вверху листа стоит дата ' + dmy(h.head_date) + ', а лист за ' + dmy(day) + '. Похоже, лист скопировали и не поменяли дату.');
      const names = new Map();
      rows.forEach((r) => {
        const co = !!(r.note && CO.test(r.note));
        if (r.guest) {
          if (!r.check_in || !r.check_out) add(day, [r.room], 'error', 'Не указана дата ' + (!r.check_in && !r.check_out ? 'заезда и выезда' : !r.check_in ? 'заезда' : 'выезда') + '.');
          if (r.check_in && r.check_out && r.check_in > r.check_out) add(day, [r.room], 'error', 'Дата заезда ' + dm(r.check_in) + ' позже даты выезда ' + dm(r.check_out) + '.');
          else {
            if (r.check_in && r.check_in > day) add(day, [r.room], 'error', 'Гость записан в номер, но заезд только ' + dm(r.check_in) + '.');
            if (r.check_out && r.check_out < day) add(day, [r.room], 'error', 'Дата выезда ' + dm(r.check_out) + ' уже прошла, а гость всё ещё в сводке.');
          }
          if (co && r.check_out && r.check_out > day) add(day, [r.room], 'check', 'Стоит отметка выезда «с/о», а дата выезда ' + dm(r.check_out) + '.');
          if (!co && r.check_out === day) add(day, [r.room], 'check', 'Выезд сегодня, но нет отметки «с/о».');
          if (!r.pax) add(day, [r.room], 'check', 'Не указано, сколько гостей (PAX).');
          const k = r.guest.toLowerCase().replace(/\s+/g, ' ').trim();
          names.set(k, [...(names.get(k) || []), r.room]);
        }
        if (r.arr_guest) {
          if (!r.arr_in || !r.arr_out) add(day, [r.room], 'error', 'У заезжающего гостя не указаны даты заезда и выезда.');
          else if (r.arr_in !== day) add(day, [r.room], 'check', 'Заезд записан на ' + dm(r.arr_in) + ', а лист за ' + dm(day) + '.');
          if (r.status === 'Ремонт') add(day, [r.room], 'error', 'Номер на ремонте, а в него записан заезд.');
          else if (r.guest && r.status === 'Занят') add(day, [r.room], 'error', 'В номер записан заезд, а прежний гость живёт до ' + (dm(r.check_out) || '?') + ' и выезд не отмечен.');
          if (!r.arr_pax) add(day, [r.room], 'check', 'У заезжающего не указано, сколько гостей.');
        }
      });
      names.forEach((rs) => { if (rs.length > 1) add(day, rs, 'check', 'Один и тот же гость записан в номерах ' + rs.join(' и ') + '. Проверьте, не ошибка ли.'); });
    });
    return out;
  }
});

// Вкладка «Нестыковки»: все недостачи, излишки, несходства и аномалии по кассе
dash.calc('anom', {
  title: 'Нестыковки по кассе',
  description: 'Недостачи и излишки, несходства в сменах, двойные записи, безнал без банка, расходы без описания, крупные расходы, повторы оплат, пропущенные смены.',
  inputs: ['shifts', 'ops'],
  fn: (shifts, ops) => {
    const out = [];
    const f0 = (v) => Math.round(+v).toLocaleString('ru-RU').replace(/,/g, ' ');
    const add = (o) => out.push(Object.assign({level: 'check', amount: null, who: '', key: '', room: ''}, o));
    const sh = shifts.slice().sort((a, b) => (a.date + a.shift < b.date + b.shift ? -1 : 1));
    // Смены: разбираем замечания загрузчика
    const today0 = window.kxToday();
    sh.forEach((s, si) => {
      if (s.date > today0) return; // лист на завтра создан заранее — проверять нечего
      const base = {date: s.date, day: s.day, key: s.key, who: s.handed_by || '', sheet: s.sheet};
      // Неверный остаток на начало: если взять то, что сдала прошлая смена, касса сходится
      const pv = sh[si - 1], pvClose = pv ? (pv.rec_kgs == null || (+pv.rec_kgs === 0 && +pv.calc_kgs > 0) ? +pv.calc_kgs : +pv.rec_kgs) : null;
      const startGap = pv ? +s.start_kgs - pvClose : 0;
      const startErr = pv && Math.abs(startGap) >= 1 && s.rec_kgs != null && Math.abs((+s.rec_kgs - +s.calc_kgs) + startGap) < 1;
      // Остаток 0 при деньгах по расчёту — это не вписанный остаток, а не недостача на всю сумму
      const nx = sh[si + 1], unfilled = +s.rec_kgs === 0 && +s.calc_kgs > 0;
      const handedOk = nx && Math.abs(+nx.start_kgs - +s.calc_kgs) < 1;
      (s.notes || '').split('; ').filter(Boolean).forEach((n) => {
        const rm = n.match(/^Строка (\d+)/);
        base.k = 'S|' + s.sheet + '|' + (rm ? 'row' + rm[1] + '|' : '') + n.replace(/[\d\s\u00a0,.-]+/g, '').slice(0, 24);
        const open = s.date >= window.kxToday() && !nx; // смена идёт сейчас (следующей ещё нет): остаток впишут, когда её закроют
        if (/^Остаток KGS не записан/.test(n)) add(Object.assign({}, base, {group: 'Касса', type: 'Остаток не записан', level: open ? 'check' : 'error', text: n + (open ? '. Смена ещё не закрыта.' : '')}));
        else if (/^Остаток KGS/.test(n) && unfilled) add(Object.assign({}, base, {group: 'Касса', type: 'Остаток не вписан', level: 'check', amount: +s.calc_kgs,
          text: 'В строке «Остаток» записано 0, а по расчёту в кассе ' + f0(s.calc_kgs) + ' сом. ' + (handedOk ? 'Следующая смена приняла ровно ' + f0(nx.start_kgs) + ' сом: деньги, скорее всего, на месте.'
            : nx ? 'Следующая смена приняла ' + f0(nx.start_kgs) + ' сом.' : 'Следующей смены ещё нет: возможно, смена не закрыта.')}));
        else if (/^Остаток KGS/.test(n) && startErr) add(Object.assign({}, base, {group: 'Касса', type: 'Неверный остаток на начало', level: 'check', amount: Math.abs(startGap),
          text: 'Смена ' + pv.key + ' сдала ' + f0(pvClose) + ' сом, а эта смена записала, что приняла ' + f0(s.start_kgs) + '. Если взять ' + f0(pvClose) + ', касса сходится до сома: денег не пропало, ошибка в строке «приняли на начало».'}));
        else if (/^Остаток KGS/.test(n)) {
          const d = +s.diff_kgs;
          add(Object.assign({}, base, {group: 'Касса', type: d < 0 ? 'Недостача' : 'Излишек', level: d < 0 ? 'error' : 'check', amount: Math.abs(d), text: n}));
        } else if (/^Остаток (USD|EUR|RUB) /.test(n)) {
          const cur = n.slice(8, 11), fx = window.KX_FX[cur], calc = +s['calc_' + fx[0]], rec = s['rec_' + fx[0]];
          const typo = rec != null && nx && Math.abs(+nx['start_' + fx[0]] - calc) < 1;
          add(Object.assign({}, base, {group: 'Касса', type: fx[1] + ' не сходятся', cur,
            text: n + (typo ? '. Следующая смена приняла ' + f0(calc) + ' ' + fx[2] + ', ровно по расчёту: похоже, остаток просто не обновили.' : open && rec == null ? '. Смена ещё не закрыта.' : '')}));
        } else if (/^Следующая смена.*(USD|EUR|RUB)/.test(n)) add(Object.assign({}, base, {group: 'Касса', type: 'Передача валюты', cur: n.match(/USD|EUR|RUB/)[0], text: n}));
        else if (/^Итог карт/.test(n)) add(Object.assign({}, base, {group: 'Поступления', type: 'Итог карт не сходится', amount: Math.abs((+s.rec_card || 0) - (+s.card || 0)), text: n}));
        else if (/^Следующая смена/.test(n) && unfilled && handedOk) return;
        else if (/^Следующая смена/.test(n)) add(Object.assign({}, base, {group: 'Касса', type: 'Передача смены', text: n}));
        else if (/^Смена не принята/.test(n)) add(Object.assign({}, base, {group: 'Касса', type: 'Смена не принята', text: n}));
        else if (/дважды/.test(n)) { const m = n.match(/: ([\d\s ]+) сом/); add(Object.assign({}, base, {group: 'Поступления', type: 'Двойная запись', level: 'error', amount: m ? +m[1].replace(/\D/g, '') : null, text: n})); }
        else if (/проверьте колонку/.test(n)) { const m = n.match(/: ([\d\s ]+) сом/); add(Object.assign({}, base, {group: 'Поступления', type: 'Наличные или QR?', amount: m ? +m[1].replace(/\D/g, '') : null, text: n})); }
        else add(Object.assign({}, base, {group: 'Касса', type: 'Замечание', text: n}));
      });
      if (+s.calc_kgs < 0) add(Object.assign({}, base, {k: 'S|' + s.sheet + '|minus', group: 'Касса', type: 'Минус в кассе', level: 'error', amount: Math.abs(+s.calc_kgs),
        text: 'Расчётный остаток ' + f0(s.calc_kgs) + ' сом: выдано больше, чем было в кассе. Возможно, приход не записан.'}));
    });
    // Пропущенные смены
    if (sh.length) {
      const have = new Map();
      sh.forEach((s) => have.set(s.date, (have.get(s.date) || []).concat(s.shift)));
      const d = new Date(sh[0].date + 'T00:00:00Z'), end = new Date(sh[sh.length - 1].date + 'T00:00:00Z');
      for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
        const iso = d.toISOString().slice(0, 10), got = have.get(iso) || [];
        const miss = ['А', 'В'].filter((x) => !got.includes(x));
        if (miss.length) add({k: 'M|' + iso, date: iso, day: iso.slice(8, 10) + '.' + iso.slice(5, 7), key: miss.map((x) => iso.slice(8, 10) + '.' + iso.slice(5, 7) + ' ' + x).join(', '),
          group: 'Касса', type: 'Нет листа смены', text: 'Нет листа ' + (miss.length === 2 ? 'обеих смен' : 'смены ' + miss[0]) + ' за этот день: деньги за смену не учтены.'});
      }
    }
    // Операции
    const who = new Map(sh.map((s) => [s.sheet, s.handed_by || '']));
    const costs = ops.filter((r) => r.kind === 'Расход' && r.currency === 'KGS' && !NOT_COST.includes(r.category));
    const med = {};
    [...new Set(costs.map((r) => r.category))].forEach((c) => {
      const v = costs.filter((r) => r.category === c).map((r) => +r.amount_kgs).sort((a, b) => a - b);
      med[c] = v.length ? v[Math.floor(v.length / 2)] : 0;
    });
    const seen = new Map(), nobank = new Map();
    ops.forEach((r) => {
      const base = {date: r.date, day: r.day, key: r.day + ' ' + r.shift, who: who.get(r.sheet) || '', room: r.item || '', sheet: r.sheet};
      if (r.kind === 'Приход' && r.method === 'Карта/QR' && r.channel === 'Не указан') {
        const x = nobank.get(r.sheet) || Object.assign({}, base, {k: 'B|' + r.sheet, room: '', rows: [], sum: 0});
        x.rows.push(r.row_no); x.sum += +r.amount_kgs; nobank.set(r.sheet, x);
      }
      if (r.channel === 'Директор QR')
        add(Object.assign({}, base, {k: 'D|' + r.id, group: 'Поступления', type: 'На QR директора', level: 'info', amount: +r.amount_kgs, text: 'Строка ' + r.row_no + ': оплата на личный QR директора.'}));
      if (r.kind === 'Расход' && !String(r.item || '').trim() && !String(r.note || '').trim())
        add(Object.assign({}, base, {k: 'E|' + r.id, group: 'Расходы', type: 'Расход без описания', amount: +r.amount_kgs, text: 'Строка ' + r.row_no + ': выдано ' + f0(r.amount) + ' ' + r.currency + ', но не написано, на что или кому.'}));
      if (r.kind === 'Расход' && r.currency === 'KGS' && !NOT_COST.includes(r.category)) {
        const m = med[r.category] || 0;
        if (+r.amount_kgs >= 20000 && +r.amount_kgs >= 5 * m)
          add(Object.assign({}, base, {k: 'L|' + r.id, group: 'Расходы', type: 'Крупный расход', amount: +r.amount_kgs,
            text: 'Строка ' + r.row_no + ': ' + r.category.toLowerCase() + ' ' + f0(r.amount_kgs) + ' сом, обычно по этой статье около ' + f0(m) + '. Проверьте, есть ли чек.'}));
      }
      if (r.kind === 'Приход' && /^\d{3}/.test(String(r.item || '')) && +r.amount_kgs > 0) {
        const k = r.date + '|' + r.item + '|' + r.amount + '|' + r.method + '|' + r.currency;
        if (seen.has(k)) {
          const p = seen.get(k);
          if (p.id.split('|')[1] !== r.id.split('|')[1] || p.sheet !== r.sheet)
            add(Object.assign({}, base, {k: 'R|' + r.id, group: 'Поступления', type: 'Возможный повтор', amount: +r.amount_kgs,
              text: 'Номер ' + r.item + ': ' + f0(r.amount) + ' ' + r.currency + ' (' + r.method.toLowerCase() + ') записано дважды за день: смены ' + p.day + ' ' + p.shift + ' и ' + r.day + ' ' + r.shift + '. Проверьте, не повтор ли.'}));
        } else seen.set(k, r);
      }
    });
    nobank.forEach((x) => add(Object.assign(x, {group: 'Поступления', type: 'Безнал без банка', amount: x.sum,
      text: (x.rows.length > 1 ? 'Строки ' + x.rows.join(', ') + ': ' + x.rows.length + ' оплат' : 'Строка ' + x.rows[0] + ': оплата') + ' картой/QR на ' + f0(x.sum) + ' сом без банка. Не сверить с выпиской.'})));
    const rank = {error: 0, check: 1, info: 2};
    return out.map((x, i) => Object.assign(x, {id: i + 1})).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : rank[a.level] - rank[b.level]));
  }
});

// Табель: разбор клеток и сверка с кассой
const TR = {а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ы: 'y', э: 'e', ю: 'yu', я: 'ya', ү: 'u', ө: 'o', ң: 'n', ь: '', ъ: ''};
const HG = {А: 'a', В: 'b', Е: 'e', К: 'k', М: 'm', Н: 'h', О: 'o', Р: 'p', С: 'c', Т: 't', Х: 'x', а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ı: 'i'};
window.kxNameKey = (name) => {
  const s = String(name || '').trim();
  const latin = /[a-z]/i.test(s);
  return [...s].map((ch) => latin ? (HG[ch] || ch) : (TR[ch.toLowerCase()] != null ? TR[ch.toLowerCase()] : ch)).join('').toLowerCase().replace(/[^a-z]/g, '');
};
// Строка табеля пришла из «ИИ-консьержа» (её пишет загрузчик, loader/concierge_tabel.py): на сайте её не меняют
window.kxFromConcierge = (r) => String((r && r.id) || '').includes('|c:');
// Строки табеля для показа и расчётов. Если человек есть в табеле консьержа, его пустая ручная строка за тот же месяц
// лишняя (например, осталась от «+ Новый месяц»): она скрыта, в базе не трогается. Заполненная ручная строка остаётся.
window.kxTabRows = (rows) => {
  const con = rows.filter(window.kxFromConcierge);
  if (!con.length) return rows;
  const filled = (r) => Object.values(r.days || {}).some((v) => String(v == null ? '' : v).trim() !== '');
  return rows.filter((r) => window.kxFromConcierge(r) || filled(r) || !con.some((c) => c.month === r.month && window.kxSameName(c.name, r.name)));
};
// Клетка табеля → {kind: work|off|train|mark|empty, hours}
window.kxCell = (v) => {
  const t = String(v || '').trim().toLowerCase();
  if (!t) return {kind: 'empty', hours: 0};
  if (t === 'off' || t === 'вых' || t === 'в') return {kind: 'off', hours: 0};
  if (/^[cс]т/.test(t)) return {kind: 'train', hours: 0};
  if (/^увол/.test(t)) return {kind: 'fired', hours: 0};
  // отметки из табеля «ИИ-консьержа»: отпуск, больничный, не вышел
  if (t === 'отп') return {kind: 'mark', hours: 0, text: 'отпуск', short: 'О'};
  if (t === 'б/л') return {kind: 'mark', hours: 0, text: 'больничный', short: 'Б'};
  if (t === 'н') return {kind: 'mark', hours: 0, text: 'не вышел', short: 'Н'};
  if (/^[\d.,+\s]+$/.test(t)) { const h = t.split('+').reduce((a, x) => a + (parseFloat(x.replace(',', '.')) || 0), 0); return h > 0 ? {kind: 'work', hours: h} : {kind: 'off', hours: 0}; }
  return {kind: 'mark', hours: 0, text: String(v).trim()};
};
window.kxTabMatcher = (tab) => {
  const byMonth = new Map();
  tab.forEach((t) => byMonth.set(t.month, (byMonth.get(t.month) || []).concat(t)));
  const tok = (t) => t._tok || (t._tok = t.name.split(/\s+/).map(window.kxNameKey));
  return (month, cashName) => {
    const list = byMonth.get(month) || [], k = window.kxNameKey(cashName);
    if (!k || k.length < 3) return null;
    const ex = list.filter((t) => tok(t).includes(k));
    const pick = (arr) => arr.find((t) => /recep|fom|host/i.test(t.position)) || arr[0];
    if (ex.length) return pick(ex);
    const pre = list.filter((t) => tok(t).some((x) => x.length >= 3 && (x.startsWith(k) || k.startsWith(x))));
    return pre.length === 1 ? pre[0] : null;
  };
};
// Для каждой строки табеля: сколько смен человек сдал в кассе и сколько авансов получил из кассы
dash.calc('tablink', {
  title: 'Табель и касса',
  description: 'Для каждой строки табеля: смен, сданных этим человеком по кассе, и авансов, выданных ему из кассы за месяц.',
  inputs: ['tabsum', 'shifts', 'ops'],
  fn: (tab, shifts, ops) => {
    const findT = window.kxTabMatcher(tab), m = new Map();
    const get = (id) => m.get(id) || (m.set(id, {id, cash_shifts: 0, cash_adv: 0}), m.get(id));
    shifts.forEach((s) => { if (!s.handed_by) return; const t = findT(s.date.slice(0, 7), s.handed_by); if (t) get(t.id).cash_shifts++; });
    ops.filter((r) => r.kind === 'Расход' && r.category === 'Авансы и выдачи').forEach((r) => {
      const nm = window.kxPerson ? window.kxPerson(r) : r.item;
      const t = findT(r.date.slice(0, 7), String(nm).split(/\s+/)[0]);
      if (t) get(t.id).cash_adv += +r.amount_kgs;
    });
    return [...m.values()];
  }
});
dash.calc('tabsum', {
  title: 'Табель: итоги по сотрудникам',
  description: 'По каждому сотруднику и месяцу: рабочих дней, смен (часы ÷ норма), часов, выходных, стажировок, пометок; «Кол-во смен» и аванс из таблицы.',
  inputs: ['tabel'],
  fn: (rows) => window.kxTabRows(rows).map((r) => {
    const norm = +r.norm_hours || 12, o = {work: 0, off: 0, train: 0, fired: 0, mark: 0, empty: 0, hours: 0, marks: [], done: 0, done_h: 0};
    const today = window.kxToday ? window.kxToday() : '9999';
    for (let d = 1; d <= (r.ndays || 31); d++) {
      const c = window.kxCell((r.days || {})[String(d)]);
      o[c.kind]++; o.hours += c.hours;
      if (c.kind === 'work' && r.month + '-' + String(d).padStart(2, '0') <= today) { o.done++; o.done_h += c.hours; }
      if (c.kind === 'mark') o.marks.push(d + ': ' + c.text);
      if (c.kind === 'fired' && !o.fired_day) { o.fired_day = d; o.marks.unshift('уволен(а) с ' + d + ' числа'); }
    }
    return {id: r.id, month: r.month, row_no: r.row_no, name: r.name, position: r.position || '', norm, days: r.days || {}, ndays: r.ndays || 31,
      fired: o.fired, work: o.work, done: o.done, done_shifts: Math.round(o.done_h / norm * 100) / 100, off: o.off, train: o.train, mark: o.mark, empty: o.empty, hours: o.hours, shifts: Math.round(o.hours / norm * 100) / 100,
      sheet_total: r.sheet_total == null ? null : +r.sheet_total, advance: r.advance == null ? null : +r.advance, note: r.note || '', marks: o.marks,
      key: window.kxNameKey(r.name), con: window.kxFromConcierge(r), loaded_at: r.loaded_at || null};
  })
});
dash.calc('tabanom', {
  title: 'Табель: нестыковки',
  description: 'Итог смен в табеле не совпадает с днями; по кассе человек сдал смену, а в табеле у него выходной; в табеле ресепшен работал, а в кассе его нет; авансов из кассы больше, чем в табеле.',
  inputs: ['tabsum', 'shifts', 'tablink'],
  fn: (tab, shifts, link) => {
    const out = [];
    const f0 = (v) => Math.round(+v).toLocaleString('ru-RU').replace(/,/g, ' ');
    const dm = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7);
    const add = (o) => out.push(Object.assign({group: 'Табель', level: 'check', amount: null, key: '', who: ''}, o));
    tab.forEach((t) => {
      if (t.sheet_total != null && Math.abs(t.sheet_total - t.shifts) > 0.25)
        add({k: 'T|' + t.id + '|total', date: t.month + '-' + String(t.ndays).padStart(2, '0'), day: t.month.slice(5) + '.' + t.month.slice(0, 4), who: t.name, key: 'месяц', type: 'Итог смен не сходится',
          text: t.name + ': в табеле «Кол-во смен» ' + t.sheet_total + ', а по дням ' + t.shifts + ' (' + t.hours + ' ч ÷ ' + t.norm + ').'});
    });
    // Сверка с кассой: кто сдал смену
    const findT = window.kxTabMatcher(tab);
    const cellOf = (t, iso) => window.kxCell(t.days[String(+iso.slice(8, 10))]);
    const months = new Set(tab.map((t) => t.month));
    const worked = new Map();
    shifts.forEach((s) => {
      const m = s.date.slice(0, 7);
      if (!months.has(m) || !s.handed_by) return;
      const t = findT(m, s.handed_by);
      if (!t) return;
      const key = t.id + '|' + s.date; worked.set(key, true);
      const c = cellOf(t, s.date);
      if (c.kind !== 'work' && c.kind !== 'train')
        add({k: 'T|' + s.sheet + '|cash', date: s.date, day: s.day, key: s.key, who: s.handed_by, type: 'Касса и табель',
          text: 'По кассе ' + s.handed_by + ' сдал(а) смену ' + s.key + ', а в табеле у «' + t.name + '» в этот день ' + (c.kind === 'off' ? '«off»' : c.kind === 'empty' ? 'пусто' : '«' + c.text + '»') + '.'});
    });
    shifts.forEach((s) => { const m = s.date.slice(0, 7); if (s.taken_by) { const t = findT(m, s.taken_by); if (t) worked.set(t.id + '|' + s.date, true); } });
    const cashDates = new Set(shifts.map((s) => s.date));
    tab.filter((t) => /recep/i.test(t.position)).forEach((t) => {
      const miss = [];
      let wd = 0;
      for (let d = 1; d <= t.ndays; d++) {
        const iso = t.month + '-' + String(d).padStart(2, '0');
        if (!cashDates.has(iso) || window.kxCell(t.days[String(d)]).kind !== 'work') continue;
        wd++;
        const prev = new Date(iso + 'T00:00:00Z'); prev.setUTCDate(prev.getUTCDate() - 1);
        const p = prev.toISOString().slice(0, 10);
        if (!worked.get(t.id + '|' + iso) && !worked.get(t.id + '|' + p)) miss.push(iso);
      }
      if (miss.length) add({k: 'T|' + t.id + '|nocash', date: miss[miss.length - 1], day: dm(miss[miss.length - 1]), key: t.month.slice(5) + '.' + t.month.slice(0, 4), who: t.name, type: 'Табель и касса',
        text: 'В табеле «' + t.name + '» ' + miss.length + ' из ' + wd + ' рабочих дней без смены в кассе (не сдавал(а) и не принимал(а)): ' + miss.map(dm).join(', ') + '.'});
    });
    // Авансы: из кассы против табеля
    const adv = new Map(link.map((x) => [x.id, x.cash_adv]));
    tab.forEach((t) => {
      const c = adv.get(t.id) || 0;
      if (c > (t.advance || 0) + 0.5)
        add({k: 'T|' + t.id + '|adv', date: t.month + '-' + String(t.ndays).padStart(2, '0'), day: t.month.slice(5) + '.' + t.month.slice(0, 4), who: t.name, key: 'месяц', type: 'Аванс не в табеле', amount: c - (t.advance || 0),
          text: t.name + ': из кассы выдано авансов ' + f0(c) + ' сом, а в табеле записано ' + f0(t.advance || 0) + '.'});
    });
    return out;
  }
});

// Одно ли это лицо: «Kylychbek uulu Taalai» ~ «Кылычбек уулу Таалайбек», «Kenenbaeva Zhanara» ~ «Кененбаева Жанара»
window.kxSameName = (a, b) => {
  const t = (x) => String(x || '').trim().split(/\s+/).map(window.kxNameKey).filter((w) => w.length >= 2 && !/^(uulu|kyzy)$/.test(w));
  const A = t(a), B = t(b);
  if (!A.length || !B.length) return false;
  const eq = (x, y) => x === y || (x.length >= 3 && y.length >= 3 && (x.startsWith(y) || y.startsWith(x)));
  const hits = A.filter((x) => B.some((y) => eq(x, y))).length;
  return hits >= Math.min(2, A.length, B.length);
};
window.kxPosKey = (p) => {
  const t = String(p || '').toLowerCase();
  if (/recep|ресеп/.test(t)) return 'reception';
  if (/bell|белл/.test(t)) return 'bellboy';
  if (/горнич|maid/.test(t)) return 'maid';
  if (/хк|hk|house|хаус/.test(t)) return 'hk';
  return t.replace(/[^a-zа-яё]/g, '');
};
dash.calc('payanom', {
  title: 'Ведомости ЗП: нестыковки',
  description: 'Ведомость против табеля и кассы: смены не совпадают с табелем, начислено не равно ставке × смены, к выплате не равно начислено минус авансы, из кассы выдано авансов больше, чем в ведомости.',
  inputs: ['payroll', 'tabsum', 'tablink'],
  fn: (pay, tab, link) => {
    const out = [], f0 = (v) => Math.round(+v).toLocaleString('ru-RU').replace(/,/g, ' ');
    const lk = new Map(link.map((x) => [x.id, x]));
    const last = (m) => m + '-' + String(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate()).padStart(2, '0');
    const add = (r, type, text, amount) => out.push({k: 'P|' + r.id + '|' + type, group: 'Табель', level: 'check', date: last(r.month), day: r.month.slice(5) + '.' + r.month.slice(0, 4),
      key: 'месяц', who: r.name, type, text: r.name + ': ' + text, amount: amount == null ? null : amount});
    pay.forEach((r) => {
      if (r.name === 'вакансия' || r.position === 'бонус с оборота') return;
      const t = tab.filter((x) => x.month === r.month && window.kxSameName(x.name, r.name));
      const tt = t.find((x) => window.kxPosKey(x.position) === window.kxPosKey(r.position)) || t[0];
      if (tt && r.shifts != null && Math.abs(+r.shifts - tt.shifts) > 0.5)
        add(r, 'Ведомость и табель', 'в ведомости ' + (+r.shifts) + ' смен, а по табелю ' + tt.shifts + '.');
      if (r.rate_num != null && +r.rate_num < 10000 && r.shifts != null && r.accrued != null && Math.abs(+r.rate_num * +r.shifts - +r.accrued) > 1)
        add(r, 'Начислено не сходится', 'начислено ' + f0(r.accrued) + ', а ставка ' + f0(r.rate_num) + ' × ' + (+r.shifts) + ' смен = ' + f0(+r.rate_num * +r.shifts) + '.', Math.abs(+r.rate_num * +r.shifts - +r.accrued));
      const adv = (+r.advance || 0) + (+r.extra_advance || 0);
      if (r.accrued != null && r.to_pay != null && Math.abs(+r.accrued - adv - +r.to_pay) > 1)
        add(r, 'К выплате не сходится', 'начислено ' + f0(r.accrued) + ' − авансы ' + f0(adv) + ' = ' + f0(+r.accrued - adv) + ', а к выплате записано ' + f0(r.to_pay) + '.', Math.abs(+r.accrued - adv - +r.to_pay));
      const l = tt ? lk.get(tt.id) : null;
      if (l && l.cash_adv > adv + 0.5)
        add(r, 'Аванс не в ведомости', 'из кассы выдано авансов ' + f0(l.cash_adv) + ' сом, а в ведомости ' + f0(adv) + '.', l.cash_adv - adv);
    });
    return out;
  }
});

// Запись бухгалтера в листе «Расходы», которая не расход: деньги перешли из кассы в сейф или обратно, размен, сдача.
// То же правило, что NOT_COST на вкладке «Расходы»: в суммы расходов такие записи не входят.
window.kxBuhMove = (r) => r.kind === 'out' && (/инкас|размен|конверт|^\s*сдача/i.test(r.category || '') || /^\s*(сдача|размен|конверт)/i.test(r.counterparty || '') || /возврат в кассу/i.test(r.note || ''));

// Сверка доходов: бухгалтер и ресепшен. Ресепшен пишет оплату в день, когда её принял, бухгалтер — когда деньги
// пришли на счёт. Поэтому сравниваются итоги за период, а сдвиг по дням ошибкой не считается.
const BUH_ACC = [[/оптима|optima/i, 'Оптима'], [/кисб|кицб|kicb|kisb/i, 'KICB'], [/бакай|bakai/i, 'Бакай'], [/мбанк|м-банк|mbank|m-bank/i, 'MBank'],
  [/ккб|kkb/i, 'ККБ'], [/dingo|динго/i, 'Dingo'], [/дир/i, 'Директор QR']];
// За сколько дней деньги доходят до бухгалтера: наличные и валюта — до недели (инкассация), безнал — до 4 дней (выходные)
window.kxBuhLag = (acc) => (acc === 'Наличные' || /^[A-Z]{3}$/.test(acc) ? 7 : 4);
window.kxAccName = (acc) => (/^[A-Z]{3}$/.test(acc) ? 'Наличные, ' + acc : acc === 'Не указан' ? 'Безнал без банка' : acc);
// Обе стороны в одном виде: {date, acc, cur, side: 'buh' | 'rec', amount}. acc — «Наличные», банк или код валюты
window.kxIncomeSides = (buh, ops) => {
  const out = [];
  buh.filter((r) => r.kind === 'in' && r.date).forEach((r) => {
    const m = BUH_ACC.find((x) => x[0].test(r.account || ''));
    out.push({date: r.date, side: 'buh', cur: r.currency, amount: +r.amount,
      acc: r.currency !== 'KGS' ? r.currency : r.account === 'Наличные' ? 'Наличные' : m ? m[1] : (r.account || 'Без названия')});
  });
  ops.filter((o) => o.kind === 'Приход' && !NOT_REVENUE.includes(o.category)).forEach((o) => {
    out.push({date: o.date, side: 'rec', cur: o.currency, amount: +o.amount,
      acc: o.method === 'Наличные' ? (o.currency === 'KGS' ? 'Наличные' : o.currency) : srcOf(o)});
  });
  return out;
};
// Пояснение к строке сверки простыми словами (одно и то же во вкладке «Бухгалтерия» и в «Нестыковках»)
window.kxIncomeWhy = (r) => {
  const f0 = (v) => Math.round(+v).toLocaleString('ru-RU').replace(/[,\u00a0\u202f]/g, ' ');
  const u = r.cur === 'KGS' ? ' сом' : ' ' + r.cur, a = f0(Math.abs(r.diff)) + u, g = f0(Math.abs(r.gap)) + u;
  const dd = (r.days || []).slice(0, 4).map((d) => d.slice(8) + '.' + d.slice(5, 7)).join(', ') + ((r.days || []).length > 4 ? ' и ещё ' + (r.days.length - 4) : '');
  if (r.state === 'eq') return 'Итоги равны.';
  if (r.state === 'way') return 'Ресепшен принял на ' + a + ' больше: это оплаты последних дней периода, бухгалтер записал их позже или они ещё не дошли.';
  if (r.state === 'late') return 'У бухгалтера на ' + a + ' больше: это оплаты, которые ресепшен принял перед началом периода.';
  if (r.state === 'pool') return 'У бухгалтера на ' + a + ' больше: похоже, это безнал, где ресепшен не указал банк.';
  if (r.state === 'nobuh') return r.acc === 'Не указан' ? 'Ресепшен не указал банк. Эти деньги пришли в один из банков.' : 'В таблице бухгалтера такой колонки нет: сверить не с чем.';
  if (r.state === 'norec') return 'В кассе ресепшена такого источника нет: в примечаниях его не пишут.';
  return r.gap > 0 ? 'Не поступило ' + g + (dd ? ': оплаты ресепшена за ' + dd + ' у бухгалтера не найдены.' : '.')
    : 'У бухгалтера на ' + g + ' больше, чем принял ресепшен' + (dd ? ': поступления за ' + dd + ' в кассе ресепшена не найдены.' : '.')
      + (r.pool > 1 || r.prev > 1 ? ' Ещё ' + f0(r.prev + r.pool) + u + ' покрывают оплаты перед началом периода' + (r.pool > 1 ? ' и безнал без банка.' : '.') : '');
};
// Модель сверки: по каждому счёту дни ресепшена и дни бухгалтера, сопоставленные между собой.
// Поступление бухгалтера за день ищет у ресепшена день или несколько дней подряд с той же суммой, не раньше чем за lag дней до него;
// берётся самый ранний подходящий (деньги приходят по очереди). Что не нашло пары, остаётся «остатком» и сверяется по итогам.
window.kxIncomeModel = (buh, ops) => {
  const shift = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const acc = new Map();
  window.kxIncomeSides(buh, ops).forEach((x) => {
    if (!(x.amount > 0)) return;
    let A = acc.get(x.acc); if (!A) { A = {acc: x.acc, cur: x.cur, lag: window.kxBuhLag(x.acc), rec: new Map(), buh: new Map()}; acc.set(x.acc, A); }
    A[x.side].set(x.date, (A[x.side].get(x.date) || 0) + x.amount);
  });
  acc.forEach((A) => {
    const byDate = (m) => [...m].sort((x, y) => (x[0] < y[0] ? -1 : 1));
    A.rec = byDate(A.rec).map(([date, amount]) => ({date, amount, to: null}));     // to — день, когда эти деньги записал бухгалтер
    A.buh = byDate(A.buh).map(([date, amount]) => ({date, amount, from: null}));   // from — первый из дней ресепшена, которые он закрыл
    A.buh.forEach((bx) => {
      const min = shift(bx.date, -A.lag), cand = A.rec.filter((r) => !r.to && r.date >= min && r.date <= bx.date);
      for (let i = 0; i < cand.length; i++) {
        let sum = 0, j = i;
        while (j < cand.length && sum < bx.amount - 1) sum += cand[j++].amount;
        if (Math.abs(sum - bx.amount) <= 1) { for (let k = i; k < j; k++) cand[k].to = bx.date; bx.from = cand[i].date; return; }
      }
    });
  });
  return acc;
};
// Сверка за отрезок [a, b] по каждому счёту. rec и buh — итоги сторон, diff — их разница. state:
//   eq — итоги равны; way — ресепшен принял больше: оплаты конца отрезка, бухгалтер записал их позже или они ещё в пути;
//   late — у бухгалтера больше: это оплаты, принятые перед началом отрезка; pool — лишнее у бухгалтера покрывается безналом без банка;
//   bad — остаток без пары переносом дат не объяснить (gap — сколько, со знаком; days — дни этих записей);
//   nobuh — у бухгалтера нет такой колонки; norec — в кассе ресепшена нет такого источника.
window.kxIncomeCheck = (model, a, b) => {
  const shift = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const inW = (x) => x.date >= a && x.date <= b, tot = (l) => l.reduce((t, x) => t + x.amount, 0);
  const rank = (acc) => { const i = SOURCES.indexOf(acc); return i >= 0 ? i : /^[A-Z]{3}$/.test(acc) ? 100 : 50; };
  const none = model.get('Не указан');
  return [...model.values()].filter((A) => A.rec.some(inW) || A.buh.some(inW)).sort((x, y) => rank(x.acc) - rank(y.acc) || (x.acc < y.acc ? -1 : 1)).map((A) => {
    const lag = A.lag, bank = A.cur === 'KGS' && A.acc !== 'Наличные' && A.acc !== 'Не указан';
    const rw = A.rec.filter(inW), bw = A.buh.filter(inW), rec = tot(rw), buh = tot(bw), diff = rec - buh;
    const uR = rw.filter((x) => !x.to), uB = bw.filter((x) => !x.from), D = tot(uR) - tot(uB);
    const fresh = uR.filter((x) => x.date > shift(b, -lag)), tail = tot(fresh);
    const prev = tot(A.rec.filter((x) => !x.to && x.date >= shift(a, -lag) && x.date < a));
    const pool = bank && none ? tot(none.rec.filter((x) => x.date >= shift(a, -lag) && x.date <= b)) : 0;
    let state, gap = 0, days = [];
    if (!A.buh.length) state = 'nobuh';
    else if (!A.rec.length) state = 'norec';
    else if (D > tail + 1) { state = 'bad'; gap = D - tail; days = uR.filter((x) => !fresh.includes(x)).map((x) => x.date); }
    else if (-D > prev + pool + 1) { state = 'bad'; gap = D + prev + pool; days = uB.map((x) => x.date); }
    else if (-D > prev + 1) state = 'pool';
    else state = Math.abs(diff) <= 1 ? 'eq' : diff > 0 ? 'way' : 'late';
    return {acc: A.acc, cur: A.cur, lag, rec, buh, diff, tail, prev, pool, state, gap, days};
  });
};

// Таблица бухгалтера «Расходы и Доходы»: сверка с кассой ресепшена и внутри самой таблицы
dash.calc('buhanom', {
  title: 'Бухгалтерия: нестыковки',
  description: 'ИТОГО в листе «Доходы» не равно сумме по дням своего месяца или не заполнено; доходы по счёту за месяц не сходятся с кассой ресепшена (сдвиг по дням ошибкой не считается); расход «из кассы» не найден в кассе ресепшена; расход без даты; расход от 5 000 сом без контрагента и примечания; одинаковая запись дважды.',
  inputs: ['buh', 'ops'],
  fn: (buh, ops) => {
    const out = [], f0 = (v) => Math.round(+v).toLocaleString('ru-RU').replace(/,/g, ' ');
    const dm = (iso) => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) : '';
    const sg = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + f0(Math.abs(v));
    const add = (o) => out.push(Object.assign({group: 'Бухгалтерия', level: 'check', amount: null, who: '', key: ''}, o));
    const inc = buh.filter((r) => r.kind === 'in'), exp = buh.filter((r) => r.kind === 'out');
    // 1. ИТОГО по счёту против суммы строк над ним. Строка ИТОГО закрывает свой кусок листа (обычно месяц):
    //    считаются только строки между предыдущим ИТОГО и этим, на том же листе (лист — хвост id после третьей черты).
    const MON = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
    const sheetOf = (r) => String(r.id || '').split('|').slice(3).join('|');
    const totRows = new Map();
    buh.filter((r) => r.kind === 'total').forEach((t) => { const s = sheetOf(t); if (!totRows.has(s)) totRows.set(s, new Set()); totRows.get(s).add(+t.row_no); });
    totRows.forEach((set, s) => {
      const nums = [...set].sort((x, y) => x - y);
      nums.forEach((T, i) => {
        const P = i ? nums[i - 1] : 0;
        const sec = inc.filter((r) => sheetOf(r) === s && +r.row_no > P && +r.row_no < T);
        const last = sec.map((r) => r.date).filter(Boolean).sort().pop();
        if (!last) return;
        const mon = last.slice(0, 7), monName = MON[+mon.slice(5) - 1] + ' ' + mon.slice(0, 4);
        const sums = new Map(), tots = new Map();
        sec.forEach((r) => { const k = r.account + '|' + r.currency; sums.set(k, (sums.get(k) || 0) + +r.amount); });
        buh.filter((t) => t.kind === 'total' && sheetOf(t) === s && +t.row_no === T).forEach((t) => tots.set(t.account + '|' + t.currency, +t.amount));
        new Set([...sums.keys(), ...tots.keys()]).forEach((k) => {
          const cut = k.lastIndexOf('|'), acc = k.slice(0, cut), cur = k.slice(cut + 1), unit = cur === 'KGS' ? '' : ' ' + cur;
          const sum = sums.get(k) || 0, tot = tots.get(k);
          const base = {k: 'B|total|' + mon + '|' + (s ? s + '|' : '') + k, date: last, day: mon.slice(5) + '.' + mon.slice(0, 4), key: 'месяц'};
          if (tot == null) {
            if (sum > 1) add(Object.assign(base, {level: 'check', type: 'ИТОГО не заполнено', amount: cur === 'KGS' ? sum : null,
              text: '«Доходы», ' + acc + ', ' + monName + ': в строке ИТОГО пусто, а по дням набралось ' + f0(sum) + unit + '.'}));
          } else if (Math.abs(sum - tot) > 1) {
            add(Object.assign(base, {level: 'error', type: 'ИТОГО не сходится', amount: cur === 'KGS' ? Math.abs(sum - tot) : null,
              text: '«Доходы», ' + acc + ', ' + monName + ': в строке ИТОГО ' + f0(tot) + unit + ', а сумма по дням ' + f0(sum) + unit + ' (разница ' + sg(sum - tot) + ').'}));
          }
        });
      });
    });
    // 2. Доходы: итог бухгалтера против итога кассы ресепшена, по счетам за месяц (правило — в kxIncomeCheck выше).
    //    День в день не сравниваем: ресепшен пишет оплату, когда принял, бухгалтер — когда деньги пришли на счёт.
    const model = window.kxIncomeModel(buh, ops), all = [...model.values()];
    const bd = all.flatMap((A) => A.buh.map((x) => x.date)).sort(), rd = all.flatMap((A) => A.rec.map((x) => x.date)).sort();
    if (bd.length && rd.length) {
      // с начала месяца первой записи бухгалтера (если касса ресепшена к этому дню уже велась) по её последнюю запись
      const m0 = bd[0].slice(0, 7) + '-01', from = m0 > rd[0] ? m0 : rd[0], to = bd[bd.length - 1];
      const endOf = (m) => m + '-' + String(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate()).padStart(2, '0');
      const nextMon = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 1)).toISOString().slice(0, 7);
      for (let mon = from.slice(0, 7); mon <= to.slice(0, 7); mon = nextMon(mon)) {
        const a = mon + '-01' > from ? mon + '-01' : from, b = endOf(mon) < to ? endOf(mon) : to;
        const part = a !== mon + '-01' || b !== endOf(mon);
        const monName = MON[+mon.slice(5) - 1] + ' ' + mon.slice(0, 4) + (part ? ' (' + dm(a) + '–' + dm(b) + ')' : '');
        window.kxIncomeCheck(model, a, b).filter((r) => r.state === 'bad').forEach((r) => {
          const u = r.cur === 'KGS' ? ' сом' : ' ' + r.cur, g = Math.abs(r.gap);
          add({k: 'B|inc|' + mon + '|' + r.acc, date: b, day: mon.slice(5) + '.' + mon.slice(0, 4), key: 'месяц', level: r.cur !== 'KGS' || g >= 3000 ? 'error' : 'check',
            type: 'Доходы не сходятся с кассой', amount: r.cur === 'KGS' ? g : null,
            text: window.kxAccName(r.acc) + ', ' + monName + ': ресепшен принял ' + f0(r.rec) + u + ', у бухгалтера поступило ' + f0(r.buh) + u + '. ' + window.kxIncomeWhy(r)});
        });
      }
    }
    // 3. Расход «из кассы» есть у бухгалтера, но не найден в кассе ресепшена (±3 дня, та же сумма)
    const NOT = ['Инкассация', 'Сдача гостю', 'Размен валюты'];
    const unitOf = (r) => ' ' + (window.KX_FX[r.currency] ? window.KX_FX[r.currency][2] : 'сом');
    const near = (a, b2) => Math.abs((new Date(a) - new Date(b2)) / 864e5) <= 3;
    exp.filter((r) => /касс/i.test(r.account || '') && r.date).forEach((r) => {
      const same = ops.filter((o) => o.kind === 'Расход' && o.currency === r.currency && Math.abs(+o.amount - +r.amount) < 0.5 && near(o.date, r.date));
      const real = window.kxBuhMove(r) ? same : same.filter((o) => !NOT.includes(o.category));
      if (real.length) return;
      const what = [r.category, r.note].filter(Boolean).join(', ');
      add({k: 'B|kassa|' + r.id + '|' + r.amount, date: r.date, day: dm(r.date), key: 'Касса', amount: +r.amount, who: r.counterparty || '',
        type: same.length ? 'В кассе записано иначе' : 'Расхода нет в кассе',
        text: f0(r.amount) + unitOf(r) + ' (' + (what || 'без описания') + '): ' + (same.length
          ? 'в кассе ресепшена эта сумма записана как «' + same[0].category + '» (' + dm(same[0].date) + '), а у бухгалтера как расход.'
          : 'у бухгалтера записано «из кассы», а в кассе ресепшена такой выдачи нет.')});
    });
    // 4. Даты и описание
    exp.forEach((r) => {
      const d = r.date || (r.month ? r.month + '-28' : null);
      if (!d) return;
      const base = {date: d, day: r.date ? dm(r.date) : r.month.slice(5) + '.' + r.month.slice(0, 4), key: r.account || '', amount: +r.amount, who: r.counterparty || ''};
      if (!r.date || /дата не указана|не разобрана/.test(r.note || ''))
        add(Object.assign({}, base, {k: 'B|nodate|' + r.id + '|' + r.amount, key: r.date ? (r.account || '') : 'месяц', type: 'Расход без даты',
          text: f0(r.amount) + unitOf(r) + ', ' + (r.category || 'без статьи') + (r.date ? ': дата не указана, взята из строки выше (' + dm(r.date) + ').' : ': вместо даты написано «' + (r.date_raw || '') + '».')}));
      if (r.currency === 'KGS' && +r.amount >= 5000 && !r.counterparty && !(r.note || '').replace(/;?\s*дата не указана.*$/, '').trim())
        add(Object.assign({}, base, {k: 'B|nowho|' + r.id + '|' + r.amount, level: +r.amount >= 20000 ? 'error' : 'check', type: 'Расход без описания',
          text: f0(r.amount) + ' сом, «' + (r.category || 'без статьи') + '»: не указано, кому и за что.'}));
    });
    // 5. Одна и та же запись дважды
    const seen = new Map();
    exp.forEach((r) => {
      const key = [r.date, r.amount, ...(r.currency === 'KGS' ? [] : [r.currency]), (r.counterparty || '').toLowerCase(), (r.category || '').toLowerCase()].join('|');
      if (seen.has(key)) add({k: 'B|dup|' + key, date: r.date, day: dm(r.date), key: r.account || '', amount: +r.amount, who: r.counterparty || '',
        type: 'Двойная запись', text: f0(r.amount) + unitOf(r) + ', «' + (r.category || '') + '»: записано два раза в один день (строки ' + seen.get(key).row_no + ' и ' + r.row_no + ').'});
      else seen.set(key, r);
    });
    return out;
  }
});

// Отдел по должности: порядок и название группы в табеле
window.kxDept = (pos) => {
  const t = String(pos || '').toLowerCase();
  // Порядок групп: Администрация, Ресепшен, Housekeeping, затем остальные
  if (/recep|ресеп/.test(t)) return [2, 'Ресепшен'];
  if (/bell|белл/.test(t)) return [4, 'Беллбои'];
  if (/горнич|maid|хк|hk|house|хаус|техничк|прачк|прачеч|laundry/.test(t)) return [3, 'Housekeeping'];
  if (/повар|кух|cook|chef|официант/.test(t)) return [5, 'Кухня'];
  if (/техник|охран|security|инженер/.test(t)) return [6, 'Техслужба и охрана'];
  if (/директор|бухгалт|управ|закуп|менедж|fom|admin/.test(t)) return [1, 'Администрация'];
  return [7, 'Другие'];
};
}
