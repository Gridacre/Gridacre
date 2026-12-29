begin;

create table if not exists public.gridacre_ira_transfers (
  user_id uuid not null references public.gridacre_investors(user_id),
  id uuid not null,
  usd_cents bigint not null check (usd_cents between 1 and 1000000000000),
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);
alter table public.gridacre_ira_transfers enable row level security;
revoke all on public.gridacre_ira_transfers from public, anon, authenticated, service_role;

alter table public.gridacre_wallet_orders
  add column if not exists funding_account text not null default 'cash' check (funding_account in ('cash', 'ira'));
alter table public.gridacre_investor_activity
  add column if not exists funding_account text check (funding_account in ('cash', 'ira'));

-- Transfers have one ledger entry. Cash and IRA use opposite sides of that entry.
-- All debits share the investor lock used by wallet purchases and withdrawal reservations.
create or replace function public.gridacre_wallet_for(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with base as (select public.gridacre_base_wallet(p_user) as current),
  manual as (select public.gridacre_manual_ledger(p_user) as ledger),
  orders as (
    select coalesce(sum(total_cents) filter (where funding_account = 'cash'), 0) as cash_spent,
           coalesce(sum(total_cents) filter (where funding_account = 'ira'), 0) as ira_spent
    from public.gridacre_wallet_orders where user_id = p_user
  ), transfers as (
    select coalesce(sum(usd_cents), 0) as moved,
      coalesce(jsonb_agg(jsonb_build_object(
        'kind', 'ira_transfer', 'executed_on', (created_at at time zone 'UTC')::date,
        'usd_cents', usd_cents::text) order by created_at, id), '[]'::jsonb) as activity
    from public.gridacre_ira_transfers where user_id = p_user
  ), balance as (
    select current, ledger, activity,
      coalesce((current->>'cash')::numeric, 0) + (ledger->>'credits')::numeric
        - (ledger->>'debits')::numeric - cash_spent - moved as cash_cents,
      coalesce((
        select usd_cents from public.gridacre_cash_balances
        where user_id = p_user and account_type = 'ira_cash' and recorded_on <= (now() at time zone 'UTC')::date
        order by recorded_on desc limit 1
      ), 0) + moved - ira_spent as ira_cents
    from base, manual, orders, transfers
  )
  select jsonb_build_object(
    'cash', case when (current->>'reconciled')::boolean and cash_cents >= 0 then cash_cents::text end,
    'ira', case when ira_cents >= 0 then ira_cents::text end,
    'reconciled', (current->>'reconciled')::boolean and cash_cents >= 0,
    'reserved', ledger->>'reserved',
    'deposits', (current->'deposits') || (ledger->'activity') || activity
  ) from balance;
$$;

create or replace function public.gridacre_move_cash_to_ira(p_user uuid, p_key uuid, p_cents bigint)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  prior bigint;
  wallet jsonb;
begin
  if p_user is null or not exists(select 1 from public.gridacre_investors where user_id=p_user) then
    raise exception 'An investor profile is required.' using errcode='42501';
  end if;
  if p_key is null or p_cents is null or p_cents not between 1 and 1000000000000 then
    raise exception 'Enter a valid transfer amount.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,461));
  select usd_cents into prior from public.gridacre_ira_transfers where user_id=p_user and id=p_key;
  if found then
    if prior=p_cents then return p_key; end if;
    raise exception 'This transfer has already been submitted.' using errcode='22023';
  end if;
  wallet := public.gridacre_wallet_for(p_user);
  if wallet->>'cash' is null or wallet->>'ira' is null then
    raise exception 'Your balances are being reconciled.' using errcode='22023';
  end if;
  if p_cents > (wallet->>'cash')::numeric then
    raise exception 'The amount exceeds your available Gridacre Wallet balance.' using errcode='22023';
  end if;
  insert into public.gridacre_ira_transfers(user_id,id,usd_cents) values (p_user,p_key,p_cents);
  return p_key;
end;
$$;

create or replace function public.gridacre_ira_transfer_receipt(p_key uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('amount', usd_cents::text)
  from public.gridacre_ira_transfers where user_id = auth.uid() and id = p_key;
$$;

create or replace function public.gridacre_buy_portfolios(p_user uuid, p_order uuid, p_allocations jsonb, p_funding_account text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  today date := (clock_timestamp() at time zone 'UTC')::date;
  prior public.gridacre_wallet_orders%rowtype;
  balance_key text;
  entry record;
  offer public.gridacre_wallet_offerings%rowtype;
  total numeric := 0;
  cents bigint;
  units numeric;
  balance jsonb;
  execution jsonb := '[]'::jsonb;
begin
  if p_user is null or not exists(select 1 from public.gridacre_investors where user_id=p_user) then
    raise exception 'An investor profile is required.' using errcode='42501';
  end if;
  if p_funding_account is null or p_funding_account not in ('cash','ira') then
    raise exception 'Choose a funding account.' using errcode='22023';
  end if;
  balance_key := p_funding_account;
  if p_order is null or jsonb_typeof(p_allocations) is distinct from 'object' then
    raise exception 'Choose at least one portfolio.' using errcode='22023';
  end if;
  if (select count(*) from jsonb_each(p_allocations)) not between 1 and 20 then
    raise exception 'Choose between 1 and 20 portfolios per purchase.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,461));
  select * into prior from public.gridacre_wallet_orders where user_id=p_user and id=p_order;
  if found then
    if prior.allocations=p_allocations and prior.funding_account=p_funding_account then return p_order; end if;
    raise exception 'This order has already been placed.' using errcode='22023';
  end if;
  for entry in select key,value from jsonb_each(p_allocations) order by key loop
    if entry.key !~ '^[a-z0-9][a-z0-9-]{0,79}$' or
      coalesce(entry.value->>'cents','') !~ '^[1-9][0-9]{0,12}$' or
      coalesce(entry.value->>'revision','') !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then
      raise exception 'Enter a valid investment amount.' using errcode='22023';
    end if;
    if p_funding_account='ira' and entry.key not in ('solar-usa','solarize-africa','community-solar-brazil','latam-energy') then
      raise exception 'Choose a solar portfolio for this IRA purchase.' using errcode='22023';
    end if;
    total := total + (entry.value->>'cents')::numeric;
    perform pg_advisory_xact_lock(hashtextextended(entry.key,462));
  end loop;
  balance := public.gridacre_wallet_for(p_user);
  if total > 1000000000000 or balance->>balance_key is null or total > (balance->>balance_key)::numeric then
    raise exception 'The order total exceeds your available % balance.',
      case when p_funding_account='ira' then 'Traditional IRA' else 'Gridacre Wallet' end using errcode='22023';
  end if;
  insert into public.gridacre_wallet_orders(user_id,id,allocations,total_cents,funding_account)
    values (p_user,p_order,p_allocations,total,p_funding_account);
  for entry in select key,value from jsonb_each(p_allocations) order by key loop
    cents := (entry.value->>'cents')::bigint;
    select * into offer from public.gridacre_wallet_offerings where portfolio_id=entry.key;
    if not found or not offer.enabled or offer.revision<>(entry.value->>'revision')::uuid then
      raise exception 'An offering changed. Review its current terms and amount before buying.' using errcode='22023';
    end if;
    if offer.private_access and not exists(select 1 from public.gridacre_wallet_offering_access
      where portfolio_id=entry.key and user_id=p_user) then
      raise exception 'The account has not been approved for this private offering.' using errcode='22023';
    end if;
    if cents < offer.minimum_cents then
      raise exception 'One of the allocations is below the offering minimum.' using errcode='22023';
    end if;
    units := floor(cents::numeric * 10000000000 / offer.price_micros);
    if units not between 1 and 1000000000000 or units > offer.inventory_micros then
      raise exception 'There are insufficient shares available for one of the allocations.' using errcode='22023';
    end if;
    update public.gridacre_wallet_offerings set inventory_micros=inventory_micros-units where portfolio_id=entry.key;
    insert into public.gridacre_investor_activity(user_id,source_id,portfolio_id,executed_on,kind,usd_cents,shares_micros,funding_account)
      values(p_user,'wallet-order:'||p_order::text||':'||entry.key,entry.key,today,'investment',cents,units,p_funding_account);
    execution := execution || jsonb_build_array(jsonb_build_object(
      'title', (select p.name from public.gridacre_investment_portfolios p where p.id=entry.key),
      'portfolio_id', entry.key, 'cents', cents::text, 'units', units::text,
      'price_micros', offer.price_micros::text, 'terms', offer.terms_url));
  end loop;
  update public.gridacre_wallet_orders set executions=execution where user_id=p_user and id=p_order;
  return p_order;
end;
$$;

-- Keep wallet orders and monthly plans on their existing cash-only entry point.
create or replace function public.gridacre_buy_portfolios(p_user uuid, p_order uuid, p_allocations jsonb)
returns uuid language sql security definer set search_path = '' as $$
  select public.gridacre_buy_portfolios(p_user,p_order,p_allocations,'cash');
$$;

create or replace function public.gridacre_wallet_order_receipt(p_order uuid)
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object('total',o.total_cents::text,'purchased_at',o.purchased_at,'lines',o.executions,'funding_account',o.funding_account)
  from public.gridacre_wallet_orders o where o.user_id=auth.uid() and o.id=p_order;
$$;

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
    select a.portfolio_id, a.executed_on, a.kind, a.usd_cents, a.shares_micros, a.source_id, a.funding_account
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

-- Keep the existing regular-wallet payout ledger separate from IRA positions.
create or replace function public.gridacre_earnings_by_portfolio(p_user uuid, p_day date)
returns table (portfolio_id text, name text, annual_bps integer, held_cents numeric,
  earned_cents numeric, matured_cents numeric)
language sql stable security definer set search_path = '' as $$
  with buys as (
    select a.*, sum(shares_micros) over (
      partition by a.portfolio_id order by executed_on, source_id) as span_end
    from public.gridacre_investor_activity a
    where user_id = p_user and funding_account is distinct from 'ira' and executed_on <= p_day and kind in ('investment','reinvestment')
  ), sales as (
    select a.*, sum(shares_micros) over (
      partition by a.portfolio_id order by executed_on, source_id) as span_end
    from public.gridacre_investor_activity a
    where user_id = p_user and funding_account is distinct from 'ira' and executed_on <= p_day and kind = 'sale'
  ), sold as (
    select b.source_id, s.executed_on, least(b.span_end,s.span_end)
      - greatest(b.span_end-b.shares_micros,s.span_end-s.shares_micros) as shares
    from buys b join sales s using (portfolio_id)
    where b.executed_on <= s.executed_on and b.span_end > s.span_end-s.shares_micros
      and s.span_end > b.span_end-b.shares_micros
  ), fragments as (
    select b.portfolio_id, b.executed_on as bought_on, p_day as stopped_on, true as held,
      b.usd_cents * (b.shares_micros - coalesce((
        select sum(s.shares) from sold s where s.source_id = b.source_id),0)) / b.shares_micros as principal
    from buys b
    union all
    select b.portfolio_id, b.executed_on, s.executed_on, false,
      b.usd_cents * s.shares / b.shares_micros
    from buys b join sold s using (source_id)
  ), rates as (
    select r.*, lead(effective_on) over (partition by r.portfolio_id order by effective_on) as next_rate
    from public.gridacre_earning_rates r
  ), earned as (
    select f.portfolio_id,
      sum(f.principal * r.annual_bps * greatest(0,
        least(f.stopped_on, f.bought_on + greatest(((p_day-f.bought_on)/7)*7, ((p_day-f.bought_on)/365)*365), coalesce(r.next_rate,p_day))
        - greatest(f.bought_on,r.effective_on))) / 3650000 as weekly,
      sum(f.principal * r.annual_bps * greatest(0,
        least(f.stopped_on, f.bought_on + ((p_day-f.bought_on)/30)*30, coalesce(r.next_rate,p_day))
        - greatest(f.bought_on,r.effective_on))) / 3650000 as mature
    from fragments f join rates r using (portfolio_id)
    where f.principal > 0 and r.effective_on < f.stopped_on
    group by f.portfolio_id
  ), holdings as (
    select f.portfolio_id, sum(case when held then principal else 0 end) as held
    from fragments f group by f.portfolio_id
  )
  select p.id, p.name, (
    select r.annual_bps from rates r where r.portfolio_id = p.id and r.effective_on <= p_day
    order by r.effective_on desc limit 1),
    floor(h.held), floor(greatest(e.weekly,e.mature,0)), floor(greatest(e.mature,0))
  from holdings h join public.gridacre_investment_portfolios p on p.id = h.portfolio_id
  left join earned e on e.portfolio_id = p.id;
$$;

revoke all on function public.gridacre_move_cash_to_ira(uuid,uuid,bigint),
  public.gridacre_ira_transfer_receipt(uuid), public.gridacre_buy_portfolios(uuid,uuid,jsonb,text)
  from public, anon, authenticated, service_role;
grant execute on function public.gridacre_move_cash_to_ira(uuid,uuid,bigint),
  public.gridacre_buy_portfolios(uuid,uuid,jsonb,text) to service_role;
grant execute on function public.gridacre_ira_transfer_receipt(uuid) to authenticated;

commit;
