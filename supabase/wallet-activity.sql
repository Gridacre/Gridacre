begin;

-- Cash snapshots exclude these credits by default. Record the amount already
-- accounted for in a cash snapshot when importing a combined balance.
create table if not exists public.gridacre_cash_reconciliation (
  user_id uuid not null references public.gridacre_investors(user_id) on delete cascade,
  recorded_on date not null,
  included_crypto_cents bigint not null check (included_crypto_cents >= 0),
  primary key (user_id, recorded_on)
);
alter table public.gridacre_cash_reconciliation enable row level security;
revoke all on public.gridacre_cash_reconciliation from public, anon, authenticated;
grant select, insert, update, delete on public.gridacre_cash_reconciliation to service_role;

create or replace function public.gridacre_wallet_activity()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with credits as (
    select asset, credited_cents, coalesce(reviewed_at, created_at) as reviewed_at, id
      from public.gridacre_crypto_deposits
      where user_id = (select auth.uid()) and status = 'approved'
  ), reported as (
    select b.usd_cents, r.included_crypto_cents
      from public.gridacre_cash_balances b
      left join public.gridacre_cash_reconciliation r using (user_id, recorded_on)
      where b.user_id = (select auth.uid()) and b.account_type = 'cash'
        and b.recorded_on <= (now() at time zone 'UTC')::date
      order by b.recorded_on desc limit 1
  ), totals as (
    select (select usd_cents from reported) as reported_cents,
           coalesce((select included_crypto_cents from reported), 0) as included_cents,
           (select sum(credited_cents) from credits) as approved_cents
  )
  select jsonb_build_object(
    'cash', case
      when reported_cents is null and approved_cents is null then null
      when included_cents > coalesce(approved_cents, 0) then null
      else (coalesce(reported_cents, 0) + coalesce(approved_cents, 0) - included_cents)::text
    end,
    'reconciled', included_cents <= coalesce(approved_cents, 0),
    'deposits', coalesce((select jsonb_agg(jsonb_build_object(
      'executed_on', (reviewed_at at time zone 'UTC')::date,
      'asset', asset,
      'kind', 'crypto_deposit',
      'usd_cents', credited_cents::text
    ) order by reviewed_at nulls first, id) from credits), '[]'::jsonb)
  ) from totals;
$$;

revoke all on function public.gridacre_wallet_activity() from public, anon;
grant execute on function public.gridacre_wallet_activity() to authenticated;

commit;
