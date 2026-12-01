begin;

create table if not exists public.gridacre_investor_sessions (
  session_id uuid primary key,
  user_id uuid not null references public.gridacre_investors(user_id) on delete cascade,
  remembered boolean not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists gridacre_investor_sessions_user on public.gridacre_investor_sessions(user_id);
alter table public.gridacre_investor_sessions enable row level security;
revoke all on public.gridacre_investor_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.gridacre_investor_sessions to service_role;

create or replace function public.gridacre_touch_investor_session(p_session_id uuid, p_user_id uuid)
returns boolean
language sql volatile security invoker set search_path = ''
as $$
  update public.gridacre_investor_sessions
  set last_seen_at = now()
  where session_id = p_session_id and user_id = p_user_id
    and last_seen_at > now() - case when remembered then interval '7 days' else interval '30 minutes' end
    and (remembered or created_at > now() - interval '30 minutes')
  returning remembered;
$$;
revoke all on function public.gridacre_touch_investor_session(uuid, uuid) from public, anon, authenticated;
grant execute on function public.gridacre_touch_investor_session(uuid, uuid) to service_role;

commit;
