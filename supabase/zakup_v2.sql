-- ===== Закуп, версия 2 (29.12.2026) =====
-- Решения владельца по макетам v4:
--   • отделы в интерфейсе не выбирают и не показывают — видно, кто заказал;
--   • отправленный заказ менять нельзя (ни количество, ни отмена своей позиции);
--   • если у человека есть некупленный заказ, новый заказ — «дозаказ» с обязательной причиной:
--     почему это не вошло в общий заказ. Причину видят закупщик и владелец.
-- Применять после zakup.sql.

alter table public.zakup_requests add column if not exists extra boolean not null default false;
alter table public.zakup_requests add column if not exists reason text;

-- Новый заказ. p_items: [{product_id?, name, unit, qty, detail?}]. Продукта нет в списке — он добавляется.
-- Отдел ставится сам по роли (для отчётов), в интерфейсе его нет.
-- Старая функция zakup_create(p_dept, …) не удаляется, а отвечает «обновите страницу»: так в базе ничего не стирается,
-- а обойти правило дозаказа через старую функцию нельзя.
create or replace function public.zakup_create(p_dept text, p_need text, p_note text, p_items jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
begin
  raise exception 'Раздел «Закуп» обновился. Обновите страницу и отправьте заказ ещё раз';
end $$;
create or replace function public.zakup_create(p_need text, p_note text, p_items jsonb, p_reason text default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare r bigint; it jsonb; pid bigint; nm text; un text; pn text; pu text; q numeric; n int := 0;
  ex boolean; why text := nullif(left(trim(coalesce(p_reason, '')), 300), ''); dp text; nd text := coalesce(nullif(p_need, ''), 'next');
begin
  perform private.zk_need(array['zakup','zakup_buy','zakup_ctrl']);
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'В заказе нет позиций'; end if;
  if jsonb_array_length(p_items) > 100 then raise exception 'Слишком много позиций в одном заказе'; end if;
  if nd not in ('urgent','next','later') then raise exception 'Недопустимый срок'; end if;
  -- Дозаказ: у автора уже есть позиции, которые ещё не купили
  select exists (select 1 from public.zakup_items i join public.zakup_requests rq on rq.id = i.request_id
                  where rq.org = private.zk_org() and rq.author = private.zk_email() and i.status in ('new','take','ask')) into ex;
  if ex and why is null then raise exception 'Это дозаказ: напишите, почему это не вошло в общий заказ'; end if;
  dp := case private.my_role() when 'housekeeping' then 'hk' when 'accountant' then 'office' else 'other' end;
  insert into public.zakup_requests (org, dept, need, note, author, author_name, extra, reason)
  values (private.zk_org(), dp, nd, nullif(left(trim(coalesce(p_note, '')), 500), ''), private.zk_email(), private.zk_name(), ex, case when ex then why end)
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
        insert into public.zakup_products (org, name, unit, grp, created_by)
        values (private.zk_org(), nm, un, case dp when 'hk' then 'hk' when 'office' then 'office' else 'other' end, private.zk_email())
        returning id into pid;
      end if;
    end if;
    insert into public.zakup_items (org, request_id, product_id, name, unit, qty, detail)
    values (private.zk_org(), r, pid, nm, un, q, nullif(left(trim(coalesce(it ->> 'detail', '')), 200), ''));
    n := n + 1;
  end loop;
  perform private.zk_log(case when ex then 'Дозаказ' else 'Новый заказ' end, n || ' поз.' || coalesce(' · ' || why, ''), null, r);
  return r;
end $$;
revoke all on function public.zakup_create(text, text, jsonb, text) from public, anon;
grant execute on function public.zakup_create(text, text, jsonb, text) to authenticated;

-- Смена статуса позиции: закупщик — «в работе», «нет в наличии», «вернуть в список»;
-- отменить позицию может только контроль (владелец, бухгалтер). Автор свой отправленный заказ не меняет.
create or replace function public.zakup_set(p_item bigint, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare i public.zakup_items;
begin
  select * into i from public.zakup_items where id = p_item and org = private.zk_org() for update;
  if i.id is null then raise exception 'Позиция не найдена'; end if;
  if p_status = 'cancel' then
    perform private.zk_need(array['zakup_ctrl']);
    if i.status in ('bought','got') then raise exception 'Купленную позицию отменить нельзя'; end if;
  elsif p_status in ('take','new','none') then
    perform private.zk_need(array['zakup_buy','zakup_ctrl']);
    if i.status in ('got','cancel','bought') then raise exception 'Позиция уже закрыта'; end if;
  else raise exception 'Недопустимый статус';
  end if;
  update public.zakup_items set status = p_status, updated_at = now() where id = i.id;
  perform private.zk_log(case p_status when 'cancel' then 'Отменил' when 'take' then 'В работе' when 'none' then 'Нет в наличии' else 'Вернул в список' end,
    i.name || ' · ' || i.qty || ' ' || i.unit, i.id, i.request_id);
end $$;
