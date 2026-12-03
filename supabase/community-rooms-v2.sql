-- Member-only city/event rooms with discussions, subscriptions and reliable history.
begin;
lock table public.community_topics,public.community_messages in share row exclusive mode;
create temporary table qa_rooms_v2_preservation on commit drop as select
  (select md5(coalesce(string_agg(md5(jsonb_build_array(id,name,mood,description,author,created_at,user_id,created_by_email)::text),',' order by id),'')) from public.community_topics) topic_fingerprint,
  (select md5(coalesce(string_agg(md5(jsonb_build_array(id,topic_id,author,text,created_at,user_id)::text),',' order by id),'')) from public.community_messages) message_fingerprint;
alter table public.community_topics
  add column if not exists room_kind text not null default 'city',
  add column if not exists city text,
  add column if not exists event_id bigint references public.events(id) on delete set null,
  add column if not exists closed boolean not null default false;
create unique index if not exists qa_rooms_city_unique on public.community_topics(lower(trim(city))) where room_kind='city' and nullif(trim(city),'') is not null;
create unique index if not exists qa_rooms_event_unique on public.community_topics(event_id) where event_id is not null;
create table if not exists public.qa_room_threads(
  id uuid primary key default gen_random_uuid(), room_id uuid not null references public.community_topics(id) on delete cascade,
  title text not null check(length(trim(title)) between 1 and 140), user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), pinned boolean not null default false, client_key uuid
);
create unique index if not exists qa_room_thread_client_key on public.qa_room_threads(user_id,client_key) where client_key is not null;
create index if not exists qa_room_threads_room on public.qa_room_threads(room_id,created_at desc,id desc);
create unique index if not exists qa_room_single_pin on public.qa_room_threads(room_id) where pinned;
alter table public.community_messages
  add column if not exists thread_id uuid references public.qa_room_threads(id) on delete cascade,
  add column if not exists reply_to uuid references public.community_messages(id) on delete set null,
  add column if not exists client_key uuid;
create unique index if not exists qa_room_message_client_key on public.community_messages(user_id,client_key) where client_key is not null;
create index if not exists qa_room_messages_cursor on public.community_messages(thread_id,created_at desc,id desc);
insert into public.qa_room_threads(room_id,title,user_id,created_at)
  select t.id,left(coalesce(nullif(trim(t.name),''),'Conversation'),140),t.user_id,coalesce(t.created_at,now())
  from public.community_topics t where not exists(select 1 from public.qa_room_threads d where d.room_id=t.id)
    and exists(select 1 from public.community_messages m where m.topic_id=t.id and m.thread_id is null);
update public.community_messages m set thread_id=(select d.id from public.qa_room_threads d where d.room_id=m.topic_id order by d.created_at,d.id limit 1) where m.thread_id is null;
create table if not exists public.qa_room_members(
  user_id uuid not null references auth.users(id) on delete cascade,room_id uuid not null references public.community_topics(id) on delete cascade,
  muted boolean not null default false,created_at timestamptz not null default now(),primary key(user_id,room_id)
);
create table if not exists public.qa_room_reads(
  user_id uuid not null references auth.users(id) on delete cascade,thread_id uuid not null references public.qa_room_threads(id) on delete cascade,
  last_read_at timestamptz not null,last_read_id uuid not null,primary key(user_id,thread_id)
);
alter table public.qa_room_threads enable row level security;
alter table public.qa_room_members enable row level security;
alter table public.qa_room_reads enable row level security;
alter table public.community_topics enable row level security;
alter table public.community_messages enable row level security;
revoke all on public.qa_room_threads,public.qa_room_members,public.qa_room_reads from public,anon,authenticated;
-- Old direct writes cannot bypass new room, thread, author or archive checks.
revoke insert,update,delete on public.community_topics,public.community_messages from public,anon,authenticated;
revoke select on public.community_topics,public.community_messages from public,anon;

create or replace function public.qa_rooms_author_visible(uid uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and public.qa_privacy_eligible(auth.uid())
    and not exists(select 1 from public.qa_member_privacy p where p.user_id=uid and p.deletion_requested_at is not null)
    and (uid is null or not public.qa_privacy_blocked(auth.uid(),uid));
$$;
create or replace function public.qa_rooms_content_visible(kind text,target uuid)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare hidden boolean;
begin
  if auth.uid() is null or not public.qa_privacy_eligible(auth.uid()) then return false; end if;
  if to_regclass('public.qa_blocked_items') is null then return true; end if;
  execute 'select exists(select 1 from public.qa_blocked_items where target_type=$1 and target_id::text=$2)' into hidden using kind,target::text;
  return not hidden;
end;
$$;
create or replace function public.qa_rooms_access(room uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.community_topics t where t.id=room and public.qa_rooms_author_visible(t.user_id) and public.qa_rooms_content_visible('community-topic',t.id));
$$;
create or replace function public.qa_rooms_manager(room uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select public.qa_rooms_access(room) and exists(select 1 from public.community_topics t where t.id=room and
    (public.qa_is_admin() or t.user_id=auth.uid() or exists(select 1 from public.qa_ambassador_assignments a
      where a.user_id=auth.uid() and a.role='city' and a.city=t.city and a.status='active'
        and a.starts_at<=now() and (a.ends_at is null or a.ends_at>now()))));
$$;
create or replace function public.qa_rooms_closed(room uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select t.closed or (t.room_kind='event' and (e.id is null
    or coalesce(e.end_date,e.start_date)<current_date-7 or coalesce(e.event_status,'scheduled') in ('cancelled','canceled','postponed')
    or e.seo_indexable is false or coalesce(e.seo_quality_status,'') in ('draft','hold','rejected','blocked','not_published')))
    from public.community_topics t left join public.events e on e.id=t.event_id where t.id=room),true);
$$;
create or replace function public.qa_rooms_summary(room uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',t.id,'name',t.name,'description',t.description,'created_at',t.created_at,'kind',t.room_kind,'city',coalesce(t.city,''),
    'event_id',t.event_id,'event_name',case when e.seo_indexable is distinct from false and coalesce(e.seo_quality_status,'') not in ('draft','hold','rejected','blocked','not_published') then e.name else null end,
    'closed',public.qa_rooms_closed(t.id),'can_reopen',t.room_kind<>'event' or coalesce(e.id is not null and coalesce(e.end_date,e.start_date)>=current_date-7
      and coalesce(e.event_status,'scheduled') not in ('cancelled','canceled','postponed') and e.seo_indexable is distinct from false
      and coalesce(e.seo_quality_status,'') not in ('draft','hold','rejected','blocked','not_published'),false),
    'following',s.user_id is not null,'muted',coalesce(s.muted,false),
    'thread_count',(select count(*) from public.qa_room_threads d where d.room_id=t.id and public.qa_rooms_author_visible(d.user_id)),
    'message_count',(select count(*) from public.community_messages m join public.qa_room_threads d on d.id=m.thread_id
      where d.room_id=t.id and public.qa_rooms_author_visible(d.user_id) and (public.qa_rooms_author_visible(m.user_id) and public.qa_rooms_content_visible('community-message',m.id))),
    'participant_count',(select count(distinct m.user_id) from public.community_messages m join public.qa_room_threads d on d.id=m.thread_id
      where d.room_id=t.id and public.qa_rooms_author_visible(d.user_id) and (public.qa_rooms_author_visible(m.user_id) and public.qa_rooms_content_visible('community-message',m.id))),
    'latest_at',coalesce((select max(m.created_at) from public.community_messages m join public.qa_room_threads d on d.id=m.thread_id
      where d.room_id=t.id and public.qa_rooms_author_visible(d.user_id) and (public.qa_rooms_author_visible(m.user_id) and public.qa_rooms_content_visible('community-message',m.id))),t.created_at),
    'unread_count',case when s.user_id is null then 0 else (select count(*) from public.community_messages m
      join public.qa_room_threads d on d.id=m.thread_id left join public.qa_room_reads r on r.thread_id=d.id and r.user_id=auth.uid()
      where d.room_id=t.id and m.user_id is distinct from auth.uid() and m.created_at>=s.created_at
        and (m.created_at,m.id)>(coalesce(r.last_read_at,s.created_at),coalesce(r.last_read_id,'00000000-0000-0000-0000-000000000000'::uuid))
        and public.qa_rooms_author_visible(d.user_id) and (public.qa_rooms_author_visible(m.user_id) and public.qa_rooms_content_visible('community-message',m.id))) end)
  from public.community_topics t left join public.events e on e.id=t.event_id
  left join public.qa_room_members s on s.room_id=t.id and s.user_id=auth.uid()
  where t.id=room and public.qa_rooms_access(t.id);
$$;
-- Protect legacy member-only Home previews, including author blocking.
drop policy if exists qa_rooms_member_topics on public.community_topics;
create policy qa_rooms_member_topics on public.community_topics as restrictive for select to authenticated using(public.qa_rooms_author_visible(user_id));
drop policy if exists qa_rooms_member_messages on public.community_messages;
create policy qa_rooms_member_messages on public.community_messages as restrictive for select to authenticated
  using(public.qa_rooms_author_visible(user_id) and public.qa_rooms_access(topic_id));

create or replace function public.qa_rooms(action text,payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid(); rid uuid; tid uuid; mid uuid; parent uuid; request_key uuid;
  item public.community_topics; discussion public.qa_room_threads; event_row public.events;
  existing_message public.community_messages; rows_json jsonb; result jsonb; n integer;
  cursor_at timestamptz; cursor_id uuid; title_text text; body_text text; city_key text; room_type text;
begin
  if uid is null or not public.qa_privacy_eligible(uid) or not public.qa_social_profile_complete(uid) then raise exception 'profile_required'; end if;
  if payload is null or jsonb_typeof(payload)<>'object' then raise exception 'invalid_payload'; end if;
  if action not in ('list','room','messages','permissions','events','follow','read','create_room','create_thread','send','pin','close') or action is null then raise exception 'invalid_action'; end if;
  rid:=nullif(payload->>'room_id','')::uuid; tid:=nullif(payload->>'thread_id','')::uuid;
  n:=coalesce((payload->>'offset')::integer,0);
  if n<0 or n>5000 or length(coalesce(payload->>'search',''))>100 or length(coalesce(payload->>'city',''))>80 then raise exception 'invalid_search'; end if;
  if action in ('list','room','messages','events') then perform public.qa_privacy_budget('room_read',180); end if;
  if action='permissions' then
    return jsonb_build_object('is_admin',public.qa_is_admin(),'can_host_city',true,
      'host_cities',coalesce((select jsonb_agg(distinct a.city) from public.qa_ambassador_assignments a where a.user_id=uid and a.role='city' and a.status='active' and a.starts_at<=now() and (a.ends_at is null or a.ends_at>now())),'[]'::jsonb));
  elsif action='list' then
    if coalesce(payload->>'filter','all') not in ('all','mine','event','city') then raise exception 'invalid_search'; end if;
    select coalesce(jsonb_agg(q.data order by q.latest desc,q.id),'[]'::jsonb) into rows_json from (
      select t.id,public.qa_rooms_summary(t.id) data,(public.qa_rooms_summary(t.id)->>'latest_at')::timestamptz latest from public.community_topics t
      where public.qa_rooms_access(t.id) and (coalesce(payload->>'city','')='' or lower(t.city)=lower(payload->>'city'))
        and (coalesce(payload->>'search','')='' or position(lower(payload->>'search') in lower(coalesce(t.name,'')||' '||coalesce(t.description,'')||' '||coalesce(t.city,'')))>0
          or exists(select 1 from public.qa_room_threads d where d.room_id=t.id and public.qa_rooms_author_visible(d.user_id)
            and position(lower(payload->>'search') in lower(d.title))>0))
        and (coalesce(payload->>'filter','all')='all' or (payload->>'filter' in ('event','city') and t.room_kind=payload->>'filter')
          or (payload->>'filter'='mine' and (exists(select 1 from public.qa_room_members s where s.room_id=t.id and s.user_id=uid)
            or exists(select 1 from public.community_messages m where m.topic_id=t.id and m.user_id=uid))))
      order by latest desc,t.id limit 51 offset n) q;
    select jsonb_build_object('rooms',coalesce(jsonb_agg(e.value order by e.ord) filter(where e.ord<=50),'[]'::jsonb),'has_more',jsonb_array_length(rows_json)>50) into result from jsonb_array_elements(rows_json) with ordinality e(value,ord);
    return result || jsonb_build_object('cities',coalesce((select jsonb_agg(q.city order by q.city) from
      (select distinct t.city from public.community_topics t where public.qa_rooms_access(t.id) and nullif(trim(t.city),'') is not null) q),'[]'::jsonb));
  elsif action='events' then
    return jsonb_build_object('events',coalesce((select jsonb_agg(q) from (select e.id,e.name,e.city,e.start_date,e.end_date from public.events e
      where e.seo_indexable is distinct from false and coalesce(e.seo_quality_status,'') not in ('draft','hold','rejected','blocked','not_published')
        and coalesce(e.event_status,'scheduled') not in ('cancelled','canceled','postponed') and coalesce(e.end_date,e.start_date)>=current_date
        and (coalesce(payload->>'city','')='' or e.city=payload->>'city')
        and (coalesce(payload->>'search','')='' or position(lower(payload->>'search') in lower(e.name))>0)
      order by e.start_date,e.id limit 50) q),'[]'::jsonb));
  elsif action='create_room' then
    room_type:=payload->>'kind'; city_key:=lower(trim(payload->>'city'));
    title_text:=trim(payload->>'name'); body_text:=trim(payload->>'description');
    if room_type is null or room_type not in ('city','event') then raise exception 'invalid_room'; end if;
    if room_type='event' then
      select * into event_row from public.events e where e.id=(payload->>'event_id')::bigint
        and e.seo_indexable is distinct from false and coalesce(e.seo_quality_status,'') not in ('draft','hold','rejected','blocked','not_published')
        and coalesce(e.event_status,'scheduled') not in ('cancelled','canceled','postponed') and coalesce(e.end_date,e.start_date)>=current_date;
      if event_row.id is null then raise exception 'invalid_event'; end if;
      city_key:=event_row.city; title_text:=left(event_row.name,100);
      perform pg_advisory_xact_lock(hashtextextended('room-event:'||event_row.id,0));
      select t.id into rid from public.community_topics t where t.event_id=event_row.id;
    else
      if city_key is null or length(city_key) not between 1 and 80 then raise exception 'invalid_city'; end if;
      perform pg_advisory_xact_lock(hashtextextended('room-city:'||city_key,0));
      select t.id into rid from public.community_topics t where t.room_kind='city' and lower(trim(t.city))=city_key;
    end if;
    if rid is not null then
      if not public.qa_rooms_access(rid) then raise exception 'unavailable'; end if;
      return jsonb_build_object('room_id',rid,'existing',true);
    end if;
    if title_text is null or length(title_text) not between 1 and 100 or body_text is null or length(body_text) not between 1 and 500 then raise exception 'invalid_room'; end if;
    perform public.qa_privacy_budget('room_create',10);
    insert into public.community_topics(name,mood,description,user_id,author,room_kind,city,event_id)
      values(title_text,case when room_type='event' then 'Event meetup' else 'City question' end,body_text,uid,
        coalesce((select p.alias from public.qa_member_privacy p where p.user_id=uid),'Member'),room_type,city_key,event_row.id) returning id into rid;
    return jsonb_build_object('room_id',rid,'existing',false);
  end if;
  if action='read' then
    select * into discussion from public.qa_room_threads d where d.id=tid and public.qa_rooms_author_visible(d.user_id);
    rid:=discussion.room_id;
  end if;
  if not public.qa_rooms_access(rid) then raise exception 'unavailable'; end if;
  if action in ('create_thread','send','pin','close') then
    select * into item from public.community_topics t where t.id=rid for update;
  else
    select * into item from public.community_topics t where t.id=rid;
  end if;
  if action='room' then
    select coalesce(jsonb_agg(q.data order by q.pinned desc,q.latest desc,q.id),'[]'::jsonb) into rows_json from (
      select d.id,d.pinned,coalesce((select max(m.created_at) from public.community_messages m where m.thread_id=d.id and (public.qa_rooms_author_visible(m.user_id) and public.qa_rooms_content_visible('community-message',m.id))),d.created_at) latest,
        jsonb_build_object('id',d.id,'title',d.title,'author_id',d.user_id,'alias',coalesce((select p.alias from public.qa_member_privacy p where p.user_id=d.user_id),'Member'),
          'created_at',d.created_at,'last_activity',coalesce((select max(m.created_at) from public.community_messages m where m.thread_id=d.id and (public.qa_rooms_author_visible(m.user_id) and public.qa_rooms_content_visible('community-message',m.id))),d.created_at),
          'message_count',(select count(*) from public.community_messages m where m.thread_id=d.id and (public.qa_rooms_author_visible(m.user_id) and public.qa_rooms_content_visible('community-message',m.id))),'pinned',d.pinned) data
      from public.qa_room_threads d where d.room_id=rid and public.qa_rooms_author_visible(d.user_id)
      order by d.pinned desc,latest desc,d.id limit 51 offset n) q;
    select jsonb_build_object('room',public.qa_rooms_summary(rid),'threads',coalesce(jsonb_agg(e.value order by e.ord) filter(where e.ord<=50),'[]'::jsonb),'has_more',jsonb_array_length(rows_json)>50,'can_manage',public.qa_rooms_manager(rid)) into result from jsonb_array_elements(rows_json) with ordinality e(value,ord);
    return result;
  elsif action='follow' then
    if coalesce((payload->>'following')::boolean,false) then
      insert into public.qa_room_members(user_id,room_id,muted) values(uid,rid,coalesce((payload->>'muted')::boolean,false))
        on conflict(user_id,room_id) do update set muted=excluded.muted;
      return jsonb_build_object('following',true,'muted',coalesce((payload->>'muted')::boolean,false));
    else
      delete from public.qa_room_members s where s.user_id=uid and s.room_id=rid;
      return jsonb_build_object('following',false,'muted',false);
    end if;
  elsif action='close' then
    if not public.qa_rooms_manager(rid) then raise exception 'host_required'; end if;
    update public.community_topics set closed=coalesce((payload->>'closed')::boolean,true) where id=rid;
    return '{}'::jsonb;
  end if;
  if action in ('create_thread','send') then
    if public.qa_rooms_closed(rid) then raise exception 'room_closed'; end if;
    body_text:=trim(payload->>'text'); title_text:=trim(payload->>'title');
    if body_text is null or length(body_text) not between 1 and 4000 then raise exception 'invalid_message'; end if;
    request_key:=nullif(payload->>'request_id','')::uuid;
    if request_key is not null then perform pg_advisory_xact_lock(hashtextextended(uid::text||request_key::text,0)); end if;
    if action='create_thread' then
      if title_text is null or length(title_text) not between 1 and 140 then raise exception 'invalid_title'; end if;
      if request_key is not null then
        select * into discussion from public.qa_room_threads d where d.user_id=uid and d.client_key=request_key;
        if discussion.id is not null then
          if discussion.room_id<>rid or discussion.title<>title_text or not exists(select 1 from public.community_messages m where m.thread_id=discussion.id and m.client_key=request_key and m.text=body_text) then raise exception 'invalid_retry'; end if;
          return jsonb_build_object('thread_id',discussion.id);
        end if;
      end if;
      perform public.qa_privacy_budget('room_thread',20);
      insert into public.qa_room_threads(room_id,title,user_id,client_key) values(rid,title_text,uid,request_key) returning id into tid;
    end if;
  end if;
  select * into discussion from public.qa_room_threads d where d.id=tid and d.room_id=rid and public.qa_rooms_author_visible(d.user_id);
  if discussion.id is null then raise exception 'unavailable'; end if;
  if action='messages' then
    cursor_at:=nullif(payload->>'before_at','')::timestamptz; cursor_id:=nullif(payload->>'before_id','')::uuid;
    if (cursor_at is null)<>(cursor_id is null) then raise exception 'invalid_cursor'; end if;
    select coalesce(jsonb_agg(q.data order by q.created_at desc,q.id desc),'[]'::jsonb) into rows_json from (
      select m.id,m.created_at,jsonb_build_object('id',m.id,'user_id',m.user_id,'alias',coalesce(nullif(p.alias,''),'Member'),'text',m.text,'created_at',m.created_at,'reply_to',
        case when public.qa_rooms_author_visible(parent_message.user_id) then m.reply_to else null end,
        'ambassador_roles',coalesce((select jsonb_agg(distinct a.role) from public.qa_ambassador_assignments a where a.user_id=m.user_id and a.status='active' and a.starts_at<=now() and (a.ends_at is null or a.ends_at>now())),'[]'::jsonb)) data
      from public.community_messages m left join public.qa_member_privacy p on p.user_id=m.user_id
      left join public.community_messages parent_message on parent_message.id=m.reply_to
      where m.thread_id=tid and (public.qa_rooms_author_visible(m.user_id) and public.qa_rooms_content_visible('community-message',m.id)) and (cursor_at is null or (m.created_at,m.id)<(cursor_at,cursor_id))
      order by m.created_at desc,m.id desc limit 51) q;
    select jsonb_build_object('messages',coalesce(jsonb_agg(e.value order by e.ord desc) filter(where e.ord<=50),'[]'::jsonb),'has_more',jsonb_array_length(rows_json)>50) into result from jsonb_array_elements(rows_json) with ordinality e(value,ord);
    return result;
  elsif action='read' then
    cursor_at:=(payload->>'through_at')::timestamptz; cursor_id:=(payload->>'through_id')::uuid;
    if not exists(select 1 from public.community_messages m where m.id=cursor_id and m.thread_id=tid and m.created_at=cursor_at and (public.qa_rooms_author_visible(m.user_id) and public.qa_rooms_content_visible('community-message',m.id))) then raise exception 'invalid_cursor'; end if;
    insert into public.qa_room_reads(user_id,thread_id,last_read_at,last_read_id) values(uid,tid,cursor_at,cursor_id)
      on conflict(user_id,thread_id) do update set last_read_at=excluded.last_read_at,last_read_id=excluded.last_read_id
      where (qa_room_reads.last_read_at,qa_room_reads.last_read_id)<(excluded.last_read_at,excluded.last_read_id);
    return '{}'::jsonb;
  elsif action='pin' then
    if not public.qa_rooms_manager(rid) then raise exception 'host_required'; end if;
    perform pg_advisory_xact_lock(hashtextextended('room-pin:'||rid,0));
    if coalesce((payload->>'pinned')::boolean,true) then
      update public.qa_room_threads set pinned=false where room_id=rid and pinned;
    end if;
    update public.qa_room_threads set pinned=coalesce((payload->>'pinned')::boolean,true) where id=tid;
    return '{}'::jsonb;
  elsif action in ('send','create_thread') then
    parent:=nullif(payload->>'reply_to','')::uuid;
    if parent is not null and not exists(select 1 from public.community_messages m where m.id=parent and m.thread_id=tid and (public.qa_rooms_author_visible(m.user_id) and public.qa_rooms_content_visible('community-message',m.id))) then raise exception 'invalid_reply'; end if;
    if request_key is not null then
      select * into existing_message from public.community_messages m where m.user_id=uid and m.client_key=request_key;
      if existing_message.id is not null then
        if existing_message.thread_id<>tid or existing_message.text<>body_text or existing_message.reply_to is distinct from parent then raise exception 'invalid_retry'; end if;
        return jsonb_build_object('message_id',existing_message.id);
      end if;
    end if;
    perform public.qa_privacy_budget('room_message',120);
    insert into public.community_messages(topic_id,thread_id,user_id,author,text,reply_to,client_key)
      values(rid,tid,uid,coalesce((select p.alias from public.qa_member_privacy p where p.user_id=uid),'Member'),body_text,parent,request_key) returning id into mid;
    return case when action='create_thread' then jsonb_build_object('thread_id',tid) else jsonb_build_object('message_id',mid) end;
  end if;
  raise exception 'invalid_action';
end;
$$;
do $$ declare signature text; begin
  foreach signature in array array['public.qa_rooms_author_visible(uuid)','public.qa_rooms_content_visible(text,uuid)','public.qa_rooms_access(uuid)','public.qa_rooms_manager(uuid)','public.qa_rooms_closed(uuid)','public.qa_rooms_summary(uuid)','public.qa_rooms(text,jsonb)'] loop
    execute 'revoke execute on function '||signature||' from public,anon';
    execute 'grant execute on function '||signature||' to authenticated';
  end loop;
end $$;
notify pgrst,'reload schema';
do $$ begin
  if exists(select 1 from qa_rooms_v2_preservation b where
    b.topic_fingerprint<>(select md5(coalesce(string_agg(md5(jsonb_build_array(id,name,mood,description,author,created_at,user_id,created_by_email)::text),',' order by id),'')) from public.community_topics)
    or b.message_fingerprint<>(select md5(coalesce(string_agg(md5(jsonb_build_array(id,topic_id,author,text,created_at,user_id)::text),',' order by id),'')) from public.community_messages))
  then raise exception 'legacy_content_changed'; end if;
end $$;
commit;
