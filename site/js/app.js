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
  // Запись с сайта: табель и штатное расписание (права проверяет база)
  const one = async (q) => { const {data, error} = await q; if (error) throw error; return data; };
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
    if (window.kxRole === 'reception') {
      ['shifts', 'ops', 'rooms', 'staff', 'astatus'].forEach((k) => dash.setBase(k, []));
      dash.setBaseStatus('tabel', 'loading'); dash.refresh();
      try { dash.setBase('tabel', await fetchAll('timesheet', ['month', 'row_no'])); } catch (e) { console.error(e); dash.setBaseStatus('tabel', 'error'); }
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
    const {data, error} = await sb.from('allowed_emails').select('email,role,note').eq('email', (session.user.email || '').toLowerCase()).limit(1);
    if (error || !data || !data.length) {
      await sb.auth.signOut();
      show('auth');
      msg('У этого входа нет доступа к отчёту. Обратитесь к владельцу.', 'err');
      return;
    }
    current = session.user.id;
    window.kxRole = data[0].role || 'manager';
    $('app').dataset.role = window.kxRole;
    $('who').textContent = (data[0].note || session.user.email).replace(/@kassa\.khotel$/, '');
    if (window.kxRole === 'reception') { const h = document.querySelector('#app .head h1'); if (h) h.textContent = 'Табель'; }
    try { if (!sessionStorage.getItem('kx-logged')) { sessionStorage.setItem('kx-logged', '1'); sb.rpc('log_event', {p_action: 'Вход'}).then(() => {}, () => {}); } } catch (e) {}
    show('app');
    if (!booted) {
      booted = true;
      await loadScript('js/calcs.js?v=' + VERSION);
      await loadScript('js/draw.js?v=' + VERSION);
      dash.start();
    }
    await loadData();
  };

  $('logout').addEventListener('click', async () => {
    try { sessionStorage.removeItem('kx-logged'); } catch (e) {}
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
