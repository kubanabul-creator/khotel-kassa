// Мини-движок отчёта: тот же набор функций dash.*, что был в образце на claude.ai.
// Расчёты (calcs.js) и отрисовка (draw.js) не меняются; данные кладёт app.js после входа.
window.dash = (() => {
  const calcs = {};
  const draws = {};
  const hooks = [];
  const base = {};
  let store = {};
  let started = false;

  const readParams = () => {
    const q = new URLSearchParams(location.search);
    const p = {};
    ['day', 'week'].forEach((k) => { if (q.get(k)) p[k] = q.get(k); });
    return p;
  };
  let params = readParams();

  const writeParams = () => {
    const q = new URLSearchParams();
    Object.keys(params).forEach((k) => q.set(k, params[k]));
    const s = q.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
  };

  const compute = () => {
    store = {};
    Object.keys(base).forEach((k) => { store[k] = base[k]; });
    const visiting = new Set();
    const get = (id) => {
      if (store[id]) return store[id];
      const c = calcs[id];
      if (!c || visiting.has(id)) return {status: 'loading', data: []};
      visiting.add(id);
      const inputs = c.inputs.map(get);
      let res;
      if (inputs.some((d) => d.status === 'error')) res = {status: 'error', data: []};
      else if (inputs.some((d) => d.status !== 'ok')) res = {status: 'loading', data: []};
      else {
        try { res = {status: 'ok', data: c.fn(...inputs.map((d) => d.data)) || []}; }
        catch (e) { console.error('Расчёт ' + id + ':', e); res = {status: 'error', data: []}; }
      }
      visiting.delete(id);
      store[id] = res;
      return res;
    };
    Object.keys(calcs).forEach(get);
  };

  const runDraw = (name) => {
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      try { draws[name](el); } catch (e) { console.error('Блок ' + name + ':', e); }
    });
  };
  const redraw = () => {
    Object.keys(draws).forEach(runDraw);
    hooks.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  };
  const refresh = () => { compute(); if (started) redraw(); };

  return {
    colors: ['#3360f2', '#9aa9fb', '#f5a03a'],
    calc(name, def) { calcs[name] = def; },
    draw(name, fn) { draws[name] = fn; if (started) runDraw(name); },
    onData(fn) { hooks.push(fn); },
    data(id) { return store[id] || {status: 'loading', data: []}; },
    params() { return Object.assign({}, params); },
    setParams(p) {
      Object.keys(p).forEach((k) => { if (p[k] == null || p[k] === '') delete params[k]; else params[k] = p[k]; });
      writeParams();
      refresh();
    },
    setLink(id) { history.replaceState(null, '', location.pathname + location.search + '#' + id); },
    // Для app.js
    setBase(id, rows) { base[id] = {status: 'ok', data: rows}; },
    setBaseStatus(id, status) { base[id] = {status, data: []}; },
    start() { started = true; refresh(); },
    refresh
  };
})();
