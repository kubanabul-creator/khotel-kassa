// Вход по ссылке на почту и загрузка данных из Supabase.
// До входа на странице нет ни одной цифры: расчёты и отрисовка подключаются только после проверки доступа.
(() => {
  const cfg = window.KX_CONFIG;
  // Номер версии подставляется при публикации (.github/workflows/pages.yml), чтобы браузер не брал старые файлы из кеша
  const VERSION = '__V__';
  const sb = window.supabase.createClient(cfg.url, cfg.key, {
    auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true}
  });
  const $ = (id) => document.getElementById(id);
  const show = (which) => { $('auth').hidden = which !== 'auth'; $('app').hidden = which !== 'app'; };
  const msg = (text, kind) => { const m = $('auth-msg'); m.textContent = text; m.className = 'msg' + (kind ? ' ' + kind : ''); };

  // Тема на экране входа такая же, как в отчёте
  try {
    const t = localStorage.getItem('kx-theme') || 'auto';
    $('auth').classList.toggle('kx-light', t === 'light');
    $('auth').classList.toggle('kx-dark', t === 'dark');
  } catch (e) {}

  // Логин сотрудника хранится в Supabase как служебный адрес <логин>@kassa.khotel (писем на него нет)
  const LOGIN_DOMAIN = 'kassa.khotel';
  const switchTo = (which) => {
    $('auth-form').hidden = which !== 'pass';
    $('link-form').hidden = which !== 'link';
    msg('');
    (which === 'pass' ? $('auth-login') : $('auth-email')).focus();
  };
  $('to-link').addEventListener('click', () => switchTo('link'));
  $('to-pass').addEventListener('click', () => switchTo('pass'));

  $('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const login = $('auth-login').value.trim().toLowerCase();
    const password = $('auth-pass').value;
    if (!login || !password) return;
    const email = login.includes('@') ? login : login + '@' + LOGIN_DOMAIN;
    const btn = $('auth-btn');
    btn.disabled = true;
    msg('Проверяем…');
    const {error} = await sb.auth.signInWithPassword({email, password});
    btn.disabled = false;
    $('auth-pass').value = '';
    if (!error) { msg(''); return; }
    if (error.status === 429) msg('Слишком много попыток. Подождите несколько минут и попробуйте снова.', 'err');
    else msg('Неверный логин или пароль.', 'err');
  });

  $('link-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('auth-email').value.trim().toLowerCase();
    if (!email) return;
    const btn = $('link-btn');
    btn.disabled = true;
    msg('Отправляем ссылку…');
    const {error} = await sb.auth.signInWithOtp({email, options: {emailRedirectTo: location.origin + location.pathname}});
    btn.disabled = false;
    if (error && error.status === 429) { msg('Слишком много попыток. Подождите несколько минут и попробуйте снова.', 'err'); return; }
    // Одинаковый ответ для любой почты: по нему нельзя узнать, кто есть в списке.
    msg('Если эта почта есть в списке, на неё пришло письмо со ссылкой для входа. Откройте ссылку на этом же устройстве.', 'ok');
  });

  const loadScript = (src) => new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => fail(new Error('Не загрузился ' + src));
    document.body.append(s);
  });

  const fetchAll = async (table, order) => {
    const out = [];
    const step = 1000;
    for (;;) {
      let q = sb.from(table).select('*');
      order.forEach((c) => { q = q.order(c, {ascending: true}); });
      const {data, error} = await q.range(out.length, out.length + step - 1);
      if (error) throw error;
      out.push(...data);
      if (data.length < step) return out;
    }
  };

  const stamp = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' в ' + p(d.getHours()) + ':' + p(d.getMinutes());
  };

  // Статусы нестыковок (общие для всех, кто входит)
  const loadStatuses = () => fetchAll('anom_status', ['key'])
    .then((rows) => { dash.setBase('astatus', rows); dash.refresh(); })
    .catch((e) => { console.error(e); dash.setBase('astatus', []); dash.refresh(); });
  window.kxSaveStatus = async (key, status) => {
    const {data, error} = await sb.from('anom_status').upsert({key, status}, {onConflict: 'key'}).select().single();
    if (error) throw error;
    return data;
  };
  window.kxReloadStatuses = loadStatuses;
  // Архив нестыковок: отметка archived_at в той же таблице статусов. rows: [{key, status}], on — убрать в архив или вернуть
  window.kxArchive = async (rows, on) => {
    const at = on ? new Date().toISOString() : null;
    const {data, error} = await sb.from('anom_status').upsert(rows.map((r) => ({key: r.key, status: r.status || '', archived_at: at})), {onConflict: 'key'}).select();
    if (error) throw error;
    return data;
  };
  // Запись с сайта: табель и штатное расписание (права проверяет база)
  const one = async (q) => { const {data, error} = await q; if (error) throw error; return data; };
  window.kxAccess = {
    list: () => one(sb.from('allowed_emails').select('email,note,role,perms,depts,added_at').order('added_at')),
    roles: () => one(sb.from('access_roles').select('*').order('sort')),
    save: (email, patch) => one(sb.from('allowed_emails').update(patch).eq('email', email).select().single()),
    saveRole: (key, patch) => one(sb.from('access_roles').update(patch).eq('key', key).select().single()),
    addRole: (row) => one(sb.from('access_roles').insert(row).select().single()),
    remove: (email) => one(sb.from('allowed_emails').delete().eq('email', email)),
    // Логины создаёт серверная функция (пароль вводит владелец; в базе хранится только хеш)
    call: async (body) => {
      const {data, error} = await sb.functions.invoke('staff-access', {body});
      if (error) {
        let m = error.message;
        try { const j = await error.context.json(); if (j && j.error) m = j.error; } catch (e) {}
        throw new Error(m);
      }
      return data;
    }
  };
  // Раздел «Закуп»: чтение таблиц zakup_*, функции zakup_* (права проверяет база) и фото чеков в закрытом хранилище
  window.kxZk = {
    me: () => ({email: (window.kxMe || {}).email || '', name: (window.kxMe || {}).note || ''}),
    all: (table, order) => fetchAll(table, order),
    recent: (table, n) => one(sb.from(table).select('*').order('id', {ascending: false}).limit(n)),
    rpc: (fn, args) => one(sb.rpc(fn, args)),
    upload: async (blob) => {
      const path = 'khotel/receipts/' + new Date().toISOString().slice(0, 10) + '-' + Math.random().toString(36).slice(2, 10) + '.jpg';
      const {error} = await sb.storage.from('zakup').upload(path, blob, {contentType: 'image/jpeg', upsert: false});
      if (error) throw error;
      return path;
    },
    photo: async (path) => { const {data, error} = await sb.storage.from('zakup').createSignedUrl(path, 600); if (error) throw error; return data.signedUrl; }
  };
  window.kxAudit = {
    page: (before, n) => { let q = sb.from('audit_log').select('*').order('id', {ascending: false}).limit(n || 300); if (before) q = q.lt('id', before); return one(q); },
    people: () => one(sb.from('allowed_emails').select('email,note,role'))
  };
  window.kxDb = {
    setDay: (id, day, value) => one(sb.rpc('tabel_set_day', {p_id: id, p_day: day, p_value: value})).then((d) => (Array.isArray(d) ? d[0] : d)),
    insert: (table, rows) => one(sb.from(table).insert(rows).select()),
    update: (table, id, patch) => one(sb.from(table).update(patch).eq('id', id).select().single()),
    remove: (table, id) => one(sb.from(table).delete().eq('id', id))
  };

  const loadData = async () => {
    const C = window.kxCan || {};
    // Таблица бухгалтера: отдельный доступ «buh»
    if (C.buh) {
      dash.setBaseStatus('buh', 'loading');
      fetchAll('buh_ops', ['id']).then((r) => { dash.setBase('buh', r); dash.refresh(); }, (e) => { console.error(e); dash.setBaseStatus('buh', 'error'); dash.refresh(); });
    } else dash.setBase('buh', []);
    // Данные 1С: отдельный доступ «onec» (таблицы onec_*, их заполняет компьютер с 1С)
    if (C.onec) {
      dash.setBaseStatus('onec', 'loading');
      const T = ['money', 'purchases', 'purchase_lines', 'advance_reports', 'postings', 'counterparties', 'contracts', 'items', 'fixed_assets', 'employees', 'payroll'];
      Promise.all(T.map((t) => fetchAll('onec_' + t, ['id'])))
        .then((r) => { dash.setBase('onec', Object.fromEntries(T.map((t, i) => [t, r[i]]))); dash.refresh(); }, (e) => { console.error(e); dash.setBaseStatus('onec', 'error'); dash.refresh(); });
    } else dash.setBase('onec', {});
    // Почта отеля: только владелец (база тоже отдаёт её только владельцу)
    if (window.kxRole === 'owner') {
      dash.setBaseStatus('mail', 'loading');
      fetchAll('mail_digest', ['kind', 'id']).then((r) => { dash.setBase('mail', r); dash.refresh(); }, (e) => { console.error(e); dash.setBaseStatus('mail', 'error'); dash.refresh(); });
    } else dash.setBase('mail', []);
    if (!C.cash) {
      // Без кассы: только разрешённые разделы, остальное — пустое
      ['shifts', 'ops', 'astatus'].forEach((k) => dash.setBase(k, []));
      if (C.buh) loadStatuses(); // архив нестыковок бухгалтерии виден и без доступа к кассе
      if (!C.tabel) dash.setBase('staff', []);
      if (!C.rooms) dash.setBase('rooms', []);
      if (!C.tabelCal) dash.setBase('tabel', []);
      dash.refresh();
      const jobs = [];
      if (C.tabelCal) jobs.push(fetchAll('timesheet', ['month', 'row_no']).then((r) => dash.setBase('tabel', r), () => dash.setBaseStatus('tabel', 'error')));
      if (C.tabel) jobs.push(fetchAll('staff', ['sort', 'full_name']).then((r) => dash.setBase('staff', r), () => dash.setBaseStatus('staff', 'error')));
      if (C.tabel) jobs.push(fetchAll('payroll', ['month', 'row_no']).then((r) => dash.setBase('payroll', r), () => dash.setBaseStatus('payroll', 'error'))); else dash.setBase('payroll', []);
      if (C.rooms) jobs.push(fetchAll('rooms_daily', ['date', 'room']).then((r) => dash.setBase('rooms', r), () => dash.setBaseStatus('rooms', 'error')));
      await Promise.all(jobs);
      dash.refresh();
      return;
    }
    dash.setBaseStatus('ops', 'loading');
    dash.setBaseStatus('shifts', 'loading');
    dash.setBaseStatus('rooms', 'loading');
    dash.refresh();
    loadStatuses();
    dash.setBaseStatus('tabel', 'loading');
    dash.setBaseStatus('staff', 'loading');
    dash.setBaseStatus('payroll', 'loading');
    fetchAll('payroll', ['month', 'row_no'])
      .then((rows) => { dash.setBase('payroll', rows); dash.refresh(); })
      .catch((e) => { console.error(e); dash.setBase('payroll', []); dash.refresh(); });
    fetchAll('staff', ['sort', 'full_name'])
      .then((rows) => { dash.setBase('staff', rows); dash.refresh(); })
      .catch((e) => { console.error(e); dash.setBaseStatus('staff', 'error'); dash.refresh(); });
    fetchAll('timesheet', ['month', 'row_no'])
      .then((rows) => { dash.setBase('tabel', rows); dash.refresh(); })
      .catch((e) => { console.error(e); dash.setBaseStatus('tabel', 'error'); dash.refresh(); });
    fetchAll('rooms_daily', ['date', 'room'])
      .then((rows) => { dash.setBase('rooms', rows); dash.refresh(); })
      .catch((e) => { console.error(e); dash.setBaseStatus('rooms', 'error'); dash.refresh(); });
    try {
      const [shifts, ops, runs] = await Promise.all([
        fetchAll('shifts', ['date', 'shift']),
        fetchAll('operations', ['n']),
        sb.from('load_runs').select('finished_at').eq('status', 'ok').order('finished_at', {ascending: false}).limit(1)
      ]);
      dash.setBase('shifts', shifts);
      dash.setBase('ops', ops);
      dash.refresh();
      const last = runs.data && runs.data[0] ? runs.data[0].finished_at : null;
      $('loaded-at').textContent = last ? 'Данные из таблицы на ' + stamp(last) : 'Данные ещё не загружались';
    } catch (e) {
      console.error(e);
      dash.setBaseStatus('ops', 'error');
      dash.setBaseStatus('shifts', 'error');
      dash.refresh();
    }
  };

  let booted = false;
  let current = null;
  const enter = async (session) => {
    if (current === session.user.id) return;
    const {data: me, error} = await sb.rpc('my_access');
    const data = me ? [me] : null;
    // нет связи с базой — не выкидываем из входа, а просим обновить страницу
    if (error && !error.code) {
      show('auth');
      msg('Нет связи с сервером. Проверьте интернет и обновите страницу.', 'err');
      return;
    }
    if (error || !data || !data.length) {
      await sb.auth.signOut();
      show('auth');
      msg('У этого входа нет доступа к отчёту. Обратитесь к владельцу.', 'err');
      return;
    }
    current = session.user.id;
    window.kxRole = data[0].role || 'custom';
    window.kxRoleName = data[0].role_name || '';
    const ALL = ['overview', 'rooms', 'anom', 'income', 'expenses', 'avans', 'buh', 'onec', 'zakup', 'tabel', 'week', 'analytics'];
    window.kxPerms = window.kxRole === 'owner' ? ALL.concat('tabel_past', 'audit', 'access', 'limits', 'mail', 'zakup_buy', 'zakup_ctrl') : (data[0].perms || []);
    window.kxMe = {email: (data[0].email || session.user.email || '').toLowerCase(), note: data[0].note || ''};
    const P = window.kxPerms, has = (...x) => x.some((k) => P.includes(k));
    window.kxCan = {cash: has('overview', 'income', 'expenses', 'avans', 'week', 'analytics', 'anom'), rooms: has('rooms', 'overview', 'anom'),
      anom: has('anom'), tabel: has('tabel'), tabelCal: has('tabel', 'tabel_cal'), past: has('tabel_past'), buh: has('buh'), onec: has('onec'),
      zakup: has('zakup', 'zakup_buy', 'zakup_ctrl'), zakupStaff: has('zakup'), zakupBuy: has('zakup_buy'), zakupCtrl: has('zakup_ctrl')};
    $('app').dataset.role = window.kxRole;
    $('app').dataset.tcal = window.kxCan.tabelCal && !window.kxCan.tabel ? '1' : '';
    $('app').dataset.past = window.kxCan.past ? '1' : '';
    $('app').dataset.nocash = window.kxCan.cash ? '' : '1';
    $('who').textContent = (data[0].note || session.user.email).replace(/@kassa\.khotel$/, '');
    try { if (!sessionStorage.getItem('kx-logged')) { sessionStorage.setItem('kx-logged', '1'); sb.rpc('log_event', {p_action: 'Вход'}).then(() => {}, () => {}); } } catch (e) {}
    show('app');
    if (!booted) {
      booted = true;
      await loadScript('js/calcs.js?v=' + VERSION);
      await loadScript('js/draw.js?v=' + VERSION);
      dash.start();
      if (window.kxCan.zakup) await loadScript('js/zakup.js?v=' + VERSION);
    }
    await loadData();
  };

  $('logout').addEventListener('click', async () => {
    try { sessionStorage.removeItem('kx-logged'); } catch (e) {}
    try { await sb.rpc('log_event', {p_action: 'Выход'}); } catch (e) {}
    await sb.auth.signOut();
    location.replace(location.pathname);
  });

  sb.auth.onAuthStateChange((event, session) => {
    // Вызовы Supabase — вне обработчика, как советует документация
    setTimeout(() => {
      if (session) enter(session).catch((e) => { console.error(e); show('auth'); msg('Не удалось открыть отчёт. Обновите страницу.', 'err'); });
      else { current = null; show('auth'); }
    }, 0);
  });
})();
