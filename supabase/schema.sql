-- Схема базы «Касса K Hotel» (уже применена в проекте Supabase khotel-kassa).
-- Нужна, чтобы при необходимости создать базу заново: Supabase → SQL Editor → выполнить целиком.

create table public.allowed_emails (
  email text primary key check (email = lower(email)),
  note text,
  added_at timestamptz not null default now()
);

create table public.shifts (
  sheet text primary key,
  key text not null,
  date date not null,
  day text not null,
  shift text not null,
  usd_rate numeric,
  eur_rate numeric,
  start_kgs numeric not null default 0,
  cash_in numeric not null default 0,
  cash_out numeric not null default 0,
  calc_kgs numeric not null default 0,
  rec_kgs numeric,
  diff_kgs numeric,
  card numeric not null default 0,
  rec_card numeric,
  start_usd numeric not null default 0,
  usd_in numeric not null default 0,
  usd_out numeric not null default 0,
  calc_usd numeric not null default 0,
  rec_usd numeric,
  start_eur numeric not null default 0,
  eur_in numeric not null default 0,
  eur_out numeric not null default 0,
  calc_eur numeric not null default 0,
  rec_eur numeric,
  start_rub numeric not null default 0,
  rub_in numeric not null default 0,
  rub_out numeric not null default 0,
  calc_rub numeric not null default 0,
  rec_rub numeric,
  handed_by text,
  taken_by text,
  status text,
  notes text,
  loaded_at timestamptz not null default now()
);
create index shifts_date_idx on public.shifts (date, shift);

create table public.operations (
  id text primary key,
  sheet text not null references public.shifts(sheet) on delete cascade,
  n integer not null,
  row_no integer not null,
  part text not null,
  date date not null,
  day text not null,
  shift text not null,
  kind text not null check (kind in ('Приход', 'Расход')),
  method text not null,
  channel text,
  pay text,
  category text not null,
  currency text not null,
  amount numeric not null,
  amount_kgs numeric not null,
  item text,
  note text,
  loaded_at timestamptz not null default now()
);
create index operations_sheet_idx on public.operations (sheet);
create index operations_date_idx on public.operations (date);

create table public.cash_handovers (
  id text primary key references public.operations(id) on delete cascade,
  sheet text not null references public.shifts(sheet) on delete cascade,
  date date not null,
  shift text not null,
  amount numeric not null,
  currency text not null,
  note text,
  loaded_at timestamptz not null default now()
);
create index cash_handovers_sheet_idx on public.cash_handovers (sheet);

create table public.load_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running',
  sheets integer,
  operations integer,
  message text
);

-- Доступ: читать может только вошедший пользователь, чья почта есть в allowed_emails
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.is_allowed()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.allowed_emails
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function private.is_allowed() from public, anon;
grant execute on function private.is_allowed() to authenticated;

alter table public.allowed_emails enable row level security;
alter table public.shifts enable row level security;
alter table public.operations enable row level security;
alter table public.cash_handovers enable row level security;
alter table public.load_runs enable row level security;

create policy "own email row" on public.allowed_emails
  for select to authenticated
  using (email = lower(coalesce((select auth.jwt()) ->> 'email', '')));
create policy "allowed read" on public.shifts for select to authenticated using ((select private.is_allowed()));
create policy "allowed read" on public.operations for select to authenticated using ((select private.is_allowed()));
create policy "allowed read" on public.cash_handovers for select to authenticated using ((select private.is_allowed()));
create policy "allowed read" on public.load_runs for select to authenticated using ((select private.is_allowed()));

-- Писать может только service role (скрипт загрузки); он обходит RLS.
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;

-- Получить ссылку для входа может только почта из списка
create or replace function private.block_unlisted_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.allowed_emails where email = lower(coalesce(new.email, ''))) then
    raise exception 'email not allowed';
  end if;
  return new;
end;
$$;
revoke all on function private.block_unlisted_signup() from public, anon, authenticated;
create trigger block_unlisted_signup
  before insert on auth.users
  for each row execute function private.block_unlisted_signup();

-- Ежедневная сводка по номерам (отдельная Google-таблица «Сводка», лист на каждый день)
create table if not exists public.rooms_daily (
  id         text primary key,          -- "ДД.ММ.ГГ|номер"
  sheet      text not null,             -- название листа
  date       date not null,
  room       text not null,
  floor      smallint,
  status     text not null check (status in ('Занят', 'Выезд', 'Свободен', 'Ремонт')),
  guest      text,
  check_in   date,
  check_out  date,
  pax        smallint,
  breakfast  boolean not null default false,
  note       text,
  arr_guest  text,                      -- заезжающий в этот номер
  arr_in     date,
  arr_out    date,
  arr_pax    smallint,
  row_no     smallint,
  head_date  date,                      -- дата, вписанная вверху листа (для проверки)
  loaded_at  timestamptz not null default now()
);
create index if not exists rooms_daily_date on public.rooms_daily (date);
alter table public.rooms_daily enable row level security;
create policy "allowed read" on public.rooms_daily for select to authenticated using ((select private.is_allowed()));
revoke insert, update, delete, truncate on public.rooms_daily from anon, authenticated;

-- Статусы нестыковок: меняют сотрудники со входом (вкладка «Нестыковки»).
-- Кто и когда поменял, ставит база сама (триггер), подделать нельзя.
create table if not exists public.anom_status (
  key        text primary key,          -- постоянный ключ нестыковки из отчёта
  status     text not null check (status in ('Проверено', 'В проверке', 'Подтверждено', 'Не подтверждено', '')),
  updated_by text,
  updated_at timestamptz not null default now()
);
alter table public.anom_status enable row level security;
revoke all on public.anom_status from anon, authenticated;
grant select, insert, update on public.anom_status to authenticated;
create policy "allowed read" on public.anom_status for select to authenticated using ((select private.is_allowed()));
create policy "allowed insert" on public.anom_status for insert to authenticated with check ((select private.is_allowed()));
create policy "allowed update" on public.anom_status for update to authenticated using ((select private.is_allowed())) with check ((select private.is_allowed()));

create or replace function private.stamp_anom_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_by := lower(coalesce(auth.jwt() ->> 'email', 'service'));
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.stamp_anom_status() from public, anon, authenticated;
create trigger stamp_anom_status before insert or update on public.anom_status
  for each row execute function private.stamp_anom_status();

-- Табель сотрудников (Google-таблица «ТАБЕЛЬ», лист на месяц); дни — {"1": "12", "2": "off", …}
create table if not exists public.timesheet (
  id          text primary key,          -- "ГГГГ-ММ|строка"
  month       text not null,             -- "ГГГГ-ММ"
  sheet       text not null,
  row_no      smallint,
  name        text not null,
  position    text,
  norm_hours  numeric,
  days        jsonb not null default '{}'::jsonb,
  ndays       smallint,
  sheet_total numeric,                   -- «Кол-во смен» из таблицы
  advance     numeric,
  note        text,
  loaded_at   timestamptz not null default now()
);
create index if not exists timesheet_month on public.timesheet (month);
alter table public.timesheet enable row level security;
create policy "allowed read" on public.timesheet for select to authenticated using ((select private.is_allowed()));
revoke insert, update, delete, truncate on public.timesheet from anon, authenticated;

-- С 09.12.2026 табель ведётся на сайте: сотрудники со входом меняют клетки, строки и месяцы.
alter table public.timesheet add column if not exists updated_by text;
alter table public.timesheet add column if not exists updated_at timestamptz;
grant select, insert, update, delete on public.timesheet to authenticated;
create policy "allowed insert" on public.timesheet for insert to authenticated with check ((select private.is_allowed()));
create policy "allowed update" on public.timesheet for update to authenticated using ((select private.is_allowed())) with check ((select private.is_allowed()));
create policy "allowed delete" on public.timesheet for delete to authenticated using ((select private.is_allowed()));

-- Кто и когда менял строку (ставит база, подделать нельзя)
create or replace function private.stamp_edit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.jwt() is not null then
    new.updated_by := lower(coalesce(auth.jwt() ->> 'email', ''));
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke all on function private.stamp_edit() from public, anon, authenticated;
create trigger stamp_timesheet before insert or update on public.timesheet for each row execute function private.stamp_edit();

-- Одна клетка дня, атомарно (соседние дни не перезаписываются)
create or replace function public.tabel_set_day(p_id text, p_day int, p_value text)
returns public.timesheet language sql security invoker set search_path = '' as $$
  update public.timesheet
     set days = jsonb_set(days, array[p_day::text], to_jsonb(coalesce(p_value, ''))), sheet_total = null
   where id = p_id
  returning *;
$$;
revoke all on function public.tabel_set_day(text, int, text) from public, anon;
grant execute on function public.tabel_set_day(text, int, text) to authenticated;

-- ===== Табель из ИИ-консьержа (28.12.2026) =====
-- Строки timesheet с id «ГГГГ-ММ|c:логин» пишет загрузчик из консьержа (loader/concierge_tabel.py): смены ставят там.
-- Вошедший на сайт сотрудник может поменять в такой строке только аванс; добавить, удалить или поменять дни не может.
-- Загрузчик (service_role) и правки из панели Supabase под запрет не попадают. Сайт и без этого триггера такие строки
-- не редактирует: триггер закрывает то же самое на стороне базы.
create or replace function private.timesheet_concierge_lock() returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'INSERT' then
    if new.id like '%|c:%' then raise exception 'Строки табеля из ИИ-консьержа добавляет только загрузчик'; end if;
    return new;
  end if;
  if old.id like '%|c:%' and (tg_op = 'DELETE'
     or (to_jsonb(new) - 'advance' - 'updated_by' - 'updated_at') is distinct from (to_jsonb(old) - 'advance' - 'updated_by' - 'updated_at')) then
    raise exception 'Смены этого сотрудника ставят в ИИ-консьерже';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke all on function private.timesheet_concierge_lock() from public, anon, authenticated;
drop trigger if exists timesheet_concierge_lock on public.timesheet;
create trigger timesheet_concierge_lock before insert or update or delete on public.timesheet
  for each row execute function private.timesheet_concierge_lock();

-- Штатное расписание (меняют сотрудники со входом)
create table if not exists public.staff (
  id          uuid primary key default gen_random_uuid(),
  sort        int not null default 0,
  position    text not null default '',
  full_name   text not null default '',
  rate_count  numeric,
  shift_rate  numeric,                   -- ставка за смену, сом
  salary      numeric,                   -- оклад, сом в месяц
  schedule    text,                      -- график, например 2/2
  norm_hours  numeric,
  hired       date,
  phone       text,
  note        text,
  updated_by  text,
  updated_at  timestamptz not null default now()
);
alter table public.staff enable row level security;
revoke all on public.staff from anon, authenticated;
grant select, insert, update, delete on public.staff to authenticated;
create policy "allowed read" on public.staff for select to authenticated using ((select private.is_allowed()));
create policy "allowed insert" on public.staff for insert to authenticated with check ((select private.is_allowed()));
create policy "allowed update" on public.staff for update to authenticated using ((select private.is_allowed())) with check ((select private.is_allowed()));
create policy "allowed delete" on public.staff for delete to authenticated using ((select private.is_allowed()));
create trigger stamp_staff before insert or update on public.staff for each row execute function private.stamp_edit();

-- ===== Роли и журнал изменений (09.12.2026) =====
-- owner — всё и журнал; manager — всё, кроме журнала; reception — только табель (клетки дней через tabel_set_day)
alter table public.allowed_emails add column if not exists role text not null default 'manager';
alter table public.allowed_emails add constraint allowed_emails_role_check check (role in ('owner', 'manager', 'reception'));

create or replace function private.my_role() returns text language sql stable security definer set search_path = '' as $$
  select role from public.allowed_emails where email = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;
create or replace function private.is_full() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('owner', 'manager') from public.allowed_emails where email = lower(coalesce(auth.jwt() ->> 'email', ''))), false);
$$;
create or replace function private.is_owner() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'owner' from public.allowed_emails where email = lower(coalesce(auth.jwt() ->> 'email', ''))), false);
$$;
revoke all on function private.my_role(), private.is_full(), private.is_owner() from public, anon;
grant execute on function private.my_role(), private.is_full(), private.is_owner() to authenticated;

-- Чтение кассы, сводки, статусов и штатного — только owner/manager (политики «full read/insert/update/delete»
-- заменяют прежние «allowed …» на shifts, operations, cash_handovers, load_runs, rooms_daily, anom_status, staff);
-- строки табеля добавляют/меняют/удаляют только owner/manager, клетки дней — все со входом через функцию:
create or replace function public.tabel_set_day(p_id text, p_day int, p_value text)
returns public.timesheet language plpgsql security definer set search_path = '' as $$
declare r public.timesheet;
begin
  if not private.is_allowed() then raise exception 'нет доступа'; end if;
  if p_day < 1 or p_day > 31 then raise exception 'неверный день'; end if;
  update public.timesheet
     set days = jsonb_set(days, array[p_day::text], to_jsonb(left(coalesce(p_value, ''), 40))), sheet_total = null,
         updated_by = lower(coalesce(auth.jwt() ->> 'email', '')), updated_at = now()
   where id = p_id
  returning * into r;
  return r;
end;
$$;
create policy "owner reads all" on public.allowed_emails for select to authenticated using ((select private.is_owner()));

-- Журнал: каждое изменение табеля, штатного, статусов нестыковок и списка доступа, плюс входы на сайт.
-- Пишут только триггеры и log_event (security definer); читает только владелец.
create table if not exists public.audit_log (
  id bigint generated always as identity primary key, at timestamptz not null default now(),
  actor text, tbl text not null, row_id text, action text not null, label text, changes jsonb not null default '{}'::jsonb);
create index if not exists audit_log_at on public.audit_log (at desc);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
create policy "owner read" on public.audit_log for select to authenticated using ((select private.is_owner()));
-- private.audit(): after insert/update/delete на timesheet, staff, anom_status, allowed_emails;
-- в changes — {поле: [было, стало]}, для табеля по дням: {"день 05": ["off", "12"]}.
-- public.log_event(p_action): отметка «Вход» при открытии сайта.

-- ===== Доступ по разделам (09.12.2026) =====
alter table public.allowed_emails add column if not exists perms text[] not null default '{}';
create or replace function private.has_perm(p text[]) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'owner' or perms && p from public.allowed_emails where email = lower(coalesce(auth.jwt() ->> 'email', ''))), false);
$$;
-- Политики «perm …»: касса (shifts, operations, cash_handovers, load_runs) — любой из overview/income/expenses/avans/week/analytics/anom;
-- rooms_daily — rooms/overview/anom; anom_status — anom; staff — tabel; timesheet: чтение — tabel/tabel_cal, строки — tabel;
-- tabel_set_day проверяет tabel/tabel_cal. Владелец меняет perms и note (grant update (perms, note)) и может удалить строку (кроме владельца).
grant update (perms, note), delete on public.allowed_emails to authenticated;
create policy "owner update" on public.allowed_emails for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner delete" on public.allowed_emails for delete to authenticated using ((select private.is_owner()) and role <> 'owner');

-- ===== Роли доступа (09.12.2026) =====
create table if not exists public.access_roles (
  key text primary key, name text not null, perms text[] not null default '{}', sort int not null default 0,
  updated_by text, updated_at timestamptz not null default now());
insert into public.access_roles(key, name, perms, sort) values
  ('accountant', 'Бухгалтер', array['overview','rooms','anom','income','expenses','avans','tabel','week','analytics'], 1),
  ('reception', 'Ресепшен', array['tabel_cal'], 2),
  ('housekeeping', 'Старший менеджер housekeeping', array['tabel_cal'], 3)
on conflict (key) do nothing;
-- RLS: читает и меняет только владелец; триггеры stamp_edit и audit.
-- allowed_emails.role: 'owner' | ключ роли | 'custom' (тогда разделы из allowed_emails.perms).
create or replace function private.has_perm(p text[]) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select a.role = 'owner' or (case when a.role = 'custom' or r.key is null then a.perms else r.perms end) && p
      from public.allowed_emails a left join public.access_roles r on r.key = a.role
     where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))), false);
$$;
-- public.my_access(): свой email, подпись, роль, название роли и действующие разделы (для сайта).

-- ===== Добавление сотрудников с сайта (09.12.2026) =====
grant insert (email, note, role, perms) on public.allowed_emails to authenticated;
create policy "owner insert" on public.allowed_emails for insert to authenticated with check ((select private.is_owner()) and role <> 'owner');
-- public.log_event2(p_action, p_label): отметка в журнале от имени вошедшего (используется функцией staff-access).

-- ===== Зарплатные ведомости (09.12.2026) =====
create table if not exists public.payroll (
  id text primary key, month text not null, sheet text, row_no smallint,
  name text not null, position text, rate text, rate_num numeric,
  advance numeric, extra_advance numeric, shifts numeric, accrued numeric, to_pay numeric, note text,
  loaded_at timestamptz not null default now());
create index if not exists payroll_month on public.payroll (month);
alter table public.payroll enable row level security;
revoke all on public.payroll from anon, authenticated;
grant select on public.payroll to authenticated;
create policy "perm read" on public.payroll for select to authenticated using ((select private.has_perm(array['tabel'])));

alter table public.staff add column if not exists salary_usd numeric;   -- оклад в долларах
alter table public.staff add column if not exists bonus_pct numeric;    -- % с оборота месяца
alter table public.payroll add column if not exists turnover numeric;   -- оборот месяца (строка бонуса ген. директора)

-- Миграция tabel_past_lock: прошедшие заполненные смены защищены.
-- Триггер private.tabel_past_lock (before update/delete на timesheet): для вошедших пользователей
-- без права tabel_past нельзя менять или очищать заполненный день, дата которого раньше сегодняшней
-- (время Бишкека), и нельзя удалить строку с такими днями. Владелец — всегда может, бухгалтеру право
-- tabel_past добавлено в роль. Загрузчик (service role) не ограничен.

-- Миграция tabel_depts_scope: отделы в календаре смен по ролям.
-- access_roles.depts и allowed_emails.depts (для «Своей настройки»): ключи admin, reception, hk, bell,
-- kitchen, tech, other; пустой список = все отделы. private.dept_of(position) — то же правило, что
-- window.kxDept. private.my_depts()/dept_ok() фильтруют строки timesheet в политиках чтения и записи и в
-- tabel_set_day. Ресепшен: reception+bell, housekeeping: hk. my_access() возвращает depts.

-- Таблица бухгалтера «Расходы и Доходы» (Google-таблица, загрузчик читает каждый час: loader/buh.py)
create table if not exists public.buh_ops (
  id text primary key,            -- out|блок|строка, in|строка|колонка, total|строка|колонка
  kind text not null check (kind in ('in','out','total')),
  block smallint, row_no smallint,
  date date, date_raw text, month text,
  amount numeric not null, currency text not null default 'KGS',
  account text,                   -- для расходов — «Источник», для поступлений — счёт (Наличные, Оптима, Бакай…)
  counterparty text, category text, note text,
  loaded_at timestamptz default now()
);
alter table public.buh_ops enable row level security;
create policy "perm read" on public.buh_ops for select to authenticated using ((select private.has_perm(array['buh'])));
grant select on public.buh_ops to authenticated;
-- Право «buh» (вкладка «Бухгалтерия») выдаётся в «Доступах»; у роли «Бухгалтер» оно есть по умолчанию.

-- ===== Данные 1С (27.12.2026) =====
-- Снимок бухгалтерской базы 1С. Выгружает и отправляет компьютер, на котором стоит 1С (скрипты лежат там, не здесь).
-- Читают владелец и те, кому в «Доступах» открыт раздел «1С» (право onec). С сайта эти таблицы не меняются.
-- Таблицы: onec_money (банк и касса), onec_purchases + onec_purchase_lines, onec_advance_reports, onec_postings,
-- onec_counterparties, onec_contracts, onec_items, onec_fixed_assets, onec_employees, onec_payroll, onec_runs (журнал загрузок).
-- У каждой: enable row level security; revoke all from anon, authenticated; grant select to authenticated;
-- create policy "perm read" for select to authenticated using ((select private.has_perm(array['onec']))).
-- onec_employees.salary_type: «Оклад» (за месяц) или «за выход» (за смену) — суммы разных видов не складывать.
-- Приём данных: public.onec_load(p_secret, p_data) заменяет содержимое всех таблиц onec_* за один раз. В базе лежит только
-- SHA-256 ключа (private.onec_key); отключить приём: delete from private.onec_key.
-- Полный текст — в миграциях проекта: onec_tables, onec_load, onec_employees_salary_type.

-- ===== Закуп (28.12.2026) =====
-- Таблицы zakup_* (заявки, позиции, обсуждение, чеки, подотчёт, история), функции zakup_*, хранилище фото zakup
-- и роли «Закупщик» / «Сотрудник: только закуп» — в supabase/zakup.sql; начальный список продуктов — supabase/zakup_seed.sql.
-- Права: zakup (заявки и приёмка), zakup_buy (закупщик), zakup_ctrl (контроль и деньги).

-- ===== Архив нестыковок (28.12.2026) =====
-- Разобранную нестыковку бухгалтерии можно убрать из списков: сайт ставит время в archived_at, «вернуть» — снова null.
-- Строка не удаляется, статус и кто его поставил остаются. Права прежние: пишет тот, кому можно менять статусы.
alter table public.anom_status add column if not exists archived_at timestamptz;
