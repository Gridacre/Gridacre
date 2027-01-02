begin;
create table if not exists public.gridacre_social (
 id text primary key check (length(id) between 1 and 48),
 version int not null default 1,
 content jsonb not null check (octet_length(content::text)<80000),
 photo text check (octet_length(photo)<=1500000),
 updated_at timestamptz not null default now()
);
alter table public.gridacre_social enable row level security;
revoke all on public.gridacre_social from public,anon,authenticated;
grant select,insert,update,delete on public.gridacre_social to service_role;
notify pgrst,'reload schema';
commit;
