-- Keep legacy address matching until an admin explicitly removes the link.
alter table public.events
  add column if not exists venue_link_disabled boolean not null default false;
comment on column public.events.venue_link_disabled is
  'An explicit admin unlink suppresses legacy venue matching; linking a venue resets this flag.';

-- Preserve the existing RPC name and signature used by the ambassador admin panel.
create or replace function public.qa_admin_link_ambassador_event(p_event_id bigint, p_venue_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  event_city text;
  venue_city text;
begin
  if auth.uid() is null or not public.qa_is_admin() then
    raise insufficient_privilege;
  end if;
  select city into strict event_city from public.events where id=p_event_id for update;
  if p_venue_id is not null then
    select city into strict venue_city from public.places where id=p_venue_id for share;
    if event_city is null or venue_city is distinct from event_city then
      raise exception 'Event and venue must share a city' using errcode = '22023';
    end if;
  end if;
  update public.events
    set ambassador_venue_id=p_venue_id, venue_link_disabled=(p_venue_id is null)
    where id=p_event_id;
end $$;
revoke all on function public.qa_admin_link_ambassador_event(bigint,bigint) from public, anon;
grant execute on function public.qa_admin_link_ambassador_event(bigint,bigint) to authenticated;
