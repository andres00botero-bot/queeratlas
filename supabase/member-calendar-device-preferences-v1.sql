-- Calendar reminders have a device preference separate from direct messages.
begin;
alter table public.member_push_subscriptions
  add column if not exists calendar_enabled boolean not null default true;
commit;
