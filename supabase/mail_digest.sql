-- ===== Почта отеля (16.12.2026) =====
-- Сводка по ящику khotel.bishkek@gmail.com. Пишет скрипт mail/digest.gs (в аккаунте отеля, почта только на чтение)
-- в Google-таблицу, загрузчик переносит её сюда раз в час. Тексты писем, карты, коды и ссылки сюда не попадают.
-- kind: meta — время обновления и число рассылок; sum — брони/отмены/изменения по каналам за 24 ч и 7 дней;
-- wait — переписки, которые ждут ответа отеля; sus — подозрительные письма.
-- Читает ТОЛЬКО владелец (private.is_owner). Пишет только загрузчик по service key.
create table if not exists public.mail_digest (
  id text primary key,
  kind text not null check (kind in ('meta', 'sum', 'wait', 'sus')),
  data jsonb not null default '{}'::jsonb,
  loaded_at timestamptz not null default now());
alter table public.mail_digest enable row level security;
revoke all on public.mail_digest from anon, authenticated;
grant select on public.mail_digest to authenticated;
drop policy if exists "owner read" on public.mail_digest;
create policy "owner read" on public.mail_digest for select to authenticated using ((select private.is_owner()));
