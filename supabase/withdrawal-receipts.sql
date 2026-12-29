begin;

alter table public.gridacre_cash_requests
  add column if not exists sent_manually_by text;

do $$
declare
  previous name;
begin
  for previous in
    select conname from pg_constraint
    where conrelid = 'public.gridacre_cash_requests'::regclass
      and contype = 'c'
      and conname <> 'gridacre_cash_requests_sent_details'
      and pg_get_constraintdef(oid) ilike '%txid IS NOT NULL%'
      and pg_get_constraintdef(oid) ilike '%sent_amount IS NOT NULL%'
  loop
    execute format('alter table public.gridacre_cash_requests drop constraint %I', previous);
  end loop;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.gridacre_cash_requests'::regclass
      and conname = 'gridacre_cash_requests_sent_details'
  ) then
    alter table public.gridacre_cash_requests add constraint gridacre_cash_requests_sent_details check (
      (sent_manually_by is null and (status = 'sent') = (txid is not null and sent_amount is not null))
      or (kind = 'withdrawal' and status = 'sent' and sent_manually_by is not null and txid is null and sent_amount is null)
    );
  end if;
end;
$$;

create table if not exists public.gridacre_withdrawal_receipt_outbox (
  request_id uuid primary key references public.gridacre_cash_requests(id),
  created_at timestamptz not null default now(),
  attempted_at timestamptz,
  sent_at timestamptz,
  state text not null default 'queued' check (state in ('queued','sending','sent','needs_attention'))
);
alter table public.gridacre_withdrawal_receipt_outbox enable row level security;
revoke all on public.gridacre_withdrawal_receipt_outbox from public, anon, authenticated, service_role;
grant select on public.gridacre_withdrawal_receipt_outbox to service_role;
create index if not exists gridacre_withdrawal_receipts_due
  on public.gridacre_withdrawal_receipt_outbox(created_at,request_id) where state = 'queued';

create or replace function public.gridacre_mark_withdrawal_sent(p_id uuid, p_admin text, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  investor uuid;
  item public.gridacre_cash_requests%rowtype;
begin
  if p_admin is null or length(trim(p_admin)) not between 1 and 254 or length(p_note) > 1000 then
    raise exception 'Enter a valid review note.' using errcode = '22023';
  end if;
  select user_id into strict investor from public.gridacre_cash_requests where id = p_id and kind = 'withdrawal';
  perform pg_advisory_xact_lock(hashtextextended(investor::text,461));
  select * into strict item from public.gridacre_cash_requests where id = p_id for update;
  if item.status = 'sent' then return; end if;
  if item.status not in ('pending','sending') then
    raise exception 'Only an outstanding withdrawal can be marked as sent.' using errcode = '22023';
  end if;
  update public.gridacre_cash_requests
    set status = 'sent', reviewed_at = clock_timestamp(), sent_manually_by = trim(p_admin),
        review_note = coalesce(nullif(trim(p_note),''), review_note)
    where id = p_id;
  insert into public.gridacre_withdrawal_receipt_outbox(request_id) values(p_id) on conflict do nothing;
end;
$$;

create or replace function public.gridacre_claim_withdrawal_receipts()
returns table (request_id uuid, user_id uuid, usd_cents text, asset text)
language plpgsql security definer set search_path = ''
as $$
begin
  -- If delivery timed out, a second automatic attempt could send a duplicate email.
  update public.gridacre_withdrawal_receipt_outbox set state = 'needs_attention'
  where state = 'sending' and attempted_at < now() - interval '15 minutes';

  return query
  with due as (
    select q.request_id from public.gridacre_withdrawal_receipt_outbox q
    where q.state = 'queued' order by q.created_at,q.request_id
    limit 4 for update skip locked
  ), claimed as (
    update public.gridacre_withdrawal_receipt_outbox q
      set state = 'sending', attempted_at = clock_timestamp()
      from due where q.request_id = due.request_id
    returning q.request_id
  )
  select r.id,r.user_id,r.usd_cents::text,r.asset
  from claimed c join public.gridacre_cash_requests r on r.id = c.request_id;
end;
$$;

create or replace function public.gridacre_finish_withdrawal_receipt(p_id uuid, p_delivered boolean)
returns void
language sql security definer set search_path = ''
as $$
  update public.gridacre_withdrawal_receipt_outbox
    set state = case when p_delivered then 'sent' else 'needs_attention' end,
        sent_at = case when p_delivered then clock_timestamp() end
    where request_id = p_id and state = 'sending';
$$;

create or replace function public.gridacre_withdrawal_receipt(p_id uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', id, 'kind', kind, 'asset', asset, 'status', status,
    'usd_cents', usd_cents::text, 'created_at', created_at)
  from public.gridacre_cash_requests
  where id = p_id and user_id = auth.uid() and kind = 'withdrawal';
$$;

revoke all on function public.gridacre_mark_withdrawal_sent(uuid,text,text),
  public.gridacre_claim_withdrawal_receipts(),
  public.gridacre_finish_withdrawal_receipt(uuid,boolean) from public, anon, authenticated, service_role;
grant execute on function public.gridacre_mark_withdrawal_sent(uuid,text,text),
  public.gridacre_claim_withdrawal_receipts(),
  public.gridacre_finish_withdrawal_receipt(uuid,boolean) to service_role;
revoke all on function public.gridacre_withdrawal_receipt(uuid) from public, anon, authenticated, service_role;
grant execute on function public.gridacre_withdrawal_receipt(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
