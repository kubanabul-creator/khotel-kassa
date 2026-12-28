-- ===== Закуп (28.12.2026) =====
-- Отделы пишут заявки, закупщик покупает и вносит чеки, отдел принимает покупки, владелец и бухгалтер контролируют.
-- Права (выдаются галочками в «Доступах»):
--   zakup      — писать заявки, обсуждать позиции, принимать покупки. Деньги и чеки не видны.
--   zakup_buy  — закупщик: список «Купить», чеки с фото, подотчёт, дата ближайшей закупки, список продуктов.
--   zakup_ctrl — контроль: все суммы, подотчёт и выдача денег закупщику, «чек сдан», «можно / не покупать».
--   Владелец видит и может всё.
-- org — объект (отель). Сейчас один, 'khotel'. Поле заложено, чтобы позже подключать другие объекты по подписке:
-- private.zk_org() тогда будет брать объект из записи пользователя, а политики уже фильтруют по нему.
-- Писать в таблицы можно только через функции zakup_* ниже: они проверяют права и допустимые переходы статусов.

create or replace function private.zk_org() returns text language sql stable set search_path = '' as $$ select 'khotel'::text $$;
create or replace function private.zk_name() returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select coalesce(nullif(a.note, ''), split_part(a.email, '@', 1)) from public.allowed_emails a
                    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))), '');
$$;
create or replace function private.zk_email() returns text language sql stable set search_path = '' as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

-- Список продуктов и вещей (основа — лист «Для закупщика» таблицы «Меню завтрака K Hotel — калькуляция»).
-- price — цена по списку, last_price — цена последней покупки (обновляется из чеков). Потом станет номенклатурой склада.
create table if not exists public.zakup_products (
  id bigint generated always as identity primary key,
  org text not null default 'khotel',
  name text not null, unit text not null default 'шт',
  grp text not null default 'other' check (grp in ('dairy','meat','veg','fruit','grocery','bread','drinks','bar','hk','tech','office','other')),
  price numeric, last_price numeric, last_at timestamptz,
  note text, active boolean not null default true,
  created_by text, created_at timestamptz not null default now());
create unique index if not exists zakup_products_name on public.zakup_products (org, lower(name));

-- Заявка: отдел, срок, кто написал
create table if not exists public.zakup_requests (
  id bigint generated always as identity primary key,
  org text not null default 'khotel',
  dept text not null check (dept in ('kitchen','bar','hk','tech','office','other')),
  need text not null default 'next' check (need in ('urgent','next','later')),
  note text, author text not null, author_name text,
  created_at timestamptz not null default now());
create index if not exists zakup_requests_at on public.zakup_requests (org, created_at desc);

-- Позиция заявки. Статусы:
--   new — пришла закупщику; take — в работе; ask — обсуждение (вопрос владельца или бухгалтера); no — «не покупать»;
--   none — нет в наличии; bought — куплено, ждёт приёмки; got — отдел получил;
--   missing — не пришло; wrong — не тот товар (обе снова у закупщика); cancel — отдел отменил.
create table if not exists public.zakup_items (
  id bigint generated always as identity primary key,
  org text not null default 'khotel',
  request_id bigint not null references public.zakup_requests(id) on delete cascade,
  product_id bigint references public.zakup_products(id),
  name text not null, unit text not null, qty numeric not null check (qty > 0), detail text,
  status text not null default 'new' check (status in ('new','take','ask','no','none','bought','got','missing','wrong','cancel')),
  bought_qty numeric, price numeric, total numeric, receipt_id bigint, bought_at timestamptz,
  got_at timestamptz, got_by text, got_note text,
  comments int not null default 0, last_comment text,
  updated_at timestamptz not null default now());
create index if not exists zakup_items_req on public.zakup_items (request_id);
create index if not exists zakup_items_status on public.zakup_items (org, status);

-- Обсуждение позиции (вопрос закупщика, слово владельца, ответ отдела)
create table if not exists public.zakup_comments (
  id bigint generated always as identity primary key,
  org text not null default 'khotel',
  item_id bigint not null references public.zakup_items(id) on delete cascade,
  author text not null, author_name text,
  kind text not null default 'text' check (kind in ('text','ok','no','cheaper','why','none')),
  body text, created_at timestamptz not null default now());
create index if not exists zakup_comments_item on public.zakup_comments (item_id, id);

-- Чек закупщика: магазин, чьи деньги, сумма, фото (путь в хранилище zakup), сдан ли бухгалтеру
create table if not exists public.zakup_receipts (
  id bigint generated always as identity primary key,
  org text not null default 'khotel',
  buyer text not null, buyer_name text, shop text,
  money text not null default 'advance' check (money in ('advance','cash')),
  total numeric not null default 0, photo text,
  handed boolean not null default false, handed_by text, handed_at timestamptz,
  created_at timestamptz not null default now());

-- Подотчёт закупщика: выдано переводом или наличными (+), возврат остатка (−)
create table if not exists public.zakup_money (
  id bigint generated always as identity primary key,
  org text not null default 'khotel',
  amount numeric not null check (amount <> 0),
  way text not null check (way in ('transfer','cash','return')),
  note text, author text not null, author_name text,
  at timestamptz not null default now());

-- Ближайшая закупка (дата поездки закупщика)
create table if not exists public.zakup_settings (
  org text primary key, next_trip date, trip_note text, updated_by text, updated_at timestamptz not null default now());

-- История раздела: кто, что и когда. money = запись про деньги (видна только закупщику, контролю и владельцу)
create table if not exists public.zakup_events (
  id bigint generated always as identity primary key,
  org text not null default 'khotel',
  at timestamptz not null default now(),
  actor text, actor_name text, item_id bigint, request_id bigint,
  action text not null, body text, money boolean not null default false);
create index if not exists zakup_events_at on public.zakup_events (org, id desc);

-- ===== Доступ на чтение =====
do $$ declare t text; begin
  foreach t in array array['zakup_products','zakup_requests','zakup_items','zakup_comments','zakup_receipts','zakup_money','zakup_settings','zakup_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
create policy "zakup read" on public.zakup_products for select to authenticated using (org = (select private.zk_org()) and (select private.has_perm(array['zakup','zakup_buy','zakup_ctrl'])));
create policy "zakup read" on public.zakup_requests for select to authenticated using (org = (select private.zk_org()) and (select private.has_perm(array['zakup','zakup_buy','zakup_ctrl'])));
create policy "zakup read" on public.zakup_items    for select to authenticated using (org = (select private.zk_org()) and (select private.has_perm(array['zakup','zakup_buy','zakup_ctrl'])));
create policy "zakup read" on public.zakup_comments for select to authenticated using (org = (select private.zk_org()) and (select private.has_perm(array['zakup','zakup_buy','zakup_ctrl'])));
create policy "zakup read" on public.zakup_settings for select to authenticated using (org = (select private.zk_org()) and (select private.has_perm(array['zakup','zakup_buy','zakup_ctrl'])));
create policy "zakup read" on public.zakup_events   for select to authenticated using (org = (select private.zk_org())
  and (select private.has_perm(array['zakup','zakup_buy','zakup_ctrl'])) and (not money or (select private.has_perm(array['zakup_buy','zakup_ctrl']))));
create policy "zakup money read" on public.zakup_receipts for select to authenticated using (org = (select private.zk_org()) and (select private.has_perm(array['zakup_buy','zakup_ctrl'])));
create policy "zakup money read" on public.zakup_money    for select to authenticated using (org = (select private.zk_org()) and (select private.has_perm(array['zakup_buy','zakup_ctrl'])));

-- ===== Запись: только через функции =====
create or replace function private.zk_need(p text[]) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_perm(p) then raise exception 'Нет доступа к этому действию' using errcode = '42501'; end if;
end $$;

create or replace function private.zk_log(p_action text, p_body text, p_item bigint default null, p_req bigint default null, p_money boolean default false)
returns void language sql security definer set search_path = '' as $$
  insert into public.zakup_events (org, actor, actor_name, item_id, request_id, action, body, money)
  values (private.zk_org(), private.zk_email(), private.zk_name(), p_item, p_req, p_action, left(p_body, 500), p_money);
$$;

-- Новая заявка. p_items: [{product_id?, name, unit, qty, detail?}]. Продукта нет в списке — он добавляется.
create or replace function public.zakup_create(p_dept text, p_need text, p_note text, p_items jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare r bigint; it jsonb; pid bigint; nm text; un text; pn text; pu text; q numeric; n int := 0;
begin
  perform private.zk_need(array['zakup','zakup_buy','zakup_ctrl']);
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'В заявке нет позиций'; end if;
  if jsonb_array_length(p_items) > 100 then raise exception 'Слишком много позиций в одной заявке'; end if;
  insert into public.zakup_requests (org, dept, need, note, author, author_name)
  values (private.zk_org(), p_dept, coalesce(nullif(p_need, ''), 'next'), nullif(left(trim(coalesce(p_note, '')), 500), ''), private.zk_email(), private.zk_name())
  returning id into r;
  for it in select * from jsonb_array_elements(p_items) loop
    nm := left(trim(coalesce(it ->> 'name', '')), 120);
    un := left(trim(coalesce(nullif(it ->> 'unit', ''), 'шт')), 20);
    q := (it ->> 'qty')::numeric;
    if nm = '' or q is null or q <= 0 then raise exception 'Проверьте позицию «%»: название и количество', nm; end if;
    pid := nullif(it ->> 'product_id', '')::bigint;
    if pid is not null then
      select name, unit into pn, pu from public.zakup_products where id = pid and org = private.zk_org();
      if found then nm := pn; un := pu; else pid := null; end if;
    end if;
    if pid is null then
      select id into pid from public.zakup_products where org = private.zk_org() and lower(name) = lower(nm);
      if pid is null then
        insert into public.zakup_products (org, name, unit, grp, created_by) values (private.zk_org(), nm, un,
          case p_dept when 'hk' then 'hk' when 'bar' then 'bar' when 'tech' then 'tech' when 'office' then 'office' else 'other' end, private.zk_email())
        returning id into pid;
      end if;
    end if;
    insert into public.zakup_items (org, request_id, product_id, name, unit, qty, detail)
    values (private.zk_org(), r, pid, nm, un, q, nullif(left(trim(coalesce(it ->> 'detail', '')), 200), ''));
    n := n + 1;
  end loop;
  perform private.zk_log('Новая заявка', n || ' поз.' || coalesce(' · ' || nullif(trim(p_note), ''), ''), null, r);
  return r;
end $$;

-- Смена статуса позиции: закупщик — «в работе», «нет в наличии», «вернуть в новые»; отдел — «отменить» свою новую позицию.
create or replace function public.zakup_set(p_item bigint, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare i public.zakup_items; a text;
begin
  select * into i from public.zakup_items where id = p_item and org = private.zk_org() for update;
  if i.id is null then raise exception 'Позиция не найдена'; end if;
  select author into a from public.zakup_requests where id = i.request_id;
  if p_status = 'cancel' then
    if not (private.has_perm(array['zakup_ctrl']) or (a = private.zk_email() and i.status in ('new','ask','none'))) then
      raise exception 'Отменить можно только свою позицию, пока её не купили';
    end if;
  elsif p_status in ('take','new','none') then
    perform private.zk_need(array['zakup_buy','zakup_ctrl']);
    if i.status in ('got','cancel') then raise exception 'Позиция уже закрыта'; end if;
  else raise exception 'Недопустимый статус';
  end if;
  update public.zakup_items set status = p_status, updated_at = now() where id = i.id;
  perform private.zk_log(case p_status when 'cancel' then 'Отменил' when 'take' then 'В работе' when 'none' then 'Нет в наличии' else 'Вернул в новые' end,
    i.name || ' · ' || i.qty || ' ' || i.unit, i.id, i.request_id);
end $$;

-- Комментарий к позиции. kind: text — просто текст; ok / no / why / cheaper — слово владельца или контроля
-- (ok → снова «новая», no → «не покупать», why / cheaper → «обсуждение»); none — закупщик: нет в наличии.
create or replace function public.zakup_comment(p_item bigint, p_kind text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare i public.zakup_items; st text; b text := nullif(left(trim(coalesce(p_body, '')), 1000), '');
begin
  perform private.zk_need(array['zakup','zakup_buy','zakup_ctrl']);
  select * into i from public.zakup_items where id = p_item and org = private.zk_org() for update;
  if i.id is null then raise exception 'Позиция не найдена'; end if;
  if p_kind in ('ok','no','why','cheaper') then perform private.zk_need(array['zakup_ctrl']);
  elsif p_kind = 'none' then perform private.zk_need(array['zakup_buy','zakup_ctrl']);
  elsif p_kind = 'text' then if b is null then raise exception 'Пустой комментарий'; end if;
  else raise exception 'Недопустимый вид комментария'; end if;
  b := coalesce(b, case p_kind when 'ok' then 'Можно покупать' when 'no' then 'Не покупать' when 'why' then 'Зачем?' when 'cheaper' then 'Найти дешевле' when 'none' then 'Нет в наличии' end);
  insert into public.zakup_comments (org, item_id, author, author_name, kind, body) values (private.zk_org(), i.id, private.zk_email(), private.zk_name(), p_kind, b);
  st := case
    when i.status in ('got','cancel','bought') then i.status
    when p_kind = 'ok' and i.status in ('ask','no') then 'new'
    when p_kind = 'no' then 'no'
    when p_kind in ('why','cheaper') then 'ask'
    when p_kind = 'none' then 'none'
    else i.status end;
  update public.zakup_items set comments = comments + 1, last_comment = left(private.zk_name(), 40) || ': ' || left(b, 160), status = st, updated_at = now() where id = i.id;
  perform private.zk_log('Комментарий', i.name || ': ' || b, i.id, i.request_id);
end $$;

-- Чек закупщика. p_lines: [{item, qty, price}]. Купил меньше, чем просили, — остаток остаётся отдельной новой позицией.
create or replace function public.zakup_receipt(p_shop text, p_money text, p_photo text, p_lines jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare rc bigint; l jsonb; i public.zakup_items; q numeric; pr numeric; tot numeric := 0; n int := 0;
begin
  perform private.zk_need(array['zakup_buy']);
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'В чеке нет позиций'; end if;
  insert into public.zakup_receipts (org, buyer, buyer_name, shop, money, photo)
  values (private.zk_org(), private.zk_email(), private.zk_name(), nullif(left(trim(coalesce(p_shop, '')), 80), ''),
          coalesce(nullif(p_money, ''), 'advance'), nullif(p_photo, ''))
  returning id into rc;
  for l in select * from jsonb_array_elements(p_lines) loop
    select * into i from public.zakup_items where id = (l ->> 'item')::bigint and org = private.zk_org() for update;
    if i.id is null then raise exception 'Позиция не найдена'; end if;
    if i.status not in ('new','take','ask','none','missing','wrong') then raise exception 'Позицию «%» сейчас покупать нельзя', i.name; end if;
    q := (l ->> 'qty')::numeric; pr := (l ->> 'price')::numeric;
    if q is null or q <= 0 or pr is null or pr < 0 then raise exception 'Проверьте количество и цену: %', i.name; end if;
    if q < i.qty then
      insert into public.zakup_items (org, request_id, product_id, name, unit, qty, detail)
      values (i.org, i.request_id, i.product_id, i.name, i.unit, i.qty - q, i.detail);
    end if;
    update public.zakup_items set status = 'bought', bought_qty = q, qty = least(i.qty, q), price = pr, total = round(q * pr, 2),
      receipt_id = rc, bought_at = now(), got_at = null, got_by = null, got_note = null, updated_at = now() where id = i.id;
    if i.product_id is not null then update public.zakup_products set last_price = pr, last_at = now() where id = i.product_id; end if;
    tot := tot + round(q * pr, 2); n := n + 1;
  end loop;
  update public.zakup_receipts set total = tot where id = rc;
  perform private.zk_log('Внёс чек', n || ' поз. · ' || tot || ' сом' || coalesce(' · ' || nullif(trim(p_shop), ''), ''), null, null, true);
  return rc;
end $$;

-- Приёмка: got — получили, missing — не пришло, wrong — не тот товар (две последние возвращают позицию закупщику)
create or replace function public.zakup_receive(p_item bigint, p_result text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare i public.zakup_items;
begin
  perform private.zk_need(array['zakup','zakup_buy','zakup_ctrl']);
  if p_result not in ('got','missing','wrong') then raise exception 'Недопустимый результат'; end if;
  select * into i from public.zakup_items where id = p_item and org = private.zk_org() for update;
  if i.id is null then raise exception 'Позиция не найдена'; end if;
  if i.status <> 'bought' then raise exception 'Эту позицию ещё не купили'; end if;
  update public.zakup_items set status = p_result, got_at = now(), got_by = private.zk_name(),
    got_note = nullif(left(trim(coalesce(p_note, '')), 300), ''), updated_at = now() where id = i.id;
  perform private.zk_log(case p_result when 'got' then 'Получили' when 'missing' then 'Не пришло' else 'Не тот товар' end,
    i.name || coalesce(': ' || nullif(trim(p_note), ''), ''), i.id, i.request_id);
end $$;

-- Подотчёт: выдать закупщику деньги (transfer / cash) или принять возврат (return)
create or replace function public.zakup_money_add(p_amount numeric, p_way text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.zk_need(array['zakup_ctrl']);
  if p_amount is null or p_amount <= 0 then raise exception 'Сумма должна быть больше нуля'; end if;
  if p_way not in ('transfer','cash','return') then raise exception 'Недопустимый способ'; end if;
  insert into public.zakup_money (org, amount, way, note, author, author_name)
  values (private.zk_org(), case when p_way = 'return' then -p_amount else p_amount end, p_way,
          nullif(left(trim(coalesce(p_note, '')), 200), ''), private.zk_email(), private.zk_name());
  perform private.zk_log(case p_way when 'transfer' then 'Перевод закупщику' when 'cash' then 'Наличные закупщику' else 'Возврат остатка' end,
    p_amount || ' сом' || coalesce(' · ' || nullif(trim(p_note), ''), ''), null, null, true);
end $$;

-- Чек сдан бухгалтеру (бумага получена)
create or replace function public.zakup_handed(p_receipt bigint, p_value boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.zk_need(array['zakup_ctrl']);
  update public.zakup_receipts set handed = p_value, handed_by = case when p_value then private.zk_name() end,
    handed_at = case when p_value then now() end where id = p_receipt and org = private.zk_org();
  if not found then raise exception 'Чек не найден'; end if;
  perform private.zk_log(case when p_value then 'Чек сдан' else 'Чек не сдан' end, 'чек №' || p_receipt, null, null, true);
end $$;

-- Дата ближайшей закупки
create or replace function public.zakup_trip(p_date date, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.zk_need(array['zakup_buy','zakup_ctrl']);
  insert into public.zakup_settings (org, next_trip, trip_note, updated_by, updated_at)
  values (private.zk_org(), p_date, nullif(left(trim(coalesce(p_note, '')), 120), ''), private.zk_email(), now())
  on conflict (org) do update set next_trip = excluded.next_trip, trip_note = excluded.trip_note, updated_by = excluded.updated_by, updated_at = now();
  perform private.zk_log('Ближайшая закупка', coalesce(to_char(p_date, 'DD.MM.YYYY'), 'не назначена') || coalesce(' · ' || nullif(trim(p_note), ''), ''));
end $$;

-- Список продуктов: добавить или поправить (закупщик и контроль)
create or replace function public.zakup_product_save(p_id bigint, p_name text, p_unit text, p_grp text, p_price numeric, p_active boolean)
returns bigint language plpgsql security definer set search_path = '' as $$
declare r bigint;
begin
  perform private.zk_need(array['zakup_buy','zakup_ctrl']);
  if trim(coalesce(p_name, '')) = '' then raise exception 'Нужно название'; end if;
  if p_id is null then
    insert into public.zakup_products (org, name, unit, grp, price, created_by)
    values (private.zk_org(), left(trim(p_name), 120), left(trim(coalesce(nullif(p_unit, ''), 'шт')), 20), coalesce(nullif(p_grp, ''), 'other'), p_price, private.zk_email())
    returning id into r;
  else
    update public.zakup_products set name = left(trim(p_name), 120), unit = left(trim(coalesce(nullif(p_unit, ''), 'шт')), 20),
      grp = coalesce(nullif(p_grp, ''), grp), price = p_price, active = coalesce(p_active, active)
     where id = p_id and org = private.zk_org() returning id into r;
    if r is null then raise exception 'Продукт не найден'; end if;
  end if;
  perform private.zk_log('Список продуктов', left(trim(p_name), 120) || coalesce(' · ' || p_price || ' сом', ''));
  return r;
end $$;

do $$ declare f text; begin
  foreach f in array array['zakup_create(text,text,text,jsonb)','zakup_set(bigint,text)','zakup_comment(bigint,text,text)','zakup_receipt(text,text,text,jsonb)',
    'zakup_receive(bigint,text,text)','zakup_money_add(numeric,text,text)','zakup_handed(bigint,boolean)','zakup_trip(date,text)',
    'zakup_product_save(bigint,text,text,text,numeric,boolean)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ===== Фото чеков: закрытое хранилище zakup =====
-- Путь: khotel/receipts/<случайное имя>.jpg. Загружает закупщик, смотрят закупщик, контроль и владелец (по временной ссылке).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('zakup', 'zakup', false, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "zakup photo upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'zakup' and (storage.foldername(name))[1] = (select private.zk_org()) and (select private.has_perm(array['zakup_buy'])));
create policy "zakup photo read" on storage.objects for select to authenticated
  using (bucket_id = 'zakup' and (storage.foldername(name))[1] = (select private.zk_org()) and (select private.has_perm(array['zakup_buy','zakup_ctrl'])));

-- ===== Готовые роли (владелец меняет галочки в «Доступах») =====
insert into public.access_roles (key, name, perms, sort) values
  ('buyer', 'Закупщик', array['zakup','zakup_buy'], 10),
  ('zakup_staff', 'Сотрудник: только закуп', array['zakup'], 11)
on conflict (key) do nothing;

-- ===== Служебные функции =====
-- В правилах чтения нужна только zk_org. Остальные вызываются изнутри функций zakup_* и снаружи недоступны.
revoke all on function private.zk_org() from public, anon;
grant execute on function private.zk_org() to authenticated;
revoke all on function private.zk_name() from public, anon, authenticated;
revoke all on function private.zk_email() from public, anon, authenticated;
revoke all on function private.zk_need(text[]) from public, anon, authenticated;
revoke all on function private.zk_log(text, text, bigint, bigint, boolean) from public, anon, authenticated;
