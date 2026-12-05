begin;

create or replace function public.gridacre_admin_investor_directory(p_query text, p_offset integer)
returns table (user_id uuid, email text, display_name text, enrolled boolean)
language sql stable security definer set search_path = ''
as $$
  with search as (
    select pg_catalog.lower(pg_catalog.btrim(coalesce(p_query, ''))) as term
  ),
  accounts as (
    select u.id, u.email::text,
      pg_catalog.left(coalesce(
        nullif(pg_catalog.btrim(u.raw_user_meta_data->>'full_name'), ''),
        nullif(pg_catalog.btrim(u.raw_user_meta_data->>'name'), ''),
        u.email::text, u.id::text
      ), 120) as name,
      i.user_id is not null as enrolled
    from auth.users u
    left join public.gridacre_investors i on i.user_id = u.id
    cross join search s
    where (i.user_id is not null or
      (s.term <> '' and (pg_catalog.lower(u.email::text) = s.term or u.id::text = s.term)))
  )
  select a.id, a.email, a.name, a.enrolled
  from accounts a cross join search s
  where s.term = '' or
    pg_catalog.strpos(pg_catalog.lower(a.name), s.term) > 0 or
    pg_catalog.strpos(pg_catalog.lower(coalesce(a.email, '')), s.term) > 0 or a.id::text = s.term
  order by pg_catalog.lower(a.name), a.id
  limit 26 offset greatest(coalesce(p_offset, 0), 0);
$$;
revoke all on function public.gridacre_admin_investor_directory(text, integer) from public, anon, authenticated;
grant execute on function public.gridacre_admin_investor_directory(text, integer) to service_role;

commit;
