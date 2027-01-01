-- Run once in the Gridacre project's SQL Editor. Rerunning preserves visibility.
begin;
create table if not exists public.gridacre_publication (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
insert into public.gridacre_publication(singleton) values(true) on conflict do nothing;

-- Saving edits never changes the snapshot visible to readers.
create table if not exists public.gridacre_articles (
  id uuid primary key default gen_random_uuid(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  draft jsonb not null,
  release jsonb,
  publish_at timestamptz,
  slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  check ((release is null and publish_at is null and slug is null)
      or (release is not null and publish_at is not null and slug is not null))
);
create index if not exists gridacre_article_schedule on public.gridacre_articles(publish_at desc) where release is not null;
alter table public.gridacre_articles enable row level security;
alter table public.gridacre_publication enable row level security;
revoke all on public.gridacre_articles,public.gridacre_publication from public,anon,authenticated;
grant select,insert,update,delete on public.gridacre_articles to service_role;
grant select,update on public.gridacre_publication to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('gridacre-articles','gridacre-articles',false,4194304,array['image/webp','image/png','image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists gridacre_article_storage on storage.objects;
create policy gridacre_article_storage on storage.objects as restrictive
for all to public using (bucket_id <> 'gridacre-articles') with check (bucket_id <> 'gridacre-articles');
notify pgrst,'reload schema';
commit;
