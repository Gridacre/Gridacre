begin;

create table if not exists public.gridacre_deposit_receipt_outbox (
  deposit_id uuid primary key references public.gridacre_crypto_deposits(id),
  created_at timestamptz not null default now(),
  attempted_at timestamptz,
  sent_at timestamptz,
  state text not null default 'queued' check (state in ('queued','sending','sent','needs_attention'))
);
alter table public.gridacre_deposit_receipt_outbox enable row level security;
revoke all on public.gridacre_deposit_receipt_outbox from public, anon, authenticated, service_role;
grant select on public.gridacre_deposit_receipt_outbox to service_role;
create index if not exists gridacre_deposit_receipts_due
  on public.gridacre_deposit_receipt_outbox(created_at,deposit_id) where state = 'queued';

create or replace function public.gridacre_queue_deposit_receipt()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.gridacre_deposit_receipt_outbox(deposit_id) values(new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists gridacre_deposit_receipt_on_approval on public.gridacre_crypto_deposits;
create trigger gridacre_deposit_receipt_on_approval
after update of status on public.gridacre_crypto_deposits
for each row
when (old.status = 'pending' and new.status = 'approved' and new.credited_cents is not null)
execute function public.gridacre_queue_deposit_receipt();

create or replace function public.gridacre_claim_deposit_receipts()
returns table (deposit_id uuid, user_id uuid, usd_cents text, asset text)
language plpgsql security definer set search_path = ''
as $$
begin
  -- Delivery may already have succeeded if the worker timed out.
  update public.gridacre_deposit_receipt_outbox set state = 'needs_attention'
  where state = 'sending' and attempted_at < now() - interval '15 minutes';

  return query
  with due as (
    select q.deposit_id from public.gridacre_deposit_receipt_outbox q
    where q.state = 'queued' order by q.created_at,q.deposit_id
    limit 4 for update skip locked
  ), claimed as (
    update public.gridacre_deposit_receipt_outbox q
      set state = 'sending', attempted_at = clock_timestamp()
      from due where q.deposit_id = due.deposit_id
    returning q.deposit_id
  )
  select d.id,d.user_id,d.credited_cents::text,d.asset
  from claimed c join public.gridacre_crypto_deposits d on d.id = c.deposit_id;
end;
$$;

create or replace function public.gridacre_finish_deposit_receipt(p_id uuid, p_delivered boolean)
returns void
language sql security definer set search_path = ''
as $$
  update public.gridacre_deposit_receipt_outbox
    set state = case when p_delivered then 'sent' else 'needs_attention' end,
        sent_at = case when p_delivered then clock_timestamp() end
    where deposit_id = p_id and state = 'sending';
$$;

revoke all on function public.gridacre_queue_deposit_receipt(),
  public.gridacre_claim_deposit_receipts(), public.gridacre_finish_deposit_receipt(uuid,boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.gridacre_claim_deposit_receipts(),
  public.gridacre_finish_deposit_receipt(uuid,boolean) to service_role;

notify pgrst, 'reload schema';
commit;
