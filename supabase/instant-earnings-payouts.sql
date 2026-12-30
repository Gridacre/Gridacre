begin;

alter table public.gridacre_investors add column if not exists instant_payout_paused boolean not null default false;
alter table public.gridacre_cash_requests add column if not exists settled_portfolio text references public.gridacre_investment_portfolios(id);
alter table public.gridacre_cash_requests add column if not exists settled_as_reinvestment boolean not null default false;

create or replace function public.gridacre_set_instant_payout_pause(p_user uuid, p_paused boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,461));
  update public.gridacre_investors set instant_payout_paused=p_paused where user_id=p_user;
  if not found then raise exception 'Investor profile required.' using errcode='22023'; end if;
end;
$$;

create or replace function public.gridacre_manual_ledger(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with requests as (select * from public.gridacre_cash_requests where user_id = p_user)
  select jsonb_build_object(
    'credits', coalesce(sum(usd_cents) filter (where status = 'approved' and settled_portfolio is null),0)::text,
    'debits', coalesce(sum(usd_cents) filter (where kind='withdrawal' and status in ('pending','sending','sent')),0)::text,
    'reserved', coalesce(sum(usd_cents) filter (where kind='withdrawal' and status in ('pending','sending')),0)::text,
    'activity', coalesce(jsonb_agg(jsonb_build_object(
      'executed_on', (reviewed_at at time zone 'UTC')::date, 'asset',asset,
      'kind',case when status='approved' then 'earnings_payout' else 'crypto_withdrawal' end,
      'usd_cents',(case when status='approved' then usd_cents else -usd_cents end)::text
    ) order by reviewed_at,id) filter (where status='sent' or status='approved' and settled_portfolio is null),'[]'::jsonb)
  ) from requests
$$;

create or replace function public.gridacre_settle_earnings(p_user uuid, p_key uuid, p_portfolio text, p_cents bigint, p_reinvest boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  prior public.gridacre_cash_requests%rowtype;
  paused boolean;
  matured numeric;
  claimed numeric;
  receipt uuid;
  offer public.gridacre_wallet_offerings%rowtype;
  payment_reference text;
  credit uuid;
begin
  if p_user is null or p_key is null or p_portfolio is null or p_reinvest is null
    or p_cents is null or p_cents not between 1 and 1000000000000 then
    raise exception 'Enter a valid amount and choose a portfolio.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,461));
  select * into prior from public.gridacre_cash_requests where user_id=p_user and request_key=p_key;
  if found then
    if prior.kind='payout' and prior.settled_portfolio=p_portfolio and prior.usd_cents=p_cents
      and prior.settled_as_reinvestment=p_reinvest then return prior.id; end if;
    raise exception 'This request has already been submitted.' using errcode='22023';
  end if;
  select instant_payout_paused into paused from public.gridacre_investors where user_id=p_user;
  if not found or paused then raise exception 'Instant payouts are currently paused. Contact support.' using errcode='22023'; end if;
  select matured_cents into matured from public.gridacre_earnings_by_portfolio(p_user,(now() at time zone 'UTC')::date)
    where portfolio_id=p_portfolio;
  -- Older payouts are unallocated. Reserve them against this portfolio until
  -- their source is known rather than credit the same accrued earnings again.
  select coalesce(sum(usd_cents),0) into claimed from public.gridacre_cash_requests
    where user_id=p_user and kind='payout' and status in ('approved','pending')
      and (settled_portfolio=p_portfolio or settled_portfolio is null);
  if p_cents > coalesce(matured,0)-claimed
    or p_cents > coalesce((public.gridacre_available_earnings(p_user)->>'eligible')::numeric,0) then
    raise exception 'The amount exceeds eligible earnings for this portfolio.' using errcode='22023';
  end if;
  insert into public.gridacre_cash_requests(user_id,request_key,kind,usd_cents,status,reviewed_at,settled_portfolio,settled_as_reinvestment)
    values(p_user,p_key,'payout',p_cents,'approved',clock_timestamp(),p_portfolio,p_reinvest) returning id into receipt;
  payment_reference := 'earnings:' || receipt::text;
  perform public.gridacre_record_paid_dividend(p_user,p_portfolio,'cash',payment_reference,p_cents,'Gridacre earnings',false);
  if p_reinvest then
    perform pg_advisory_xact_lock(hashtextextended(p_portfolio,462));
    select * into offer from public.gridacre_wallet_offerings where portfolio_id=p_portfolio and enabled;
    if not found then raise exception 'This portfolio is unavailable for reinvestment.' using errcode='22023'; end if;
    select credit_id into strict credit from public.gridacre_paid_dividends
      where user_id=p_user and portfolio_id=p_portfolio and payment_ref=payment_reference;
    perform public.gridacre_buy_portfolios(p_user,credit,jsonb_build_object(p_portfolio,
      jsonb_build_object('cents',p_cents::text,'revision',offer.revision::text)),'cash');
    update public.gridacre_investor_activity set kind='reinvestment' where user_id=p_user
      and source_id='wallet-order:' || credit::text || ':' || p_portfolio;
    if not found then raise exception 'Missing reinvestment activity.'; end if;
    delete from public.gridacre_investor_activity where user_id=p_user and source_id='paid-dividend:' || credit::text;
    update public.gridacre_paid_dividends set order_id=credit
      where user_id=p_user and portfolio_id=p_portfolio and payment_ref=payment_reference;
  end if;
  return receipt;
end;
$$;

revoke all on function public.gridacre_set_instant_payout_pause(uuid,boolean), public.gridacre_settle_earnings(uuid,uuid,text,bigint,boolean)
  from public,anon,authenticated;
grant execute on function public.gridacre_set_instant_payout_pause(uuid,boolean), public.gridacre_settle_earnings(uuid,uuid,text,bigint,boolean) to service_role;
commit;
