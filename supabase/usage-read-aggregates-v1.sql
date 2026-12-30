-- Read-only projections, evaluated under the caller's existing RLS policies.
begin;
set local lock_timeout = '5s';

create or replace function public.qa_review_stats_v1(place_ids bigint[])
returns table(place_id bigint, review_count bigint, rating_total double precision)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if coalesce(cardinality(place_ids),0)>1000 then
    raise exception 'Too many venue IDs' using errcode='22023';
  end if;
  return query select r.place_id,count(*),sum(r.rating)::double precision
    from public.reviews r where r.place_id=any(place_ids) and r.rating>0
      and r.rating<'Infinity'::double precision
    group by r.place_id;
end;
$$;

create or replace function public.qa_city_place_counts_v1()
returns table(city text, venues bigint, services bigint)
language sql stable security invoker set search_path = '' as $$
  with venue_keys as (
    select distinct lower(btrim(p.city)) city,lower(btrim(p.name)) name,lower(btrim(coalesce(p.type,''))) type
    from public.places p
    where nullif(btrim(p.city),'') is not null and nullif(btrim(p.name),'') is not null
      and p.seo_indexable is distinct from false
      and lower(btrim(coalesce(p.seo_quality_status,''))) not in ('draft','hold','rejected','blocked','not_published')
  ), all_keys as (
    select v.city,'venue' kind from venue_keys v
    union all
    -- Preserve city-navigation semantics: services use visible ID/city rows,
    -- rather than changing eligibility to the separate global Places counter.
    select lower(btrim(s.city)),'service' from public.services s where nullif(btrim(s.city),'') is not null
  )
  select a.city,count(*) filter(where kind='venue'),count(*) filter(where kind='service')
    from all_keys a group by a.city;
$$;

revoke all on function public.qa_review_stats_v1(bigint[]),public.qa_city_place_counts_v1() from public;
grant execute on function public.qa_review_stats_v1(bigint[]),public.qa_city_place_counts_v1() to anon,authenticated,service_role;
commit;
