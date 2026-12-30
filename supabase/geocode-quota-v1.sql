-- Durable, atomic upstream-call allowances shared by all server instances.
begin;
create schema if not exists qa_geocode_private;
revoke all on schema qa_geocode_private from public,anon,authenticated;
grant usage on schema qa_geocode_private to service_role;
create table if not exists qa_geocode_private.usage (
  scope_key text primary key,
  owner_id uuid references auth.users(id) on delete cascade,
  used integer not null default 0 check(used>=0),
  max_units integer not null check(max_units>0),
  window_end timestamptz not null
);
alter table qa_geocode_private.usage enable row level security;
revoke all on qa_geocode_private.usage from public,anon,authenticated;
grant select,insert,update,delete on qa_geocode_private.usage to service_role;
create index if not exists geocode_usage_expiry on qa_geocode_private.usage(window_end);

create or replace function public.qa_consume_geocode_quota(p_user_id uuid,p_units integer)
returns table(allowed boolean,retry_after integer)
language plpgsql security invoker set search_path='' as $$
declare
  instant timestamptz := statement_timestamp();
  minute_end timestamptz := date_trunc('minute',instant)+interval '1 minute';
  day_end timestamptz := (date_trunc('day',instant at time zone 'UTC') at time zone 'UTC')+interval '1 day';
  keys text[];
  wait_seconds integer;
begin
  if p_user_id is null or p_units not in (1,2) or p_units is null then
    raise exception 'Invalid quota request' using errcode='22023';
  end if;
  keys := array['global-day','user-day:'||p_user_id::text,'user-minute:'||p_user_id::text];
  -- Ordered upserts lock the same global bucket first, including across users.
  -- No allowance is consumed unless all three checks succeed.
  insert into qa_geocode_private.usage as bucket(scope_key,owner_id,max_units,window_end)
    select * from (values
      (keys[1],null::uuid,3000,day_end),
      (keys[2],p_user_id,1000,day_end),
      (keys[3],p_user_id,90,minute_end)
    ) limits(scope_key,owner_id,max_units,window_end) order by scope_key
  on conflict(scope_key) do update set
    used=case when bucket.window_end<=instant then 0 else bucket.used end,
    window_end=case when bucket.window_end<=instant then excluded.window_end else bucket.window_end end,
    max_units=excluded.max_units;

  select max(greatest(1,ceil(extract(epoch from window_end-instant))::integer)) into wait_seconds
    from qa_geocode_private.usage where scope_key=any(keys) and used+p_units>max_units;
  if wait_seconds is not null then return query select false,wait_seconds; return; end if;
  update qa_geocode_private.usage set used=used+p_units where scope_key=any(keys);
  delete from qa_geocode_private.usage where window_end<instant-interval '1 day';
  return query select true,0;
end $$;
revoke all on function public.qa_consume_geocode_quota(uuid,integer) from public,anon,authenticated;
grant execute on function public.qa_consume_geocode_quota(uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;
