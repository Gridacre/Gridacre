begin;

create table if not exists public.gridacre_content (
  id integer primary key check (id = 1),
  payload text not null,
  revision integer not null check (revision > 0)
);

create table if not exists public.gridacre_media (
  id uuid primary key,
  name text not null,
  mime text not null check (mime in ('image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif', 'application/pdf')),
  size integer not null check (
    size > 0 and size <= case when mime = 'application/pdf' then 26214400 else 12582912 end
  ),
  ready boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists gridacre_media_library on public.gridacre_media (id) where ready;

alter table public.gridacre_content enable row level security;
alter table public.gridacre_media enable row level security;
revoke all on public.gridacre_content, public.gridacre_media from public, anon, authenticated;
grant select, insert, update, delete on public.gridacre_content, public.gridacre_media to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gridacre-media', 'gridacre-media', false, 26214400,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif', 'application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

commit;
