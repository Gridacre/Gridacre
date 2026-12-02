begin;

create table if not exists public.gridacre_monthly_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.gridacre_investors(user_id),
  portfolio_id text not null references public.gridacre_wallet_offerings(portfolio_id),
  usd_cents bigint not null check (usd_cents between 1 and 1000000000000),
  day_of_month integer not null check (day_of_month between 1 and 31),
  next_on date not null,
  max_price_micros bigint not null check (max_price_micros > 0),
  accepted_terms text not null,
  consented_at timestamptz not null default clock_timestamp(),
  status text not null default 'active' check (status in ('active','paused','cancelled')),
  last_on date,
  last_result text,
  last_order uuid,
  unique (user_id,portfolio_id)
);

create index if not exists gridacre_monthly_due on public.gridacre_monthly_plans(next_on,id) where status='active';
alter table public.gridacre_monthly_plans enable row level security;
revoke all on public.gridacre_monthly_plans from public,anon,authenticated,service_role;

create or replace function public.gridacre_monthly_plans_for_investor()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'portfolio',m.portfolio_id,'name',p.name,
    'amount',m.usd_cents::text,'next',m.next_on,'status',m.status,'last_on',m.last_on,
    'last_result',m.last_result,'last_order',m.last_order) order by m.next_on,p.name),'[]'::jsonb)
  from public.gridacre_monthly_plans m join public.gridacre_investment_portfolios p on p.id=m.portfolio_id
  where m.user_id=auth.uid() and m.status<>'cancelled';
$$;

create or replace function public.gridacre_schedule_monthly(
  p_user uuid,p_portfolio text,p_amount bigint,p_first date,p_revision uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  offer public.gridacre_wallet_offerings%rowtype;
  plan_id uuid;
begin
  if p_user is null or not exists(select 1 from public.gridacre_investors where user_id=p_user) then
    raise exception 'An investor profile is required.' using errcode='42501';
  end if;
  if p_first is null or not isfinite(p_first) or p_first<=today or p_amount is null or p_amount not between 1 and 1000000000000 then
    raise exception 'Enter an amount and a first investment date after today (UTC).' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,461));
  perform pg_advisory_xact_lock(hashtextextended(p_portfolio,462));
  select * into offer from public.gridacre_wallet_offerings where portfolio_id=p_portfolio;
  if not found or not offer.enabled or offer.revision is distinct from p_revision then
    raise exception 'This offering changed. Review the latest terms and share price.' using errcode='22023';
  end if;
  if offer.private_access and not exists(select 1 from public.gridacre_wallet_offering_access
    where user_id=p_user and portfolio_id=p_portfolio) then
    raise exception 'Your account is ineligible for this offering.' using errcode='22023';
  end if;
  if p_amount<offer.minimum_cents or floor(p_amount::numeric * 10000000000 / offer.price_micros) not between 1 and 1000000000000 then
    raise exception 'Enter a monthly amount within the offering limits.' using errcode='22023';
  end if;
  insert into public.gridacre_monthly_plans(user_id,portfolio_id,usd_cents,day_of_month,next_on,max_price_micros,accepted_terms)
    values(p_user,p_portfolio,p_amount,extract(day from p_first),p_first,offer.price_micros,offer.terms_url)
    on conflict(user_id,portfolio_id) do update set usd_cents=excluded.usd_cents,day_of_month=excluded.day_of_month,
      next_on=excluded.next_on,max_price_micros=excluded.max_price_micros,accepted_terms=excluded.accepted_terms,
      consented_at=clock_timestamp(),status='active'
    returning id into plan_id;
  return plan_id;
end;
$$;

create or replace function public.gridacre_pause_monthly(p_user uuid,p_id uuid,p_cancel boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,461));
  update public.gridacre_monthly_plans set status=case when p_cancel then 'cancelled' else 'paused' end
    where user_id=p_user and id=p_id and status<>'cancelled';
end;
$$;

create or replace function public.gridacre_monthly_due()
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(d.id),'{}'::uuid[])
  from (select id from public.gridacre_monthly_plans
    where status='active' and next_on<=(now() at time zone 'UTC')::date order by next_on,id limit 60) d;
$$;

create or replace function public.gridacre_run_monthly_plan(p_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  plan public.gridacre_monthly_plans%rowtype;
  offer public.gridacre_wallet_offerings%rowtype;
  investor uuid;
  order_id uuid;
  month_start date;
  this_month date := date_trunc('month',today)::date;
  candidate date;
  result text;
  units numeric;
begin
  select user_id into investor from public.gridacre_monthly_plans where id=p_id;
  if not found then return 'missing'; end if;
  perform pg_advisory_xact_lock(hashtextextended(investor::text,461));
  select * into plan from public.gridacre_monthly_plans where id=p_id for update;
  if not found or plan.status<>'active' or plan.next_on>today then return 'inactive'; end if;

  month_start := (date_trunc('month',today)+interval '1 month')::date;
  if plan.next_on<this_month then
    candidate := least(this_month+plan.day_of_month-1,month_start-1);
    if candidate >= today then month_start := this_month; end if;
    result := 'Missed month skipped';
  else
    perform pg_advisory_xact_lock(hashtextextended(plan.portfolio_id,462));
    select * into offer from public.gridacre_wallet_offerings where portfolio_id=plan.portfolio_id;
    if not found or not offer.enabled then
      result := 'Offering unavailable';
    elsif offer.terms_url<>plan.accepted_terms or offer.price_micros>plan.max_price_micros
      or plan.usd_cents<offer.minimum_cents or (offer.private_access and not exists(
        select 1 from public.gridacre_wallet_offering_access where user_id=plan.user_id and portfolio_id=plan.portfolio_id)) then
      update public.gridacre_monthly_plans
      set status='paused',last_on=today,last_result='Review the updated offering before restarting',last_order=null
      where id=plan.id;
      return 'paused';
    else
      units := floor(plan.usd_cents::numeric * 10000000000 / offer.price_micros);
      if units not between 1 and 1000000000000 or units>offer.inventory_micros then
        result := 'Insufficient shares available';
      else
        declare balance numeric := (public.gridacre_wallet_for(plan.user_id)->>'cash')::numeric;
        begin
          if balance is null or balance<plan.usd_cents then
            result := 'Insufficient available wallet balance';
          else
            order_id := public.gridacre_buy_portfolios(plan.user_id,gen_random_uuid(),
              jsonb_build_object(plan.portfolio_id,jsonb_build_object('cents',plan.usd_cents::text,'revision',offer.revision)));
            result := 'Investment completed';
          end if;
        end;
      end if;
    end if;
  end if;

  update public.gridacre_monthly_plans set
    next_on=least(month_start+plan.day_of_month-1,(month_start+interval '1 month')::date-1),
    last_on=today,last_result=result,last_order=order_id
  where id=plan.id;
  return result;
end;
$$;

revoke all on function public.gridacre_monthly_plans_for_investor(), public.gridacre_schedule_monthly(uuid,text,bigint,date,uuid),
  public.gridacre_pause_monthly(uuid,uuid,boolean), public.gridacre_monthly_due(), public.gridacre_run_monthly_plan(uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.gridacre_monthly_plans_for_investor() to authenticated;
grant execute on function public.gridacre_schedule_monthly(uuid,text,bigint,date,uuid), public.gridacre_pause_monthly(uuid,uuid,boolean),
  public.gridacre_monthly_due(), public.gridacre_run_monthly_plan(uuid) to service_role;

commit;
