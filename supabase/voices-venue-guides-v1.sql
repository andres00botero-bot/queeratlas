begin;
set local lock_timeout='5s';

alter table public.qa_world_news add column if not exists voice_venue_id bigint references public.places(id) on delete set null;
alter table public.qa_world_news add column if not exists guide_focus text;
alter table public.qa_world_news add column if not exists updated_at timestamptz;
create index if not exists qa_voice_guides_venue_idx on public.qa_world_news(voice_venue_id,date desc)
  where id like 'member-guide-%';

-- Recover missing authors only from an unambiguous approved create submission.
with authors as (
  select coalesce(s.payload->>'id','member-guide-'||s.id::text) id,
    (array_agg(s.submitted_by order by s.created_at))[1] author_id,
    (array_agg(s.payload->>'focus' order by s.created_at))[1] focus
  from public.qa_content_submissions s
  where s.entity_type='community_guide' and s.action_type='create' and s.status='approved'
    and s.submitted_by is not null and s.reviewed_by is not null
  group by coalesce(s.payload->>'id','member-guide-'||s.id::text)
  having count(distinct s.submitted_by)=1
)
update public.qa_world_news n set created_by=coalesce(n.created_by,a.author_id),
  guide_focus=coalesce(n.guide_focus,a.focus)
from authors a where n.id=a.id and n.id like 'member-guide-%'
  and (n.created_by is null or n.guide_focus is null);

-- Legacy owner policies use a NULL-owner fallback. Guide writes must still
-- pass editorial review; a permissive legacy policy cannot bypass this gate.
drop policy if exists qa_voice_guide_insert_gate on public.qa_world_news;
drop policy if exists qa_voice_guide_update_gate on public.qa_world_news;
drop policy if exists qa_voice_guide_delete_gate on public.qa_world_news;
drop policy if exists qa_voice_editor_admin on public.qa_world_news;
create policy qa_voice_guide_insert_gate on public.qa_world_news as restrictive for insert to authenticated
  with check ((id not like 'member-guide-%' and coalesce(source_name,'') not ilike '%member guide%') or public.qa_is_admin());
create policy qa_voice_guide_update_gate on public.qa_world_news as restrictive for update to authenticated
  using ((id not like 'member-guide-%' and coalesce(source_name,'') not ilike '%member guide%') or public.qa_is_admin())
  with check ((id not like 'member-guide-%' and coalesce(source_name,'') not ilike '%member guide%') or public.qa_is_admin());
create policy qa_voice_guide_delete_gate on public.qa_world_news as restrictive for delete to authenticated
  using ((id not like 'member-guide-%' and coalesce(source_name,'') not ilike '%member guide%') or public.qa_is_admin());
create policy qa_voice_editor_admin on public.qa_world_news for all to authenticated
  using (public.qa_is_admin()) with check (public.qa_is_admin());

drop policy if exists qa_voice_submission_insert_gate on public.qa_content_submissions;
create policy qa_voice_submission_insert_gate on public.qa_content_submissions as restrictive for insert to authenticated
with check (entity_type<>'community_guide' or public.qa_is_admin() or (
  submitted_by=(select auth.uid()) and status='pending' and reviewed_by is null and reviewed_at is null
  and (action_type='create' or (action_type='update' and exists (
    select 1 from public.qa_world_news n where n.id=payload->>'id'
      and n.id like 'member-guide-%' and n.created_by=(select auth.uid())
  )))
));

create or replace function public.qa_validate_voice_venue_v1()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.voice_venue_id is not null and (
    new.id not like 'member-guide-%' or not exists (
      select 1 from public.places p where p.id=new.voice_venue_id
        and public.qa_city_slug(p.city)=public.qa_city_slug(new.city)
        and lower(btrim(coalesce(p.seo_quality_status,''))) not in ('hold','draft','rejected','blocked','not_published')
    )
  ) then raise exception 'Choose a published venue in the guide city' using errcode='23514'; end if;
  new.updated_at=now();
  return new;
end;
$$;
revoke all on function public.qa_validate_voice_venue_v1() from public,anon,authenticated;
drop trigger if exists qa_validate_voice_venue on public.qa_world_news;
create trigger qa_validate_voice_venue before insert or update on public.qa_world_news
  for each row execute function public.qa_validate_voice_venue_v1();
commit;
