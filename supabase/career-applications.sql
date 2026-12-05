begin;

create table if not exists public.gridacre_career_applications (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  role text not null check (char_length(role) between 1 and 120),
  received timestamptz not null default now()
);

create index if not exists gridacre_career_applications_received
  on public.gridacre_career_applications (received desc);

alter table public.gridacre_career_applications enable row level security;
revoke all on public.gridacre_career_applications from public, anon, authenticated;
grant select, insert, delete on public.gridacre_career_applications to service_role;

commit;
