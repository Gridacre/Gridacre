begin;

create table if not exists public.gridacre_investors (
  user_id uuid primary key references auth.users(id) on delete restrict
);

create table if not exists public.gridacre_investment_portfolios (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  name text not null check (length(trim(name)) between 1 and 120)
);

create table if not exists public.gridacre_share_prices (
  portfolio_id text not null references public.gridacre_investment_portfolios(id),
  priced_on date not null,
  usd_micros bigint not null check (usd_micros between 0 and 1000000000000),
  primary key (portfolio_id, priced_on)
);

create table if not exists public.gridacre_investor_activity (
  user_id uuid not null references public.gridacre_investors(user_id) on delete restrict,
  source_id text not null check (length(trim(source_id)) between 1 and 200),
  portfolio_id text not null references public.gridacre_investment_portfolios(id),
  executed_on date not null,
  kind text not null check (kind in ('investment','sale','dividend','reinvestment')),
  usd_cents bigint not null check (usd_cents between 1 and 1000000000000),
  shares_micros bigint not null check (shares_micros between 0 and 1000000000000),
  primary key (user_id, source_id),
  check ((kind = 'dividend' and shares_micros = 0) or (kind <> 'dividend' and shares_micros > 0))
);

create index if not exists gridacre_investor_activity_dates
  on public.gridacre_investor_activity (user_id, executed_on, source_id);

create table if not exists public.gridacre_position_principal (
  user_id uuid not null references public.gridacre_investors(user_id) on delete restrict,
  portfolio_id text not null references public.gridacre_investment_portfolios(id),
  recorded_on date not null,
  usd_cents bigint not null check (usd_cents between 0 and 1000000000000),
  primary key (user_id, portfolio_id, recorded_on)
);

create table if not exists public.gridacre_cash_balances (
  user_id uuid not null references public.gridacre_investors(user_id) on delete restrict,
  account_type text not null check (account_type in ('cash', 'ira_cash')),
  recorded_on date not null,
  usd_cents bigint not null check (usd_cents between 0 and 1000000000000),
  primary key (user_id, account_type, recorded_on)
);

alter table public.gridacre_position_principal enable row level security;
alter table public.gridacre_cash_balances enable row level security;
revoke all on public.gridacre_position_principal, public.gridacre_cash_balances from public, anon, authenticated;
grant select on public.gridacre_position_principal, public.gridacre_cash_balances to authenticated;
grant select, insert, update, delete on public.gridacre_position_principal, public.gridacre_cash_balances to service_role;
drop policy if exists gridacre_read_own_principal on public.gridacre_position_principal;
create policy gridacre_read_own_principal on public.gridacre_position_principal for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists gridacre_read_own_cash on public.gridacre_cash_balances;
create policy gridacre_read_own_cash on public.gridacre_cash_balances for select to authenticated
  using (user_id = (select auth.uid()));

alter table public.gridacre_investors enable row level security;
alter table public.gridacre_investment_portfolios enable row level security;
alter table public.gridacre_share_prices enable row level security;
alter table public.gridacre_investor_activity enable row level security;
revoke all on public.gridacre_investors, public.gridacre_investment_portfolios,
  public.gridacre_share_prices, public.gridacre_investor_activity from public, anon, authenticated;
grant select on public.gridacre_investors, public.gridacre_investment_portfolios,
  public.gridacre_share_prices, public.gridacre_investor_activity to authenticated;
grant select, insert, update, delete on public.gridacre_investors, public.gridacre_investment_portfolios,
  public.gridacre_share_prices, public.gridacre_investor_activity to service_role;

drop policy if exists gridacre_read_own_investor on public.gridacre_investors;
create policy gridacre_read_own_investor on public.gridacre_investors for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists gridacre_read_own_activity on public.gridacre_investor_activity;
create policy gridacre_read_own_activity on public.gridacre_investor_activity for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists gridacre_read_held_portfolios on public.gridacre_investment_portfolios;
create policy gridacre_read_held_portfolios on public.gridacre_investment_portfolios for select to authenticated
  using (exists (select 1 from public.gridacre_investor_activity a
    where a.portfolio_id = id and a.user_id = (select auth.uid())));
drop policy if exists gridacre_read_held_prices on public.gridacre_share_prices;
create policy gridacre_read_held_prices on public.gridacre_share_prices for select to authenticated
  using (exists (select 1 from public.gridacre_investor_activity a
    where a.portfolio_id = gridacre_share_prices.portfolio_id and a.user_id = (select auth.uid())));

-- Derive the account from the authenticated request. Reads stay subject to RLS.
create or replace function public.gridacre_investor_snapshot()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with account as (
    select user_id from public.gridacre_investors where user_id = (select auth.uid())
  ), activity as (
    select a.portfolio_id, a.executed_on, a.kind, a.usd_cents, a.shares_micros, a.source_id
      from public.gridacre_investor_activity a join account using (user_id)
      where a.executed_on <= (now() at time zone 'UTC')::date
  ), portfolios as (
    select p.id, p.name, price.priced_on, price.usd_micros, principal.usd_cents as adjusted_principal_cents
      from (select distinct portfolio_id from activity) a
      join public.gridacre_investment_portfolios p on p.id = a.portfolio_id
      left join lateral (
        select priced_on, usd_micros from public.gridacre_share_prices s
        where s.portfolio_id = p.id and s.priced_on <= (now() at time zone 'UTC')::date
        order by priced_on desc limit 1
      ) price on true
      left join lateral (
        select q.usd_cents from public.gridacre_position_principal q join account using (user_id)
        where q.portfolio_id = p.id and q.recorded_on <= (now() at time zone 'UTC')::date
        order by q.recorded_on desc limit 1
      ) principal on true
  ), share_prices as (
    select s.portfolio_id, s.priced_on, s.usd_micros
      from portfolios p join public.gridacre_share_prices s on s.portfolio_id = p.id
      where s.priced_on between (now() at time zone 'UTC')::date - 365 and (now() at time zone 'UTC')::date
    union all
    select p.id, baseline.priced_on, baseline.usd_micros from portfolios p
      cross join lateral (
        select s.priced_on, s.usd_micros from public.gridacre_share_prices s
        where s.portfolio_id = p.id and s.priced_on < (now() at time zone 'UTC')::date - 365
        order by s.priced_on desc limit 1
      ) baseline
  ), balances as (
    select distinct on (b.account_type) b.account_type, b.usd_cents
      from public.gridacre_cash_balances b join account using (user_id)
      where b.recorded_on <= (now() at time zone 'UTC')::date
      order by b.account_type, b.recorded_on desc
  )
  select case when exists(select 1 from account) then jsonb_build_object(
    'as_of', (now() at time zone 'UTC')::date,
    'share_prices', coalesce((select jsonb_agg(to_jsonb(s)) from share_prices s), '[]'::jsonb),
    'cash_balances', coalesce((select jsonb_object_agg(account_type, usd_cents) from balances), '{}'::jsonb),
    'activity', coalesce((select jsonb_agg(to_jsonb(a) - 'source_id' order by a.executed_on, a.source_id) from activity a), '[]'::jsonb),
    'portfolios', coalesce((select jsonb_agg(to_jsonb(p) order by p.name, p.id) from portfolios p), '[]'::jsonb)
  ) end;
$$;

revoke all on function public.gridacre_investor_snapshot() from public, anon;
grant execute on function public.gridacre_investor_snapshot() to authenticated;

commit;
