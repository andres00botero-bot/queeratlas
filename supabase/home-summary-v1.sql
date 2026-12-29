-- Read-only, RLS-preserving aggregate projections. No catalogue rows or review
-- text need to be downloaded to render the homepage or inventory counters.
begin;

create or replace function public.qa_atlas_inventory_counts_v1()
returns table(city text, venues bigint, services bigint)
language sql stable security invoker set search_path = '' as $$
  with eligible as (
    select public.qa_city_slug(p.city) city, 'venue' kind from public.places p
    where nullif(btrim(p.name),'') is not null and nullif(btrim(p.city),'') is not null
      and p.seo_indexable is distinct from false
      and lower(btrim(coalesce(p.seo_quality_status,''))) not in ('draft','hold','rejected','blocked','not_published')
    union all
    select public.qa_city_slug(s.city), 'service' from public.services s
    where nullif(btrim(s.name),'') is not null and nullif(btrim(s.city),'') is not null
      and s.seo_indexable is distinct from false
      and lower(btrim(coalesce(s.seo_quality_status,''))) not in ('draft','hold','rejected','blocked','not_published')
  )
  select city, count(*) filter(where kind='venue'), count(*) filter(where kind='service')
  from eligible group by city;
$$;

create or replace function public.qa_home_seed_key_v1(value text)
returns text language sql immutable security invoker set search_path = '' as $$
  select btrim(regexp_replace(lower(regexp_replace(
    normalize(replace(replace(replace(lower(coalesce(value,'')),'ø','o'),'æ','ae'),'å','a'), NFD),
    U&'[\0300-\036f]', '', 'g')), '[^a-z0-9]+',' ','g'));
$$;

create or replace function public.qa_home_summary_v1(seed_events jsonb default '[]'::jsonb)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  if jsonb_typeof(seed_events) is distinct from 'array' or jsonb_array_length(seed_events)>1000
    or pg_column_size(seed_events)>1048576 then
    raise exception 'Invalid seed event projection' using errcode='22023';
  end if;
  with
  review_stats as materialized (
    select r.place_id,count(*) review_count,round(avg(r.rating)::numeric,1) avg_rating
    from public.reviews r where r.rating>0 group by r.place_id
  ),
  venue_scores as materialized (
    select p.id,p.city,public.qa_city_slug(p.city) city_key,p.name,coalesce(r.review_count,0) review_count,coalesce(r.avg_rating,0) avg_rating,
      t.known_topics,t.text_depth,
      t.known_topics*10000 + least(t.text_depth,1600) + least(coalesce(r.review_count,0),100)*20
        + round(coalesce(r.avg_rating,0)*10) as feature_score
    from public.places p left join review_stats r on r.place_id=p.id
    cross join lateral (
      select count(*) filter(where length(clean)>=24) known_topics,
        coalesce(sum(length(clean)) filter(where length(clean)>=24),0) text_depth
      from (select left(btrim(regexp_replace(coalesce(p.venue_intel->>k.snake,p.venue_intel->>k.camel,''),'\s+',' ','g')),320) clean
        from (values ('queue_wait','queueWait'),('best_nights','bestNights'),('crowd_mix','crowdMix'),
          ('dress_code','dressCode'),('staff_inclusivity','staffInclusivity')) k(snake,camel)) topics
    ) t
    where nullif(btrim(p.name),'') is not null and nullif(btrim(p.city),'') is not null
      and lower(btrim(coalesce(p.seo_quality_status,''))) not in ('draft','hold','rejected','blocked','not_published')
  ),
  local_venues as (
    select v.*,row_number() over(partition by city_key
      order by review_count*100+avg_rating*10 desc,name,id) position from venue_scores v
  ),
  db_events as materialized (
    select e.id::text id,e.name,e.city,left(coalesce(e.start_date::text,e.date),10) date,
      left(coalesce(e.end_date::text,e.start_date::text,e.date),10) end_date,e.event_status
    from public.events e
    where nullif(btrim(e.name),'') is not null and nullif(btrim(e.city),'') is not null
      and lower(btrim(coalesce(e.seo_quality_status,''))) not in ('draft','hold','rejected','blocked','not_published')
  ),
  seed_candidates as (
    select s.* from jsonb_to_recordset(seed_events) as s(id text,name text,city text,date text,end_date text,event_status text)
    where not exists(select 1 from db_events d where d.id=s.id or (
      public.qa_home_seed_key_v1(d.city)=public.qa_home_seed_key_v1(s.city)
      and public.qa_home_seed_key_v1(d.name)=public.qa_home_seed_key_v1(s.name)))
  ),
  all_events as (
    select * from db_events
    union all select * from seed_candidates
    union all select 'global-'||g.id::text,g.name,'Global',
      left(coalesce(g.start_date::text,g.date::text),10),left(coalesce(g.end_date::text,g.start_date::text,g.date::text),10),g.event_status
      from public.global_events g
  ),
  upcoming as materialized (
    select *,public.qa_city_slug(city) city_key from all_events where nullif(btrim(name),'') is not null
      and date ~ '^\d{4}-\d{2}-\d{2}$' and end_date ~ '^\d{4}-\d{2}-\d{2}$' and end_date>=current_date::text
      and lower(replace(replace(coalesce(event_status,'scheduled'),'-','_'),' ','_'))
        not in ('cancelled','canceled','postponed','date_tba','tba','to_be_announced')
  ),
  ranked_events as (
    select u.*,row_number() over(partition by city_key order by date,id) position from upcoming u
  ),
  ranked_news as materialized (
    select n.*,public.qa_city_slug((regexp_split_to_array(coalesce(n.city,'Global'),'\s+[–—-]\s+|,'))[1]) city_key,
      row_number() over(order by n.created_at desc,n.date desc,n.id desc) overall,
      row_number() over(partition by public.qa_city_slug((regexp_split_to_array(coalesce(n.city,'Global'),'\s+[–—-]\s+|,'))[1])
        order by n.created_at desc,n.date desc,n.id desc) position
    from public.qa_world_news n where nullif(btrim(n.title),'') is not null
  ),
  city_keys as (
    select city_key city from venue_scores
    union select city_key from upcoming
    union select city_key from ranked_news
  )
  select jsonb_build_object(
    'localUpdates',coalesce((select jsonb_object_agg(c.city,jsonb_build_object(
      'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'city',e.city,'date',e.date,
        'end_date',e.end_date,'event_status',e.event_status) order by e.date,e.id)
        from ranked_events e where e.city_key=c.city and e.position<=2),'[]'::jsonb),
      'venue',(select jsonb_build_object('id',v.id,'name',v.name,'city',v.city,'type',p.type) from local_venues v
        join public.places p on p.id=v.id where v.city_key=c.city and v.position=1),
      'news',(select to_jsonb(n)-array['created_by','position','overall','city_key'] from ranked_news n where n.city_key=c.city and n.position=1),
      'venueCount',(select count(*) from venue_scores v where v.city_key=c.city),
      'eventCount',(select count(*) from upcoming e where e.city_key=c.city)
    )) from city_keys c),'{}'::jsonb),
    'featuredCandidates',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'city',p.city,'type',p.type,
      'vibe',p.vibe,'description',p.description,'location',p.location,'venue_intel',p.venue_intel,
      'review_count',f.review_count,'avg_rating',f.avg_rating)) from
      (select * from venue_scores where known_topics>=3 order by feature_score desc,name,id limit 16) f
      join public.places p on p.id=f.id),'[]'::jsonb),
    'worldNews',coalesce((select jsonb_agg(to_jsonb(n)-array['created_by','position','overall','city_key'] order by n.overall)
      from ranked_news n where n.overall<=3 or (n.city_key='global' and n.position=1)),'[]'::jsonb),
    'citySignals',coalesce((select jsonb_agg(to_jsonb(s)) from (select city,count(*) count,sum(review_count) reviews
      from venue_scores group by city order by sum(review_count) desc,city limit 3) s),'[]'::jsonb),
    'eventCount',(select count(*) from upcoming)
  ) into result;
  return result;
end $$;

revoke all on function public.qa_atlas_inventory_counts_v1(),public.qa_home_seed_key_v1(text),public.qa_home_summary_v1(jsonb) from public;
grant execute on function public.qa_atlas_inventory_counts_v1(),public.qa_home_seed_key_v1(text),public.qa_home_summary_v1(jsonb) to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
