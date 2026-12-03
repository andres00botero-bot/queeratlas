-- Discover existing aliases before profile upgrades, without exposing unreviewed details.
begin;
create or replace function public.qa_social_alias_visible(uid uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select public.qa_privacy_eligible(uid) and exists(select 1 from public.qa_member_privacy p
 where p.user_id=uid and length(trim(p.alias)) between 2 and 40 and p.alias !~ '[@[:cntrl:]]');
$$;
create or replace function public.qa_privacy_can_view(target uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (
    target=auth.uid() or (
      public.qa_privacy_eligible(auth.uid()) and public.qa_privacy_eligible(target)
      and public.qa_social_profile_complete(auth.uid()) and public.qa_social_alias_visible(target)
      and not public.qa_privacy_blocked(auth.uid(),target)));
$$;
create or replace function public.qa_privacy_profile(target uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'user_id',p.user_id,'alias',p.alias,
    'bio',case when public.qa_social_profile_complete(p.user_id) and p.share_bio then p.bio else '' end,
    'discovery_city',case when public.qa_social_profile_complete(p.user_id) and p.share_city then p.discovery_city else '' end,
    'shared_pronouns',case when public.qa_social_profile_complete(p.user_id) and p.share_pronouns then p.shared_pronouns else '' end,
    'interests',case when public.qa_social_profile_complete(p.user_id) and p.share_interests then to_jsonb(p.interests) else '[]'::jsonb end,
    'email',case when public.qa_social_profile_complete(p.user_id) and p.share_email then coalesce(u.email,'') else '' end,
    'avatar_path',case when public.qa_social_profile_complete(p.user_id) then coalesce(mp.avatar_path,'') else '' end,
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
      and (trim(city)='' or (public.qa_social_profile_complete(p.user_id) and p.share_city and lower(p.discovery_city)=lower(trim(city))))
    order by lower(p.alias),p.user_id limit 50 offset page*50;
end;
$$;
create or replace function public.qa_privacy_message_pair_allowed(a uuid,b uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select a is not null and b is not null and a<>b and not public.qa_privacy_blocked(a,b) and (
    (public.qa_is_admin_user(a) and public.qa_admin_message_member_active(b))
    or (public.qa_is_admin_user(b) and public.qa_admin_message_member_active(a))
    or (public.qa_privacy_eligible(a) and public.qa_privacy_eligible(b)
      and public.qa_social_alias_visible(a) and public.qa_social_alias_visible(b)
      and (public.qa_privacy_contacts(a,b) or exists(select 1 from public.qa_member_message_requests r
        where least(r.sender,r.recipient)=least(a,b) and greatest(r.sender,r.recipient)=greatest(a,b)
          and r.state in('pending','accepted')))));
$$;
revoke execute on function public.qa_social_alias_visible(uuid) from public,anon;
grant execute on function public.qa_social_alias_visible(uuid) to authenticated;
commit;

