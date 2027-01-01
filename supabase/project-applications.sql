-- Run once in the Gridacre Supabase SQL Editor before deploying the website.
-- These tables and RPCs are restricted to the server's service role.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('gridacre-proposals','gridacre-proposals',false,10485760,array['application/octet-stream'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

-- Prevent broad policies on other buckets from exposing proposal documents.
drop policy if exists gridacre_proposals_server_only on storage.objects;
create policy gridacre_proposals_server_only on storage.objects as restrictive
for all to public using (bucket_id <> 'gridacre-proposals')
with check (bucket_id <> 'gridacre-proposals');

create table if not exists public.gridacre_applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check(kind in ('project','contact','feedback','roof','wealth','art','follow')),
  email text,
  details jsonb not null check(jsonb_typeof(details)='object'),
  status text not null default 'pending' check(status in ('pending','approved','rejected','handled')),
  reviewed_at timestamptz,
  reviewed_by text,
  fingerprint text not null unique,
  source_key text not null
);
create index if not exists gridacre_application_list on public.gridacre_applications(kind,status,created_at desc);
create index if not exists gridacre_application_source on public.gridacre_applications(source_key,created_at desc);
create index if not exists gridacre_application_email on public.gridacre_applications(email,created_at desc);
create table if not exists public.gridacre_proposal_files (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  source_key text not null,
  draft_key text not null,
  filename text not null,
  size_bytes int not null check(size_bytes between 1 and 10485760),
  application_id uuid references public.gridacre_applications(id) on delete set null
);
create index if not exists gridacre_prop_file_owner on public.gridacre_proposal_files(application_id);
create index if not exists gridacre_prop_file_age on public.gridacre_proposal_files(created_at) where application_id is null;
create index if not exists gridacre_prop_upload_source on public.gridacre_proposal_files(source_key,created_at desc);
create table if not exists public.gridacre_application_mail (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.gridacre_applications(id) on delete cascade,
  audience text not null check(audience in ('team','applicant')),
  attempts int not null default 0,
  due_at timestamptz not null default now(),
  sent_at timestamptz,
  unique(application_id,audience)
);
create index if not exists gridacre_application_due on public.gridacre_application_mail(due_at) where sent_at is null;
alter table public.gridacre_applications enable row level security;
alter table public.gridacre_proposal_files enable row level security;
alter table public.gridacre_application_mail enable row level security;
revoke all on public.gridacre_applications,public.gridacre_proposal_files,public.gridacre_application_mail from public,anon,authenticated;
grant select,update on public.gridacre_applications to service_role;
grant select,delete on public.gridacre_proposal_files to service_role;
grant select,update on public.gridacre_application_mail to service_role;

create or replace function public.gridacre_reserve_proposal_file(p_source text,p_draft text,p_name text,p_size int)
returns uuid language plpgsql security definer set search_path='' as $$
declare file_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_source,1));
  if (select count(*) from public.gridacre_proposal_files where source_key=p_source and created_at>now()-interval '1 hour') >= 40 then
    raise exception 'submission_limit';
  end if;
  insert into public.gridacre_proposal_files(source_key,draft_key,filename,size_bytes)
    values(p_source,p_draft,p_name,p_size) returning id into file_id;
  return file_id;
end $$;

create or replace function public.gridacre_submit_application(p_kind text,p_source text,p_draft text,p_key text,p_email text,p_details jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare record_id uuid; ids uuid[];
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key,2));
  select id into record_id from public.gridacre_applications where fingerprint=p_key;
  if found then return record_id; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_source,3));
  if p_email is not null then perform pg_advisory_xact_lock(hashtextextended(p_email,4)); end if;
  if (select count(*) from public.gridacre_applications where source_key=p_source and created_at>now()-interval '1 hour') >= 20
     or (select count(*) from public.gridacre_applications where email=p_email and created_at>now()-interval '1 hour') >= 6 then
    raise exception 'submission_limit';
  end if;
  insert into public.gridacre_applications(kind,email,details,fingerprint,source_key)
    values(p_kind,p_email,p_details,p_key,p_source) returning id into record_id;
  if p_kind='project' then
    select array_agg((doc->>'id')::uuid) into ids from jsonb_array_elements(p_details->'documents') doc;
    if ids is null or cardinality(ids)>30 then raise exception 'invalid_documents'; end if;
    -- An upload reservation alone is insufficient. Match the stored object and
    -- its size, then bind it exactly once to the submitted proposal.
    update public.gridacre_proposal_files f set application_id=record_id
      from storage.objects o where f.id=any(ids) and f.draft_key=p_draft
      and f.application_id is null and f.created_at>now()-interval '24 hours'
      and o.bucket_id='gridacre-proposals' and o.name=f.id::text
      and (o.metadata->>'size')::bigint=f.size_bytes;
    if (select count(*) from public.gridacre_proposal_files where application_id=record_id) <> cardinality(ids)
      then raise exception 'invalid_documents'; end if;
    insert into public.gridacre_application_mail(application_id,audience) values(record_id,'applicant');
  end if;
  insert into public.gridacre_application_mail(application_id,audience) values(record_id,'team');
  return record_id;
end $$;

create or replace function public.gridacre_claim_application_mail()
returns table(id uuid,application_id uuid,audience text,attempts int,kind text,email text)
language sql security definer set search_path='' as $$
  with picked as (
    select m.id from public.gridacre_application_mail m
    where m.sent_at is null and m.due_at<=now() and m.attempts<8
    order by m.due_at,m.id limit 6 for update skip locked
  ), claimed as (
    update public.gridacre_application_mail m
    set attempts=m.attempts+1,due_at=now()+interval '5 minutes' * (1 << least(m.attempts,5))
    from picked where picked.id=m.id returning m.*
  )
  select c.id,c.application_id,c.audience,c.attempts,a.kind,a.email
  from claimed c join public.gridacre_applications a on a.id=c.application_id;
$$;
revoke all on function public.gridacre_reserve_proposal_file(text,text,text,int),public.gridacre_submit_application(text,text,text,text,text,jsonb),public.gridacre_claim_application_mail() from public,anon,authenticated;
grant execute on function public.gridacre_reserve_proposal_file(text,text,text,int),public.gridacre_submit_application(text,text,text,text,text,jsonb),public.gridacre_claim_application_mail() to service_role;
notify pgrst,'reload schema';
commit;
