begin;

create table if not exists public.gridacre_crypto_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.gridacre_investors(user_id),
  asset text not null check (asset in ('btc', 'usdt', 'usdc')),
  txid text not null check (txid ~ '^[a-f0-9]{64}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  credited_cents bigint check (credited_cents between 1 and 1000000000000),
  reviewed_at timestamptz,
  verification_note text,
  created_at timestamptz not null default now(),
  unique (user_id, asset, txid)
);

-- Additive for existing deposits. Historical claims keep a null reported amount.
alter table public.gridacre_crypto_deposits
  add column if not exists reported_amount text check (
    reported_amount ~ '^(0|[1-9][0-9]{0,11})(\.[0-9]{1,8})?$'
    and reported_amount ~ '[1-9]'
    and (asset = 'btc' or reported_amount !~ '\.[0-9]{7,}$')
  );

create unique index if not exists gridacre_crypto_credited_once
  on public.gridacre_crypto_deposits (asset, txid) where status = 'approved';

-- Match the admin queues and the investor-specific history ordering.
create index if not exists gridacre_crypto_pending_queue
  on public.gridacre_crypto_deposits (created_at, id) where status = 'pending';
create index if not exists gridacre_crypto_reviewed_queue
  on public.gridacre_crypto_deposits (status, reviewed_at desc, id) where status <> 'pending';
create index if not exists gridacre_crypto_investor_history
  on public.gridacre_crypto_deposits (user_id, created_at desc, id);

alter table public.gridacre_crypto_deposits enable row level security;
revoke all on public.gridacre_crypto_deposits from public, anon, authenticated;
grant select (id, asset, txid, status, credited_cents, created_at, reported_amount)
  on public.gridacre_crypto_deposits to authenticated;
grant select on public.gridacre_crypto_deposits to service_role;
drop policy if exists gridacre_crypto_read_own on public.gridacre_crypto_deposits;
create policy gridacre_crypto_read_own on public.gridacre_crypto_deposits
  for select to authenticated using (user_id = (select auth.uid()));

drop function if exists public.gridacre_submit_crypto_deposit(text, text);
create or replace function public.gridacre_submit_crypto_deposit(p_asset text, p_txid text, p_amount text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  investor uuid := auth.uid();
begin
  if investor is null or not exists (select 1 from public.gridacre_investors where user_id = investor) then
    raise exception 'Investor enrollment is required' using errcode = '42501';
  end if;
  if p_amount is null or p_amount !~ '^(0|[1-9][0-9]{0,11})(\.[0-9]{1,8})?$'
      or p_amount !~ '[1-9]' or (p_asset <> 'btc' and p_amount ~ '\.[0-9]{7,}$') then
    raise exception 'Enter a valid amount for the selected asset' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(investor::text, 0));
  if exists (select 1 from public.gridacre_crypto_deposits
      where user_id = investor and asset = p_asset and txid = p_txid) then
    return;
  end if;
  if (select count(*) from public.gridacre_crypto_deposits where user_id = investor and status = 'pending') >= 20 then
    raise exception 'Too many pending deposits' using errcode = '22023';
  end if;
  insert into public.gridacre_crypto_deposits (user_id, asset, txid, reported_amount)
    values (investor, p_asset, p_txid, p_amount);
end;
$$;
revoke all on function public.gridacre_submit_crypto_deposit(text, text, text) from public, anon;
grant execute on function public.gridacre_submit_crypto_deposit(text, text, text) to authenticated;

create or replace function public.gridacre_review_crypto_deposit(p_id uuid, p_credited_cents bigint, p_verification_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(pg_catalog.length(pg_catalog.btrim(p_verification_note)),0) not between 12 and 1000 then
    raise exception 'Record the verified payment and how you established investor ownership';
  end if;
  update public.gridacre_crypto_deposits
    set status = case when p_credited_cents is null then 'rejected' else 'approved' end,
        credited_cents = p_credited_cents, reviewed_at = now(), verification_note = p_verification_note
    where id = p_id and status = 'pending';
  if not found then raise exception 'Deposit is missing or has already been reviewed'; end if;
end;
$$;
revoke all on function public.gridacre_review_crypto_deposit(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.gridacre_review_crypto_deposit(uuid, bigint, text) to service_role;

create or replace function public.gridacre_crypto_total()
returns text
language sql stable security invoker set search_path = ''
as $$
  select coalesce(sum(credited_cents), 0)::text from public.gridacre_crypto_deposits where status = 'approved';
$$;
revoke all on function public.gridacre_crypto_total() from public, anon;
grant execute on function public.gridacre_crypto_total() to authenticated;

commit;
