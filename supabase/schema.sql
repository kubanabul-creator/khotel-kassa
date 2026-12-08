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
