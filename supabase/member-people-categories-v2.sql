-- Filter the full visible directory before pagination. Keep legacy alias privacy.
begin;
create or replace function public.qa_social_is_support(uid uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select public.qa_is_admin_user(uid) or exists(select 1 from auth.users u
    where u.id=uid and lower(u.email)='queeratlas.editorial@outlook.com' and u.email_confirmed_at is not null);
$$;
revoke execute on function public.qa_social_is_support(uuid) from public,anon;
grant execute on function public.qa_social_is_support(uuid) to authenticated;
create or replace function public.qa_privacy_search_people(
  query_text text default '', city text default '', page integer default 0, category text default 'all'
)
returns setof jsonb language plpgsql security definer set search_path='' as $$
begin
  if not public.qa_privacy_eligible(auth.uid()) or not public.qa_social_profile_complete(auth.uid()) then raise exception 'profile_required'; end if;
  if category is null or category not in ('all','friends','city','venue','other','support')
    or page is null or page<0 or page>49 or query_text is null or city is null
    or length(query_text)>80 or length(city)>80 then raise exception 'invalid_search'; end if;
  perform public.qa_privacy_budget('search',60);
  return query
    select public.qa_privacy_profile(p.user_id) || jsonb_build_object('is_support', public.qa_social_is_support(p.user_id), 'ambassador_scopes',
      coalesce((select jsonb_agg(distinct jsonb_build_object('role',a.role,'city',a.city,'venue_name',v.name))
        from public.qa_ambassador_assignments a
        left join public.places v on v.id=a.venue_id and v.seo_indexable is distinct from false
          and coalesce(v.seo_quality_status,'') not in ('draft','hold','rejected','blocked','not_published')
        where a.user_id=p.user_id and a.status='active' and a.role in ('city','venue')
          and a.starts_at<=now() and (a.ends_at is null or a.ends_at>now())), '[]'::jsonb))
    from public.qa_member_privacy p
    where p.user_id<>auth.uid() and public.qa_privacy_can_view(p.user_id)
      and (trim(query_text)='' or position(lower(trim(query_text)) in lower(p.alias))>0)
      and (trim(qa_privacy_search_people.city)='' or (public.qa_social_profile_complete(p.user_id) and p.share_city and lower(p.discovery_city)=lower(trim(qa_privacy_search_people.city)))
        or exists(select 1 from public.qa_ambassador_assignments a where a.user_id=p.user_id
          and a.role in ('city','venue') and a.status='active' and a.starts_at<=now() and (a.ends_at is null or a.ends_at>now())
          and lower(replace(a.city,'-',' '))=lower(replace(trim(qa_privacy_search_people.city),'-',' '))))
      and (category='all'
        or (category='support' and public.qa_social_is_support(p.user_id))
        or (category='friends' and public.qa_privacy_contacts(auth.uid(),p.user_id))
        or (category in ('city','venue') and exists(select 1 from public.qa_ambassador_assignments a
          where a.user_id=p.user_id and a.role=category and a.status='active'
            and a.starts_at<=now() and (a.ends_at is null or a.ends_at>now())))
        or (category='other' and not public.qa_privacy_contacts(auth.uid(),p.user_id) and not public.qa_social_is_support(p.user_id)
          and not exists(select 1 from public.qa_ambassador_assignments a
            where a.user_id=p.user_id and a.role in ('city','venue') and a.status='active'
              and a.starts_at<=now() and (a.ends_at is null or a.ends_at>now()))))
    order by lower(p.alias),p.user_id limit 50 offset page*50;
end;
$$;
revoke execute on function public.qa_privacy_search_people(text,text,integer,text) from public,anon;
grant execute on function public.qa_privacy_search_people(text,text,integer,text) to authenticated;
commit;
