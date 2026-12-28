begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gridacre-investor-ids', 'gridacre-investor-ids', false, 3145728, array['image/jpeg','image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.gridacre_identity_reviews (
  id uuid primary key,
  user_id uuid not null references public.gridacre_investors(user_id) on delete restrict,
  object_path text unique not null,
  mime_type text not null check (mime_type in ('image/jpeg','image/png')),
  status text not null default 'pending' check (status in ('pending','approved','resubmit')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  review_note text check (char_length(review_note) <= 500)
);
create unique index if not exists gridacre_identity_one_active on public.gridacre_identity_reviews(user_id)
  where status in ('pending','approved');
create index if not exists gridacre_identity_investor_history on public.gridacre_identity_reviews(user_id, created_at desc);
create index if not exists gridacre_identity_queue on public.gridacre_identity_reviews(status, created_at desc);
alter table public.gridacre_identity_reviews enable row level security;
revoke all on public.gridacre_identity_reviews from public, anon, authenticated;
grant select, insert, update on public.gridacre_identity_reviews to service_role;
-- Restrictive policies also deny direct access if another bucket has broad permissive policies.
drop policy if exists gridacre_identity_server_only on storage.objects;
create policy gridacre_identity_server_only on storage.objects as restrictive
for all to public using (bucket_id <> 'gridacre-investor-ids')
with check (bucket_id <> 'gridacre-investor-ids');
commit;
