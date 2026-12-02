begin;

create table if not exists public.gridacre_wallet_offerings (
  portfolio_id text primary key references public.gridacre_investment_portfolios(id),
  enabled boolean not null default false,
  private_access boolean not null default false,
  minimum_cents bigint not null check (minimum_cents between 1 and 1000000000000),
  price_micros bigint not null check (price_micros between 1 and 1000000000000),
  inventory_micros bigint not null check (inventory_micros between 0 and 1000000000000000),
  terms_url text not null check (terms_url like 'https://%' and length(terms_url) between 9 and 2048),
  revision uuid not null default gen_random_uuid()
);

create table if not exists public.gridacre_wallet_offering_access (
  portfolio_id text not null references public.gridacre_wallet_offerings(portfolio_id),
  user_id uuid not null references public.gridacre_investors(user_id),
  primary key (portfolio_id, user_id)
);

create table if not exists public.gridacre_wallet_orders (
  user_id uuid not null references public.gridacre_investors(user_id),
  id uuid not null,
  allocations jsonb not null,
  total_cents bigint not null check (total_cents between 1 and 1000000000000),
  purchased_at timestamptz not null default clock_timestamp(),
  primary key (user_id,id)
);

alter table public.gridacre_wallet_offerings enable row level security;
alter table public.gridacre_wallet_offering_access enable row level security;
alter table public.gridacre_wallet_orders enable row level security;
alter table public.gridacre_wallet_orders add column if not exists executions jsonb not null default '[]'::jsonb;
revoke all on public.gridacre_wallet_offerings, public.gridacre_wallet_offering_access,
  public.gridacre_wallet_orders from public, anon, authenticated, service_role;
grant select on public.gridacre_wallet_offerings, public.gridacre_wallet_offering_access,
  public.gridacre_wallet_orders to service_role;

-- This is the same wallet reader used by withdrawal reservations and the dashboard.
create or replace function public.gridacre_wallet_for(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with base as (select public.gridacre_base_wallet(p_user) as current),
  manual as (select public.gridacre_manual_ledger(p_user) as ledger),
  orders as (select coalesce(sum(total_cents),0) as spent
    from public.gridacre_wallet_orders where user_id = p_user),
  balance as (select current, ledger, coalesce((current->>'cash')::numeric,0)
    + (ledger->>'credits')::numeric - (ledger->>'debits')::numeric - orders.spent as cents from base,manual,orders)
  select jsonb_build_object(
    'cash', case when (current->>'reconciled')::boolean and cents >= 0 then cents::text end,
    'reconciled', (current->>'reconciled')::boolean and cents >= 0,
    'reserved', ledger->>'reserved',
    'deposits', (current->'deposits') || (ledger->'activity')
  ) from balance;
$$;

create or replace function public.gridacre_wallet_order_catalog()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'wallet', public.gridacre_wallet_for(auth.uid()) - 'deposits',
    'offerings', coalesce((select jsonb_agg(jsonb_build_object(
      'id', o.portfolio_id, 'title', p.name, 'minimum', o.minimum_cents::text, 'price', o.price_micros::text,
      'terms', o.terms_url, 'revision', o.revision, 'private_access', o.private_access,
      'annual_bps', (select r.annual_bps from public.gridacre_earning_rates r where r.portfolio_id = o.portfolio_id
        and r.effective_on <= (now() at time zone 'UTC')::date order by r.effective_on desc limit 1),
      'can_buy', o.inventory_micros * o.price_micros::numeric >= o.minimum_cents * 10000000000::numeric
        and (not o.private_access or exists (select 1 from public.gridacre_wallet_offering_access a
        where a.portfolio_id = o.portfolio_id and a.user_id = auth.uid()))
    ) order by p.name) from public.gridacre_wallet_offerings o join public.gridacre_investment_portfolios p on p.id=o.portfolio_id
      where o.enabled), '[]'::jsonb)
  ) where exists (select 1 from public.gridacre_investors where user_id=auth.uid());
$$;

create or replace function public.gridacre_save_wallet_offering(
  p_portfolio text, p_name text, p_private boolean, p_enabled boolean,
  p_minimum bigint, p_price bigint, p_inventory bigint, p_terms text, p_revision uuid, p_previous_stock bigint
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_revision uuid;
  current_stock bigint;
begin
  -- Both stock edits and purchases take this lock before reading inventory.
  perform pg_advisory_xact_lock(hashtextextended(p_portfolio, 462));
  select revision, inventory_micros into current_revision,current_stock from public.gridacre_wallet_offerings where portfolio_id=p_portfolio;
  if current_revision is distinct from p_revision or current_stock is distinct from p_previous_stock then
    raise exception 'The offering changed. Reload the page before saving inventory.' using errcode='22023';
  end if;
  insert into public.gridacre_investment_portfolios(id,name) values(p_portfolio,p_name)
    on conflict(id) do nothing;
  insert into public.gridacre_wallet_offerings(portfolio_id, enabled, private_access,minimum_cents,price_micros,inventory_micros,terms_url)
    values(p_portfolio,p_enabled,p_private,p_minimum,p_price,p_inventory,p_terms)
    on conflict(portfolio_id) do update set enabled=excluded.enabled, private_access=excluded.private_access,
      minimum_cents=excluded.minimum_cents,price_micros=excluded.price_micros,inventory_micros=excluded.inventory_micros,
      terms_url=excluded.terms_url,revision=gen_random_uuid();
  if p_enabled and not exists(select 1 from public.gridacre_share_prices where portfolio_id=p_portfolio) then
    insert into public.gridacre_share_prices(portfolio_id,priced_on,usd_micros)
      values(p_portfolio,(now() at time zone 'UTC')::date,p_price) on conflict do nothing;
  end if;
end;
$$;

create or replace function public.gridacre_set_wallet_offering_access(p_portfolio text,p_user uuid,p_allowed boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_portfolio,462));
  if p_allowed then
    insert into public.gridacre_wallet_offering_access values(p_portfolio,p_user) on conflict do nothing;
  else
    delete from public.gridacre_wallet_offering_access where portfolio_id=p_portfolio and user_id=p_user;
  end if;
end;
$$;

create or replace function public.gridacre_buy_portfolios(p_user uuid, p_order uuid, p_allocations jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  today date := (clock_timestamp() at time zone 'UTC')::date;
  prior jsonb;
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
  if p_order is null or jsonb_typeof(p_allocations) is distinct from 'object' then
    raise exception 'Choose at least one portfolio.' using errcode='22023';
  end if;
  if (select count(*) from jsonb_each(p_allocations)) not between 1 and 20 then
    raise exception 'Choose between 1 and 20 portfolios per purchase.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,461));
  select allocations into prior from public.gridacre_wallet_orders where user_id=p_user and id=p_order;
  if found then
    if prior=p_allocations then return p_order; end if;
    raise exception 'This order has already been placed.' using errcode='22023';
  end if;
  for entry in select key,value from jsonb_each(p_allocations) order by key loop
    if entry.key !~ '^[a-z0-9][a-z0-9-]{0,79}$' or
      coalesce(entry.value->>'cents','') !~ '^[1-9][0-9]{0,12}$' or
      coalesce(entry.value->>'revision','') !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then
      raise exception 'Enter a valid investment amount.' using errcode='22023';
    end if;
    total := total + (entry.value->>'cents')::numeric;
    perform pg_advisory_xact_lock(hashtextextended(entry.key,462));
  end loop;
  balance := public.gridacre_wallet_for(p_user);
  if total > 1000000000000 or balance->>'cash' is null or total > (balance->>'cash')::numeric then
    raise exception 'The order total exceeds your available Gridacre Wallet balance.' using errcode='22023';
  end if;
  insert into public.gridacre_wallet_orders(user_id,id,allocations,total_cents) values (p_user,p_order,p_allocations,total);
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
    insert into public.gridacre_investor_activity(user_id,source_id,portfolio_id,executed_on,kind,usd_cents,shares_micros)
      values(p_user,'wallet-order:'||p_order::text||':'||entry.key,entry.key,today,'investment',cents,units);
    execution := execution || jsonb_build_array(jsonb_build_object(
      'title', (select p.name from public.gridacre_investment_portfolios p where p.id=entry.key),
      'portfolio_id', entry.key, 'cents', cents::text, 'units', units::text,
      'price_micros', offer.price_micros::text, 'terms', offer.terms_url));
  end loop;
  update public.gridacre_wallet_orders set executions=execution where user_id=p_user and id=p_order;
  return p_order;
end;
$$;

create or replace function public.gridacre_wallet_order_receipt(p_order uuid)
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object('total',o.total_cents::text,'purchased_at',o.purchased_at,'lines',o.executions)
  from public.gridacre_wallet_orders o where o.user_id=auth.uid() and o.id=p_order;
$$;

revoke all on function public.gridacre_wallet_order_catalog(), public.gridacre_wallet_order_receipt(uuid),
  public.gridacre_save_wallet_offering(text,text,boolean,boolean,bigint,bigint,bigint,text,uuid,bigint),
  public.gridacre_set_wallet_offering_access(text,uuid,boolean), public.gridacre_buy_portfolios(uuid,uuid,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.gridacre_wallet_order_catalog(), public.gridacre_wallet_order_receipt(uuid) to authenticated;
grant execute on function public.gridacre_save_wallet_offering(text,text,boolean,boolean,bigint,bigint,bigint,text,uuid,bigint),
  public.gridacre_set_wallet_offering_access(text,uuid,boolean), public.gridacre_buy_portfolios(uuid,uuid,jsonb) to service_role;

commit;
