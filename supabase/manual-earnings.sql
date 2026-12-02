begin;

create table if not exists public.gridacre_earning_rates (
  portfolio_id text not null references public.gridacre_investment_portfolios(id),
  effective_on date not null,
  annual_bps integer not null check (annual_bps between 0 and 10000),
  primary key (portfolio_id, effective_on)
);

create table if not exists public.gridacre_cash_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.gridacre_investors(user_id),
  request_key uuid not null,
  kind text not null check (kind in ('payout', 'withdrawal')),
  usd_cents bigint not null check (usd_cents between 1 and 1000000000000),
  asset text,
  destination text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  review_note text,
  txid text check (txid ~ '^[0-9a-f]{64}$'),
  sent_amount text check (sent_amount ~ '^(0|[1-9][0-9]{0,11})(\.[0-9]{1,8})?$' and sent_amount::numeric > 0),
  unique (user_id, request_key),
  unique (asset, txid),
  check (
    (kind = 'payout' and asset is null and destination is null and status in ('pending','approved','rejected'))
    or (kind = 'withdrawal' and asset is not null and asset in ('btc','usdt','usdc')
      and destination is not null and length(destination) between 26 and 90
      and status in ('pending','sending','sent','rejected'))
  ),
  check ((status = 'sent') = (txid is not null and sent_amount is not null))
);

create index if not exists gridacre_cash_requests_admin
  on public.gridacre_cash_requests (status, created_at desc);

alter table public.gridacre_earning_rates enable row level security;
alter table public.gridacre_cash_requests enable row level security;
revoke all on public.gridacre_earning_rates, public.gridacre_cash_requests from public, anon, authenticated, service_role;
grant select on public.gridacre_earning_rates, public.gridacre_cash_requests to service_role;

create or replace function public.gridacre_set_earning_rate(p_portfolio text, p_effective date, p_bps integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_effective is null or p_effective < (clock_timestamp() at time zone 'UTC')::date or p_bps is null then
    raise exception 'Choose today in UTC or a future date.' using errcode = '22023';
  end if;
  insert into public.gridacre_earning_rates values (p_portfolio, p_effective, p_bps)
  on conflict (portfolio_id, effective_on) do update set annual_bps = excluded.annual_bps;
end;
$$;

-- Match sold shares against FIFO purchase lots. Sold portions stop earning on
-- their sale date, and their final earnings mature at the next lot checkpoint.
create or replace function public.gridacre_earnings_by_portfolio(p_user uuid, p_day date)
returns table (portfolio_id text, name text, annual_bps integer, held_cents numeric,
  earned_cents numeric, matured_cents numeric)
language sql stable security definer set search_path = '' as $$
  with buys as (
    select a.*, sum(shares_micros) over (
      partition by a.portfolio_id order by executed_on, source_id) as span_end
    from public.gridacre_investor_activity a
    where user_id = p_user and executed_on <= p_day and kind in ('investment','reinvestment')
  ), sales as (
    select a.*, sum(shares_micros) over (
      partition by a.portfolio_id order by executed_on, source_id) as span_end
    from public.gridacre_investor_activity a
    where user_id = p_user and executed_on <= p_day and kind = 'sale'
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

create or replace function public.gridacre_available_earnings(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with computed as (
    select * from public.gridacre_earnings_by_portfolio(p_user, (now() at time zone 'UTC')::date)
  ), spent as (
    select coalesce(sum(usd_cents) filter (where status = 'approved'),0) as paid,
           coalesce(sum(usd_cents) filter (where status = 'pending'),0) as pending
    from public.gridacre_cash_requests where user_id = p_user and kind = 'payout'
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
      'name', name, 'annual_bps', annual_bps, 'held_cents', held_cents::text,
      'earned_cents', earned_cents::text) order by name) from computed), '[]'::jsonb),
    'accrued', greatest(coalesce((select sum(earned_cents) from computed),0)-paid,0)::text,
    'eligible', greatest(coalesce((select sum(matured_cents) from computed),0)-paid-pending,0)::text,
    'unpaid_matured', greatest(coalesce((select sum(matured_cents) from computed),0)-paid,0)::text,
    'pending', pending::text
  ) from spent;
$$;

create or replace function public.gridacre_manual_ledger(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with requests as (select * from public.gridacre_cash_requests where user_id = p_user)
  select jsonb_build_object(
    'credits', coalesce(sum(usd_cents) filter (where status = 'approved'),0)::text,
    'debits', coalesce(sum(usd_cents) filter (where kind = 'withdrawal' and status in ('pending','sending','sent')),0)::text,
    'reserved', coalesce(sum(usd_cents) filter (where kind = 'withdrawal' and status in ('pending','sending')),0)::text,
    'activity', coalesce(jsonb_agg(jsonb_build_object(
      'executed_on', (reviewed_at at time zone 'UTC')::date,
      'asset', asset, 'kind', case when status = 'approved' then 'earnings_payout' else 'crypto_withdrawal' end,
      'usd_cents', (case when status = 'approved' then usd_cents else -usd_cents end)::text
    ) order by reviewed_at,id) filter (where status in ('approved','sent')), '[]'::jsonb)
  ) from requests;
$$;

create or replace function public.gridacre_base_wallet(p_user uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with credits as (
    select asset, credited_cents, coalesce(reviewed_at, created_at) as reviewed_at, id
      from public.gridacre_crypto_deposits
      where user_id = p_user and status = 'approved'
  ), reported as (
    select b.usd_cents, r.included_crypto_cents
      from public.gridacre_cash_balances b
      left join public.gridacre_cash_reconciliation r using (user_id, recorded_on)
      where b.user_id = p_user and b.account_type = 'cash'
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

create or replace function public.gridacre_wallet_activity()
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.gridacre_base_wallet(auth.uid());
$$;

create or replace function public.gridacre_wallet_for(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with base as (select public.gridacre_base_wallet(p_user) as current),
  manual as (select public.gridacre_manual_ledger(p_user) as ledger),
  balance as (select current, ledger, coalesce((current->>'cash')::numeric,0)
    + (ledger->>'credits')::numeric - (ledger->>'debits')::numeric as cents from base,manual)
  select jsonb_build_object(
    'cash', case when (current->>'reconciled')::boolean and cents >= 0 then cents::text end,
    'reconciled', (current->>'reconciled')::boolean and cents >= 0,
    'reserved', ledger->>'reserved',
    'deposits', (current->'deposits') || (ledger->'activity')
  ) from balance;
$$;

create or replace function public.gridacre_wallet_with_earnings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.gridacre_wallet_for(auth.uid());
$$;

create or replace function public.gridacre_earnings_dashboard()
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.gridacre_available_earnings(auth.uid()) || jsonb_build_object(
    'wallet', public.gridacre_wallet_with_earnings() - 'deposits',
    'requests', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc, r.id desc)
      from (select id, kind, usd_cents::text, status, asset, destination, txid, sent_amount, created_at
      from public.gridacre_cash_requests where user_id = auth.uid()
      order by created_at desc,id desc limit 50) r), '[]'::jsonb)
  );
$$;

create or replace function public.gridacre_request_cash(
  p_key uuid, p_kind text, p_cents bigint, p_asset text default null, p_destination text default null
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  investor uuid := auth.uid();
  existing public.gridacre_cash_requests%rowtype;
  available numeric;
begin
  if investor is null or not exists (select 1 from public.gridacre_investors where user_id = investor) then
    raise exception 'Investor profile required.' using errcode = '42501';
  end if;
  if p_key is null or p_kind is null or p_kind not in ('payout','withdrawal')
    or p_cents is null or p_cents not between 1 and 1000000000000 then
    raise exception 'Enter a valid request and amount.' using errcode = '22023';
  end if;
  -- Only the service-side path validates withdrawal addresses with network checksums.
  if p_kind = 'withdrawal' then
    raise exception 'Submit a withdrawal in the investor portal.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(investor::text, 461));
  select * into existing from public.gridacre_cash_requests where user_id = investor and request_key = p_key;
  if found then
    if existing.kind = p_kind and existing.usd_cents = p_cents then return existing.id; end if;
    raise exception 'This request was already submitted.' using errcode = '22023';
  end if;
  available := (public.gridacre_available_earnings(investor)->>'eligible')::numeric;
  if p_cents > available then
    raise exception 'The request exceeds earnings available for payout.' using errcode = '22023';
  end if;
  insert into public.gridacre_cash_requests(user_id,request_key,kind,usd_cents)
    values (investor,p_key,p_kind,p_cents) returning id into existing.id;
  return existing.id;
end;
$$;

create or replace function public.gridacre_request_withdrawal(
  p_user uuid, p_key uuid, p_cents bigint, p_asset text, p_destination text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  existing public.gridacre_cash_requests%rowtype;
  base jsonb;
begin
  if p_user is null or p_key is null or p_cents is null or p_cents not between 1 and 1000000000000 then
    raise exception 'Enter a valid request and amount.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 461));
  select * into existing from public.gridacre_cash_requests where user_id = p_user and request_key = p_key;
  if found then
    if existing.kind = 'withdrawal' and existing.usd_cents = p_cents and existing.asset = p_asset
      and existing.destination = p_destination then return existing.id; end if;
    raise exception 'This request was already submitted.' using errcode = '22023';
  end if;
  base := public.gridacre_wallet_for(p_user);
  if base->>'cash' is null or p_cents > (base->>'cash')::numeric then
    raise exception 'The request exceeds your available wallet balance.' using errcode = '22023';
  end if;
  insert into public.gridacre_cash_requests(user_id,request_key,kind,usd_cents,asset,destination)
    values (p_user,p_key,'withdrawal',p_cents,p_asset,p_destination) returning id into existing.id;
  return existing.id;
end;
$$;

create or replace function public.gridacre_review_cash(
  p_id uuid, p_status text, p_note text, p_txid text default null, p_amount text default null
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  investor uuid;
  item public.gridacre_cash_requests%rowtype;
begin
  select user_id into strict investor from public.gridacre_cash_requests where id = p_id;
  perform pg_advisory_xact_lock(hashtextextended(investor::text, 461));
  select * into strict item from public.gridacre_cash_requests where id = p_id for update;
  if (item.status = p_status and p_status <> 'sent')
    or (item.status = 'sent' and p_status = 'sent' and item.txid = p_txid and item.sent_amount = p_amount) then
    return;
  end if;
  if p_note is null or length(trim(p_note)) not between 1 and 1000
    or p_status is null or not (
      (item.kind = 'payout' and item.status = 'pending' and p_status in ('approved','rejected'))
      or (item.kind = 'withdrawal' and (
        (item.status = 'pending' and p_status in ('sending','rejected'))
        or (item.status = 'sending' and p_status in ('sent','rejected'))
      ))) then
    raise exception 'Provide a note and choose a valid status transition.' using errcode = '22023';
  end if;
  if item.kind = 'payout' and p_status = 'approved' and item.usd_cents >
    (public.gridacre_available_earnings(investor)->>'unpaid_matured')::numeric then
    raise exception 'Recheck earnings after the latest account activity changes.' using errcode = '22023';
  end if;
  if p_status = 'sent' and (p_txid is null or p_amount is null
    or (item.asset <> 'btc' and p_amount ~ '\.[0-9]{7,}$')) then
    raise exception 'Enter a valid sent amount and transaction hash.' using errcode = '22023';
  end if;
  update public.gridacre_cash_requests
    set status = p_status, reviewed_at = clock_timestamp(), review_note = trim(p_note),
      txid = case when p_status = 'sent' then p_txid end,
      sent_amount = case when p_status = 'sent' then p_amount end
    where id = p_id;
end;
$$;

revoke all on function public.gridacre_earnings_by_portfolio(uuid,date),
  public.gridacre_available_earnings(uuid), public.gridacre_manual_ledger(uuid),
  public.gridacre_base_wallet(uuid), public.gridacre_wallet_for(uuid),
  public.gridacre_wallet_with_earnings(), public.gridacre_earnings_dashboard(),
  public.gridacre_request_cash(uuid,text,bigint,text,text),
  public.gridacre_request_withdrawal(uuid,uuid,bigint,text,text),
  public.gridacre_review_cash(uuid,text,text,text,text),
  public.gridacre_set_earning_rate(text,date,integer) from public, anon, authenticated, service_role;
grant execute on function public.gridacre_wallet_with_earnings(), public.gridacre_earnings_dashboard(),
  public.gridacre_request_cash(uuid,text,bigint,text,text) to authenticated;
grant execute on function public.gridacre_request_withdrawal(uuid,uuid,bigint,text,text),
  public.gridacre_review_cash(uuid,text,text,text,text),
  public.gridacre_set_earning_rate(text,date,integer) to service_role;

commit;
