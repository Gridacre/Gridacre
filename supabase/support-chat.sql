begin;

create table if not exists public.gridacre_support_threads (
  id uuid primary key default gen_random_uuid(),
  visitor_hash text not null unique,
  address_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  awaiting_reply boolean not null default true
);

create table if not exists public.gridacre_support_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.gridacre_support_threads(id) on delete cascade,
  sender text not null check (sender in ('visitor', 'support')),
  body text not null check (char_length(body) between 1 and 1600),
  request_id uuid not null,
  created_at timestamptz not null default now(),
  unique (thread_id, request_id)
);

create index if not exists gridacre_support_inbox_order
  on public.gridacre_support_threads (awaiting_reply desc, updated_at desc);
create index if not exists gridacre_support_address
  on public.gridacre_support_threads (address_hash, created_at);
create index if not exists gridacre_support_conversation
  on public.gridacre_support_messages (thread_id, id desc);

create index if not exists gridacre_support_visitor_rate
  on public.gridacre_support_messages (thread_id, created_at desc) where sender = 'visitor';

alter table public.gridacre_support_threads enable row level security;
alter table public.gridacre_support_messages enable row level security;
revoke all on public.gridacre_support_threads, public.gridacre_support_messages from public, anon, authenticated;
revoke all on sequence public.gridacre_support_messages_id_seq from public, anon, authenticated;
grant select, insert, update on public.gridacre_support_threads to service_role;
grant select, insert on public.gridacre_support_messages to service_role;
grant usage on sequence public.gridacre_support_messages_id_seq to service_role;

create or replace function public.gridacre_support_send(
  p_visitor text, p_address text, p_thread uuid, p_request uuid, p_body text
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_thread uuid;
  v_sender text;
begin
  if p_request is null or p_body is null or char_length(btrim(p_body)) not between 1 and 1600 then
    raise exception 'Invalid message' using errcode = '22023';
  end if;

  if p_visitor is not null then
    v_sender := 'visitor';
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gridacre-support:' || coalesce(p_address, p_visitor), 0));
    select id into v_thread from public.gridacre_support_threads where visitor_hash = p_visitor for update;

    if v_thread is null then
      if p_address is not null and (select count(*) from public.gridacre_support_threads
        where address_hash = p_address and created_at > now() - interval '1 hour') >= 8 then
        raise exception 'Too many conversations' using errcode = 'PT429';
      end if;
      insert into public.gridacre_support_threads(visitor_hash, address_hash)
        values (p_visitor, p_address) returning id into v_thread;
    end if;
  else
    v_sender := 'support';
    select id into v_thread from public.gridacre_support_threads where id = p_thread for update;
    if v_thread is null then
      raise exception 'Conversation not found' using errcode = 'PT404';
    end if;
  end if;

  if exists (select 1 from public.gridacre_support_messages where thread_id = v_thread and request_id = p_request) then
    return v_thread;
  end if;

  if v_sender = 'visitor' and (select count(*) from public.gridacre_support_messages
    where thread_id = v_thread and sender = 'visitor' and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'Too many messages' using errcode = 'PT429';
  end if;

  insert into public.gridacre_support_messages(thread_id, sender, body, request_id)
    values (v_thread, v_sender, btrim(p_body), p_request);
  update public.gridacre_support_threads set updated_at = clock_timestamp(), awaiting_reply = (v_sender = 'visitor')
    where id = v_thread;
  return v_thread;
end;
$$;

revoke all on function public.gridacre_support_send(text, text, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.gridacre_support_send(text, text, uuid, uuid, text) to service_role;
notify pgrst, 'reload schema';

commit;
