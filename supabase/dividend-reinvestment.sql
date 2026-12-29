-- Run after ira-wallet.sql. Existing activity rows and historical balances stay intact.
begin;

create table if not exists public.gridacre_dividend_preferences (
  user_id uuid not null references public.gridacre_investors(user_id),
  portfolio_id text not null references public.gridacre_wallet_offerings(portfolio_id),
  funding_account text not null check (funding_account in ('cash', 'ira')),
  enabled boolean not null,
  accepted_terms text not null,
  max_price_micros bigint not null check (max_price_micros > 0),
  consented_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, portfolio_id, funding_account)
);
create table if not exists public.gridacre_paid_dividends (
  user_id uuid not null references public.gridacre_investors(user_id),
  portfolio_id text not null references public.gridacre_investment_portfolios(id),
  payment_ref text not null check (payment_ref ~ '^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,99}$'),
  funding_account text not null check (funding_account in ('cash', 'ira')),
  usd_cents bigint not null check (usd_cents between 1 and 1000000000000),
  credit_id uuid not null default gen_random_uuid() unique,
  credited_at timestamptz not null default clock_timestamp(),
  recorded_by text not null,
  order_id uuid,
  primary key (user_id, portfolio_id, payment_ref),
  foreign key (user_id, order_id) references public.gridacre_wallet_orders(user_id, id)
);
alter table public.gridacre_dividend_preferences enable row level security;
alter table public.gridacre_paid_dividends enable row level security;
revoke all on public.gridacre_dividend_preferences, public.gridacre_paid_dividends
  from public, anon, authenticated, service_role;

-- Credit verified payouts independently of imported cash balances and crypto deposits.
create or replace function public.gridacre_wallet_for(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with base as (select public.gridacre_base_wallet(p_user) as current),
  manual as (select public.gridacre_manual_ledger(p_user) as ledger),
  orders as (
    select coalesce(sum(total_cents) filter (where funding_account = 'cash'), 0) as cash_spent,
           coalesce(sum(total_cents) filter (where funding_account = 'ira'), 0) as ira_spent
    from public.gridacre_wallet_orders where user_id = p_user
  ), dividends as (
    select coalesce(sum(usd_cents) filter (where funding_account = 'cash'), 0) as cash_paid,
           coalesce(sum(usd_cents) filter (where funding_account = 'ira'), 0) as ira_paid
    from public.gridacre_paid_dividends where user_id = p_user
  ), transfers as (
    select coalesce(sum(usd_cents), 0) as moved,
      coalesce(jsonb_agg(jsonb_build_object(
        'kind', 'ira_transfer', 'executed_on', (created_at at time zone 'UTC')::date,
        'usd_cents', usd_cents::text) order by created_at, id), '[]'::jsonb) as activity
    from public.gridacre_ira_transfers where user_id = p_user
  ), balance as (
    select current, ledger, activity,
      coalesce((current->>'cash')::numeric, 0) + (ledger->>'credits')::numeric
        - (ledger->>'debits')::numeric + cash_paid - cash_spent - moved as cash_cents,
      coalesce((
        select usd_cents from public.gridacre_cash_balances
        where user_id = p_user and account_type = 'ira_cash' and recorded_on <= (now() at time zone 'UTC')::date
        order by recorded_on desc limit 1
      ), 0) + moved + ira_paid - ira_spent as ira_cents
    from base, manual, orders, dividends, transfers
  )
  select jsonb_build_object(
    'cash', case when (current->>'reconciled')::boolean and cash_cents >= 0 then cash_cents::text end,
    'ira', case when ira_cents >= 0 then ira_cents::text end,
    'reconciled', (current->>'reconciled')::boolean and cash_cents >= 0,
    'reserved', ledger->>'reserved',
    'deposits', (current->'deposits') || (ledger->'activity') || activity
  ) from balance;
$$;

create or replace function public.gridacre_dividend_positions(p_user uuid)
returns table(portfolio_id text, funding_account text, units numeric)
language sql stable security definer set search_path = '' as $$
  select a.portfolio_id, coalesce(a.funding_account, 'cash'),
    sum(case when a.kind = 'sale' then -a.shares_micros else a.shares_micros end)
  from public.gridacre_investor_activity a
  where a.user_id = p_user and a.kind <> 'dividend'
    and a.executed_on <= (now() at time zone 'UTC')::date
  group by a.portfolio_id, coalesce(a.funding_account, 'cash');
$$;

create or replace function public.gridacre_dividend_payment_accounts(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.portfolio_id, 'account', d.funding_account, 'name', p.name)
    order by d.funding_account, p.name, d.portfolio_id), '[]'::jsonb)
  from public.gridacre_dividend_positions(p_user) d
  join public.gridacre_investment_portfolios p on p.id = d.portfolio_id;
$$;

create or replace function public.gridacre_dividend_reinvestment_for_investor()
returns jsonb language sql stable security definer set search_path = '' as $$
  with settings as (
    select d.portfolio_id, d.funding_account, p.name, o.revision, o.terms_url, o.price_micros, o.minimum_cents,
      coalesce(s.enabled, false) as enabled,
      d.units > 0 and coalesce(o.enabled, false) and
        (d.funding_account = 'cash' or d.portfolio_id in ('solar-usa','solarize-africa','community-solar-brazil','latam-energy'))
        and (not o.private_access or exists (select 1 from public.gridacre_wallet_offering_access a
          where a.portfolio_id=d.portfolio_id and a.user_id=auth.uid())) as can_enable,
      o.terms_url is distinct from s.accepted_terms or o.price_micros > s.max_price_micros as needs_review
    from public.gridacre_dividend_positions(auth.uid()) d
    join public.gridacre_investment_portfolios p on p.id=d.portfolio_id
    left join public.gridacre_wallet_offerings o on o.portfolio_id=d.portfolio_id
    left join public.gridacre_dividend_preferences s on s.user_id=auth.uid()
      and s.portfolio_id=d.portfolio_id and s.funding_account=d.funding_account
    where d.units > 0 or s.enabled
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',portfolio_id, 'account',funding_account, 'name',name, 'enabled',enabled,
    'canEnable',can_enable, 'needsReview',enabled and can_enable and needs_review,
    'terms',terms_url, 'revision',revision, 'price',price_micros::text, 'minimum',minimum_cents::text
  ) order by funding_account,name,portfolio_id), '[]'::jsonb) from settings;
$$;

create or replace function public.gridacre_set_dividend_reinvestment(
  p_user uuid, p_portfolio text, p_funding_account text, p_enabled boolean, p_revision uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare
  offer public.gridacre_wallet_offerings%rowtype;
begin
  if p_user is null or p_portfolio is null or p_funding_account is null or
    p_funding_account not in ('cash', 'ira') or p_enabled is null then
    raise exception 'Choose a valid portfolio and account.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,461));
  if not p_enabled then
    update public.gridacre_dividend_preferences set enabled=false, updated_at=clock_timestamp()
    where user_id=p_user and portfolio_id=p_portfolio and funding_account=p_funding_account;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_portfolio,462));
  select * into offer from public.gridacre_wallet_offerings where portfolio_id=p_portfolio;
  if not found or not offer.enabled or offer.revision is distinct from p_revision then
    raise exception 'Review the current offering before turning on reinvestment.' using errcode='22023';
  end if;
  if (p_funding_account = 'ira' and p_portfolio not in ('solar-usa','solarize-africa','community-solar-brazil','latam-energy'))
    or not exists (select 1 from public.gridacre_dividend_positions(p_user) d where d.portfolio_id=p_portfolio
      and d.funding_account=p_funding_account and d.units > 0)
    or (offer.private_access and not exists (select 1 from public.gridacre_wallet_offering_access a
      where a.portfolio_id=p_portfolio and a.user_id=p_user)) then
    raise exception 'This holding is not eligible to turn on reinvestment.' using errcode='22023';
  end if;
  insert into public.gridacre_dividend_preferences(user_id,portfolio_id,funding_account,enabled,accepted_terms,max_price_micros)
  values(p_user,p_portfolio,p_funding_account,true,offer.terms_url,offer.price_micros)
  on conflict(user_id,portfolio_id,funding_account) do update set enabled=true,
    accepted_terms=excluded.accepted_terms,max_price_micros=excluded.max_price_micros,
    consented_at=clock_timestamp(),updated_at=clock_timestamp();
end;
$$;

create or replace function public.gridacre_record_paid_dividend(
  p_user uuid, p_portfolio text, p_funding_account text, p_reference text,
  p_cents bigint, p_operator text, p_allow_reinvestment boolean
) returns text language plpgsql security definer set search_path = '' as $$
declare
  payment public.gridacre_paid_dividends%rowtype;
  preference public.gridacre_dividend_preferences%rowtype;
  offer public.gridacre_wallet_offerings%rowtype;
  order_key uuid;
  units numeric;
  current_reference text := trim(p_reference);
begin
  if p_user is null or p_portfolio is null or p_funding_account is null or p_funding_account not in ('cash','ira')
    or p_cents is null or p_cents not between 1 and 1000000000000 or p_operator is null
    or length(trim(p_operator)) not between 1 and 254 or current_reference is null
    or current_reference !~ '^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,99}$' then
    raise exception 'Provide a valid paid dividend amount, account, and payment reference.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,461));
  select * into payment from public.gridacre_paid_dividends where user_id=p_user and portfolio_id=p_portfolio
    and payment_ref=current_reference;
  if found then
    if payment.usd_cents <> p_cents or payment.funding_account <> p_funding_account then
      raise exception 'This payment reference already has a different credit.' using errcode='22023';
    end if;
    return case when payment.order_id is null then 'already_cash' else 'already_reinvested' end;
  end if;
  if not exists (select 1 from public.gridacre_dividend_positions(p_user) d
    where d.portfolio_id=p_portfolio and d.funding_account=p_funding_account) then
    raise exception 'No holding history exists for this portfolio and account.' using errcode='22023';
  end if;
  insert into public.gridacre_paid_dividends (user_id,portfolio_id,payment_ref,funding_account,usd_cents,recorded_by)
    values(p_user,p_portfolio,current_reference,p_funding_account,p_cents,trim(p_operator)) returning * into payment;

  select * into preference from public.gridacre_dividend_preferences where user_id=p_user and portfolio_id=p_portfolio
    and funding_account=p_funding_account and enabled;
  if found and p_allow_reinvestment and exists (select 1 from public.gridacre_dividend_positions(p_user) d
    where d.portfolio_id=p_portfolio and d.funding_account=p_funding_account and d.units > 0) then
    perform pg_advisory_xact_lock(hashtextextended(p_portfolio,462));
    select * into offer from public.gridacre_wallet_offerings where portfolio_id=p_portfolio;
    if found and offer.enabled and offer.terms_url=preference.accepted_terms and offer.price_micros<=preference.max_price_micros
      and p_cents>=offer.minimum_cents then
      units := floor(p_cents::numeric * 10000000000 / offer.price_micros);
      if units between 1 and least(offer.inventory_micros,1000000000000) then
        begin
          order_key := public.gridacre_buy_portfolios(p_user, payment.credit_id, jsonb_build_object(p_portfolio,
            jsonb_build_object('cents',p_cents::text,'revision',offer.revision)),p_funding_account);
          update public.gridacre_investor_activity set kind='reinvestment'
            where user_id=p_user and source_id='wallet-order:' || order_key::text || ':' || p_portfolio;
          if not found then raise exception 'The reinvestment order did not record activity.'; end if;
          update public.gridacre_paid_dividends set order_id=order_key where user_id=p_user and portfolio_id=p_portfolio
            and payment_ref=current_reference;
          return 'reinvested';
        exception when invalid_parameter_value then
          -- An ineligible or unexecutable order rolls back independently of the settled credit.
          null;
        end;
      end if;
    end if;
  end if;
  insert into public.gridacre_investor_activity(user_id,source_id,portfolio_id,executed_on,kind,usd_cents,shares_micros,funding_account)
    values(p_user,'paid-dividend:' || payment.credit_id,p_portfolio,(payment.credited_at at time zone 'UTC')::date,'dividend',p_cents,0,p_funding_account);
  return 'cash';
end;
$$;

revoke all on function public.gridacre_dividend_positions(uuid), public.gridacre_dividend_payment_accounts(uuid),
  public.gridacre_dividend_reinvestment_for_investor(), public.gridacre_set_dividend_reinvestment(uuid,text,text,boolean,uuid),
  public.gridacre_record_paid_dividend(uuid,text,text,text,bigint,text,boolean) from public, anon, authenticated, service_role;
grant execute on function public.gridacre_dividend_reinvestment_for_investor() to authenticated;
grant execute on function public.gridacre_dividend_payment_accounts(uuid), public.gridacre_set_dividend_reinvestment(uuid,text,text,boolean,uuid),
  public.gridacre_record_paid_dividend(uuid,text,text,text,bigint,text,boolean) to service_role;

notify pgrst, 'reload schema';
commit;
