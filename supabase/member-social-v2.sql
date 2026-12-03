-- QueerAtlas member profiles, People, friendships and message requests.
-- Apply after member-directory-friends-v1.sql and admin-direct-messaging-v1.sql.
begin;

alter table public.qa_member_privacy
  add column if not exists interests text[] not null default '{}',
  add column if not exists share_bio boolean not null default false,
  add column if not exists share_interests boolean not null default false,
  add column if not exists share_email boolean not null default false,
  add column if not exists social_version integer not null default 0;

-- Existing choices remain intact. Newly created profiles start with the choices
-- explained in the mandatory editor. Publication begins only after v2 completion.
alter table public.qa_member_privacy
  alter column share_bio set default true,
  alter column share_interests set default true,
  alter column share_city set default true,
  alter column share_pronouns set default true,
  alter column share_avatar set default true;
alter table public.qa_member_privacy drop constraint if exists qa_member_privacy_bio_check;
alter table public.qa_member_privacy add constraint qa_member_privacy_bio_check check(length(bio) <= 500);

create table if not exists public.qa_member_message_requests (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references auth.users(id) on delete cascade,
  recipient uuid not null references auth.users(id) on delete cascade,
  state text not null default 'pending' check(state in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(sender <> recipient)
);
create unique index if not exists qa_member_message_requests_pair
  on public.qa_member_message_requests(least(sender,recipient),greatest(sender,recipient));
create index if not exists qa_member_message_requests_recipient
  on public.qa_member_message_requests(recipient,state,created_at desc);
alter table public.qa_member_message_requests enable row level security;
revoke all on public.qa_member_message_requests from public,anon,authenticated;

create or replace function public.qa_social_interests_valid(items text[])
returns boolean language sql immutable set search_path='' as $$
  select coalesce(cardinality(items) between 1 and 8,false)
    and not exists(select 1 from unnest(items) item
      where item is null or length(trim(item)) not between 1 and 40 or item ~ '[[:cntrl:]]');
$$;

create or replace function public.qa_social_profile_complete(uid uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.qa_member_privacy p
    where p.user_id=uid and p.social_version >= 2 and p.joined_at is not null
      and p.adult_confirmed_at is not null and p.rules_version >= 1
      and p.deletion_requested_at is null
      and length(trim(p.alias)) between 2 and 40 and p.alias !~ '[@[:cntrl:]]'
      and length(trim(p.bio)) between 1 and 500
      and length(trim(p.discovery_city)) between 1 and 80
      and length(trim(p.shared_pronouns)) between 1 and 40
      and public.qa_social_interests_valid(p.interests));
$$;

create or replace function public.qa_privacy_can_view(target uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (
    target=auth.uid() or (
      public.qa_privacy_eligible(auth.uid()) and public.qa_privacy_eligible(target)
      and public.qa_social_profile_complete(auth.uid()) and public.qa_social_profile_complete(target)
      and not public.qa_privacy_blocked(auth.uid(),target)));
$$;

create or replace function public.qa_social_relationship(target uuid)
returns text language sql stable security definer set search_path='' as $$
  select coalesce((select case
    when c.state='accepted' then 'friend'
    when c.state='pending' and c.requester=auth.uid() then 'pending_sent'
    when c.state='pending' then 'pending_received'
    else 'none' end
    from public.qa_member_contacts c
    where least(c.requester,c.recipient)=least(auth.uid(),target)
      and greatest(c.requester,c.recipient)=greatest(auth.uid(),target)), 'none');
$$;

create or replace function public.qa_social_message_status(target uuid)
returns text language sql stable security definer set search_path='' as $$
  select case when public.qa_privacy_contacts(auth.uid(),target) then 'accepted' else
    coalesce((select case
      when r.state='pending' and r.sender=auth.uid() then 'pending_sent'
      when r.state='pending' then 'pending_received'
      else r.state end
      from public.qa_member_message_requests r
      where least(r.sender,r.recipient)=least(auth.uid(),target)
        and greatest(r.sender,r.recipient)=greatest(auth.uid(),target)), 'none') end;
$$;

create or replace function public.qa_privacy_profile(target uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'user_id',p.user_id,'alias',p.alias,
    'bio',case when p.share_bio then p.bio else '' end,
    'discovery_city',case when p.share_city then p.discovery_city else '' end,
    'shared_pronouns',case when p.share_pronouns then p.shared_pronouns else '' end,
    'interests',case when p.share_interests then to_jsonb(p.interests) else '[]'::jsonb end,
    'email',case when p.share_email then coalesce(u.email,'') else '' end,
    'avatar_path',coalesce(mp.avatar_path,''),
    'contact',public.qa_privacy_contacts(auth.uid(),p.user_id),
    'relationship',public.qa_social_relationship(p.user_id),
    'message_status',public.qa_social_message_status(p.user_id),
    'ambassador_roles',coalesce((select jsonb_agg(distinct a.role)
      from public.qa_ambassador_assignments a where a.user_id=p.user_id and a.status='active'
        and a.starts_at <= now() and (a.ends_at is null or a.ends_at>now())), '[]'::jsonb)
  )
  from public.qa_member_privacy p
  join auth.users u on u.id=p.user_id
  left join public.member_profiles mp on mp.user_id=p.user_id
  where p.user_id=target and public.qa_privacy_can_view(target)
    and p.deletion_requested_at is null;
$$;

create or replace function public.qa_privacy_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare profile public.qa_member_privacy;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into public.qa_member_privacy(user_id) values(auth.uid()) on conflict do nothing;
  select * into profile from public.qa_member_privacy where user_id=auth.uid();
  return jsonb_build_object(
    'version',2,'profile',to_jsonb(profile),
    'profile_complete',public.qa_social_profile_complete(auth.uid()),
    'eligible',public.qa_privacy_eligible(auth.uid()),
    'directory_open',coalesce((select directory_open from public.qa_privacy_rollout where id),false),
    'contacts',coalesce((select jsonb_agg(jsonb_build_object(
      'id',c.id,'user_id',other_user.id,
      'alias',coalesce(nullif(other.alias,''),'Member'),
      'incoming',c.recipient=auth.uid(),'state',c.state))
      from public.qa_member_contacts c
      join auth.users other_user on other_user.id=case when c.requester=auth.uid() then c.recipient else c.requester end
      left join public.qa_member_privacy other on other.user_id=other_user.id
      left join public.member_profiles mp on mp.user_id=other_user.id
      where auth.uid() in(c.requester,c.recipient) and c.state in('pending','accepted')
        and public.qa_privacy_eligible(other_user.id)
        and not public.qa_privacy_blocked(c.requester,c.recipient)), '[]'::jsonb),
    'message_requests',coalesce((select jsonb_agg(jsonb_build_object(
      'id',r.id,'user_id',other.user_id,'alias',other.alias,
      'incoming',r.recipient=auth.uid(),'state',r.state,'thread_id',t.id))
      from public.qa_member_message_requests r
      join public.qa_member_privacy other on other.user_id=case when r.sender=auth.uid() then r.recipient else r.sender end
      left join public.qa_dm_threads t on t.user_a=least(r.sender,r.recipient) and t.user_b=greatest(r.sender,r.recipient)
      where auth.uid() in(r.sender,r.recipient)
        and public.qa_privacy_eligible(other.user_id)
        and not public.qa_privacy_contacts(r.sender,r.recipient)
        and not public.qa_privacy_blocked(r.sender,r.recipient)), '[]'::jsonb),
    'blocks',coalesce((select jsonb_agg(target_id) from public.qa_member_blocks where owner_id=auth.uid()), '[]'::jsonb)
  );
end;
$$;

create or replace function public.qa_privacy_save(settings jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  current_profile public.qa_member_privacy;
  next_profile public.qa_member_privacy;
  new_interests text[];
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into public.qa_member_privacy(user_id) values(auth.uid()) on conflict do nothing;
  select * into current_profile from public.qa_member_privacy where user_id=auth.uid() for update;
  if current_profile.deletion_requested_at is not null then raise exception 'deletion_pending'; end if;
  if jsonb_typeof(coalesce(settings->'interests','[]'::jsonb)) <> 'array' then raise exception 'invalid_interests'; end if;
  select coalesce(array_agg(value order by ordinal), '{}') into new_interests
    from (select trim(value) as value,min(ordinal) as ordinal
      from jsonb_array_elements_text(coalesce(settings->'interests',to_jsonb(current_profile.interests))) with ordinality as i(value,ordinal)
      group by trim(value)) unique_interests;
  if cardinality(new_interests)>8 or exists(select 1 from unnest(new_interests) i where length(i)>40 or length(i)=0 or i ~ '[[:cntrl:]]') then raise exception 'invalid_interests'; end if;
  if length(trim(coalesce(settings->>'alias',current_profile.alias)))>40
    or coalesce(settings->>'alias',current_profile.alias) ~ '[@[:cntrl:]]' then raise exception 'invalid_alias'; end if;
  if length(coalesce(settings->>'bio',current_profile.bio))>500
    or length(coalesce(settings->>'discovery_city',current_profile.discovery_city))>80
    or length(coalesce(settings->>'shared_pronouns',current_profile.shared_pronouns))>40 then raise exception 'invalid_profile'; end if;
  update public.qa_member_privacy set
    alias=trim(coalesce(settings->>'alias',alias)),
    bio=trim(coalesce(settings->>'bio',bio)),
    discovery_city=trim(coalesce(settings->>'discovery_city',discovery_city)),
    shared_pronouns=trim(coalesce(settings->>'shared_pronouns',shared_pronouns)),
    interests=new_interests,
    share_bio=coalesce((settings->>'share_bio')::boolean,share_bio),
    share_city=coalesce((settings->>'share_city')::boolean,share_city),
    share_pronouns=coalesce((settings->>'share_pronouns')::boolean,share_pronouns),
    share_interests=coalesce((settings->>'share_interests')::boolean,share_interests),
    share_email=coalesce((settings->>'share_email')::boolean,share_email),
    directory_listed=true, share_avatar=true,
    audience=case when social_version>=2 then 'community' else audience end,
    updated_at=now()
  where user_id=auth.uid() returning * into next_profile;
  if current_profile.social_version>=2 and not public.qa_social_profile_complete(auth.uid()) then raise exception 'profile_required'; end if;
  -- Keep the owner's existing private profile view in sync. Public projection
  -- always reads the explicit social fields and never these legacy defaults.
  insert into public.member_profiles(user_id,display_name,about,pronouns,home_city)
    values(auth.uid(),next_profile.alias,next_profile.bio,next_profile.shared_pronouns,next_profile.discovery_city)
    on conflict(user_id) do update set display_name=excluded.display_name,about=excluded.about,
      pronouns=excluded.pronouns,home_city=excluded.home_city,updated_at=now();
  return public.qa_privacy_state();
end;
$$;

create or replace function public.qa_privacy_join(adult_confirmed boolean,rules_accepted boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or adult_confirmed is not true or rules_accepted is not true then raise exception 'consent_required'; end if;
  if not public.qa_privacy_eligible(auth.uid()) then raise exception 'confirmed_email_required'; end if;
  update public.qa_member_privacy set social_version=2,adult_confirmed_at=coalesce(adult_confirmed_at,now()),
    rules_version=greatest(rules_version,2),joined_at=coalesce(joined_at,now()),
    directory_listed=true,share_avatar=true,audience='community',published_at=now(),updated_at=now()
    where user_id=auth.uid() and deletion_requested_at is null;
  if not public.qa_social_profile_complete(auth.uid()) then raise exception 'profile_required'; end if;
  return public.qa_privacy_state();
end;
$$;

create or replace function public.qa_privacy_search(query_text text default '',city text default '',page integer default 0)
returns setof jsonb language plpgsql security definer set search_path='' as $$
begin
  if not public.qa_privacy_eligible(auth.uid()) or not public.qa_social_profile_complete(auth.uid()) then raise exception 'profile_required'; end if;
  if page<0 or page>49 or length(query_text)>80 or length(city)>80 then raise exception 'invalid_search'; end if;
  perform public.qa_privacy_budget('search',60);
  return query select public.qa_privacy_profile(p.user_id)
    from public.qa_member_privacy p where p.user_id<>auth.uid()
      and public.qa_privacy_can_view(p.user_id)
      and (trim(query_text)='' or position(lower(trim(query_text)) in lower(p.alias))>0)
      and (trim(city)='' or (p.share_city and lower(p.discovery_city)=lower(trim(city))))
    order by lower(p.alias),p.user_id limit 50 offset page*50;
end;
$$;

create or replace function public.qa_privacy_refresh(targets uuid[])
returns setof jsonb language plpgsql security definer set search_path='' as $$
begin
  if not public.qa_privacy_eligible(auth.uid()) or not public.qa_social_profile_complete(auth.uid())
    or coalesce(cardinality(targets),0)>250 then raise exception 'unavailable'; end if;
  return query select public.qa_privacy_profile(p.user_id) from public.qa_member_privacy p
    where p.user_id=any(targets) and p.user_id<>auth.uid() and public.qa_privacy_can_view(p.user_id)
    order by lower(p.alias),p.user_id;
end;
$$;

create or replace function public.qa_privacy_avatar_read(object_name text)
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (
    split_part(object_name,'/',1)=auth.uid()::text or exists(
      select 1 from public.member_profiles mp where mp.avatar_path=object_name
        and public.qa_privacy_can_view(mp.user_id)));
$$;

create or replace function public.qa_privacy_contact(target uuid,action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare existing public.qa_member_contacts;
begin
  if target is null or target=auth.uid() or not public.qa_privacy_can_view(target) then raise exception 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(auth.uid(),target)::text||greatest(auth.uid(),target)::text,0));
  if not public.qa_privacy_can_view(target) then raise exception 'unavailable'; end if;
  select * into existing from public.qa_member_contacts
    where least(requester,recipient)=least(auth.uid(),target) and greatest(requester,recipient)=greatest(auth.uid(),target) for update;
  if action='request' then
    if existing.state in ('pending','accepted') then return public.qa_privacy_state(); end if;
    perform public.qa_privacy_budget('contact',10);
    if existing.id is null then
      insert into public.qa_member_contacts(requester,recipient) values(auth.uid(),target);
    else
      update public.qa_member_contacts set requester=auth.uid(),recipient=target,state='pending',updated_at=now() where id=existing.id;
    end if;
  elsif action='accept' then
    if existing.recipient<>auth.uid() or existing.id is null then raise exception 'unavailable'; end if;
    update public.qa_member_contacts set state='accepted',updated_at=now() where id=existing.id and state='pending';
  elsif action='decline' then
    if existing.recipient<>auth.uid() or existing.id is null then raise exception 'unavailable'; end if;
    update public.qa_member_contacts set state='declined',updated_at=now() where id=existing.id and state='pending';
  elsif action='revoke' then
    update public.qa_member_contacts set state='revoked',updated_at=now() where id=existing.id;
  else raise exception 'invalid_action'; end if;
  return public.qa_privacy_state();
end;
$$;

create or replace function public.qa_privacy_block(target uuid,blocked boolean default true)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or target is null or target=auth.uid() then raise exception 'invalid_target'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(auth.uid(),target)::text||greatest(auth.uid(),target)::text,0));
  if blocked then
    insert into public.qa_member_blocks(owner_id,target_id) values(auth.uid(),target) on conflict do nothing;
    update public.qa_member_contacts set state='revoked',updated_at=now()
      where auth.uid() in(requester,recipient) and target in(requester,recipient);
    update public.qa_member_message_requests set state='declined',updated_at=now()
      where auth.uid() in(sender,recipient) and target in(sender,recipient);
  else
    delete from public.qa_member_blocks where owner_id=auth.uid() and target_id=target;
    update public.qa_dm_thread_state s set blocked=false where s.user_id=auth.uid()
      and exists(select 1 from public.qa_dm_threads t where t.id=s.thread_id
        and auth.uid() in(t.user_a,t.user_b) and target in(t.user_a,t.user_b));
  end if;
  return public.qa_privacy_state();
end;
$$;

-- This predicate grants conversation reading. Sending a pending introduction is
-- handled separately by qa_privacy_send so direct table writes cannot bypass it.
create or replace function public.qa_privacy_message_pair_allowed(a uuid,b uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select a is not null and b is not null and a<>b and not public.qa_privacy_blocked(a,b) and (
    (public.qa_is_admin_user(a) and public.qa_admin_message_member_active(b))
    or (public.qa_is_admin_user(b) and public.qa_admin_message_member_active(a))
    or (public.qa_privacy_eligible(a) and public.qa_privacy_eligible(b)
      and public.qa_social_profile_complete(a) and public.qa_social_profile_complete(b)
      and (public.qa_privacy_contacts(a,b) or exists(select 1 from public.qa_member_message_requests r
        where least(r.sender,r.recipient)=least(a,b) and greatest(r.sender,r.recipient)=greatest(a,b)
          and r.state in('pending','accepted')))));
$$;

create or replace function public.qa_can_open_dm(target_user_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select public.qa_privacy_message_pair_allowed(auth.uid(),target_user_id)
    and (public.qa_is_admin_user(auth.uid()) or public.qa_is_admin_user(target_user_id)
      or public.qa_privacy_contacts(auth.uid(),target_user_id)
      or exists(select 1 from public.qa_member_message_requests r
        where least(r.sender,r.recipient)=least(auth.uid(),target_user_id)
          and greatest(r.sender,r.recipient)=greatest(auth.uid(),target_user_id) and r.state='accepted'));
$$;

create or replace function public.qa_privacy_message_request(target uuid,action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare request public.qa_member_message_requests;
begin
  if target is null or target=auth.uid() or not public.qa_privacy_can_view(target) then raise exception 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(auth.uid(),target)::text||greatest(auth.uid(),target)::text,0));
  if not public.qa_privacy_can_view(target) then raise exception 'unavailable'; end if;
  select * into request from public.qa_member_message_requests
    where sender=target and recipient=auth.uid() for update;
  if request.id is null then raise exception 'unavailable'; end if;
  if action='accept' then
    update public.qa_member_message_requests set state='accepted',updated_at=now() where id=request.id and state='pending';
  elsif action='decline' then
    update public.qa_member_message_requests set state='declined',updated_at=now() where id=request.id and state='pending';
  else raise exception 'invalid_action'; end if;
  return public.qa_privacy_state();
end;
$$;

create or replace function public.qa_privacy_send(target uuid,message_body text)
returns void language plpgsql security definer set search_path='' as $$
declare
  thread uuid;
  request public.qa_member_message_requests;
begin
  if auth.uid() is null or target is null or target=auth.uid() or public.qa_privacy_blocked(auth.uid(),target) then raise exception 'unavailable'; end if;
  if message_body is null or length(trim(message_body))<1 or length(message_body)>2000 then raise exception 'invalid_message'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(auth.uid(),target)::text||greatest(auth.uid(),target)::text,0));
  if public.qa_privacy_blocked(auth.uid(),target) then raise exception 'unavailable'; end if;
  if not public.qa_can_open_dm(target) then
    if not public.qa_privacy_can_view(target) then raise exception 'unavailable'; end if;
    select * into request from public.qa_member_message_requests
      where least(sender,recipient)=least(auth.uid(),target) and greatest(sender,recipient)=greatest(auth.uid(),target) for update;
    if request.id is not null then raise exception 'message_request_pending'; end if;
    perform public.qa_privacy_budget('message_request',10);
    insert into public.qa_member_message_requests(sender,recipient) values(auth.uid(),target);
  end if;
  perform public.qa_privacy_budget('message',120);
  insert into public.qa_dm_threads(user_a,user_b) values(least(auth.uid(),target),greatest(auth.uid(),target))
    on conflict(user_a,user_b) do update set updated_at=now() returning id into thread;
  insert into public.qa_dm_messages(thread_id,sender_id,body) values(thread,auth.uid(),trim(message_body));
end;
$$;

create or replace function public.qa_privacy_messages(target uuid)
returns setof jsonb language plpgsql security definer set search_path='' as $$
begin
  if not public.qa_privacy_message_pair_allowed(auth.uid(),target) then
    if public.qa_privacy_can_view(target) then return; end if;
    raise exception 'unavailable';
  end if;
  return query select jsonb_build_object('id',m.id,'sender_id',m.sender_id,'body',m.body,'created_at',m.created_at)
    from public.qa_dm_messages m join public.qa_dm_threads t on t.id=m.thread_id
    where t.user_a=least(auth.uid(),target) and t.user_b=greatest(auth.uid(),target)
    order by m.created_at desc,m.id desc limit 50;
end;
$$;

create or replace function public.qa_privacy_threads()
returns setof jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'id',t.id,'user_id',u.id,
    'alias',case when public.qa_is_admin_user(u.id) then 'Admin' else coalesce(nullif(p.alias,''),nullif(mp.display_name,''),'Member') end,
    'member_name',case when public.qa_is_admin() and not public.qa_is_admin_user(u.id) then nullif(mp.display_name,'') else null end,
    'member_email',case when public.qa_is_admin() and not public.qa_is_admin_user(u.id) then u.email else null end,
    'member_city',case when public.qa_is_admin() and not public.qa_is_admin_user(u.id) then nullif(mp.home_city,'') else null end,
    'is_admin',public.qa_is_admin_user(u.id),
    'request_status',case when public.qa_privacy_contacts(auth.uid(),u.id) then 'none' else coalesce(r.state,'none') end,
    'request_incoming',coalesce(r.recipient=auth.uid(),false),
    'last_message_at',t.last_message_at,
    'last_message_body',(select m.body from public.qa_dm_messages m where m.thread_id=t.id order by m.created_at desc,m.id desc limit 1),
    'unread_count',(select count(m.id)::integer from public.qa_dm_messages m
      left join public.qa_dm_thread_state s on s.thread_id=m.thread_id and s.user_id=auth.uid()
      where m.thread_id=t.id and m.sender_id<>auth.uid() and m.created_at>coalesce(s.last_read_at,'-infinity'::timestamptz))
  )
  from public.qa_dm_threads t
  join auth.users u on u.id=case when t.user_a=auth.uid() then t.user_b else t.user_a end
  left join public.qa_member_privacy p on p.user_id=u.id
  left join public.member_profiles mp on mp.user_id=u.id
  left join public.qa_member_message_requests r on least(r.sender,r.recipient)=t.user_a and greatest(r.sender,r.recipient)=t.user_b
  where auth.uid() in(t.user_a,t.user_b) and public.qa_privacy_message_pair_allowed(auth.uid(),u.id)
  order by t.updated_at desc limit 2000;
$$;

-- Replacing functions preserves the existing table/RLS gates and Admin channel.
-- New functions and tables have no anonymous or direct-client mutation access.
do $$
declare signature text;
begin
  foreach signature in array array[
    'public.qa_social_interests_valid(text[])','public.qa_social_profile_complete(uuid)',
    'public.qa_social_relationship(uuid)','public.qa_social_message_status(uuid)',
    'public.qa_privacy_profile(uuid)','public.qa_privacy_can_view(uuid)',
    'public.qa_privacy_state()','public.qa_privacy_save(jsonb)',
    'public.qa_privacy_join(boolean,boolean)','public.qa_privacy_search(text,text,integer)',
    'public.qa_privacy_refresh(uuid[])','public.qa_privacy_avatar_read(text)',
    'public.qa_privacy_contact(uuid,text)','public.qa_privacy_block(uuid,boolean)',
    'public.qa_privacy_message_pair_allowed(uuid,uuid)',
    'public.qa_can_open_dm(uuid)','public.qa_privacy_message_request(uuid,text)',
    'public.qa_privacy_send(uuid,text)','public.qa_privacy_messages(uuid)','public.qa_privacy_threads()'
  ] loop
    execute 'revoke execute on function '||signature||' from public,anon';
    execute 'grant execute on function '||signature||' to authenticated';
  end loop;
end;
$$;
commit;
