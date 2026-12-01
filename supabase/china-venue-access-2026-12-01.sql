-- Align ambassador publishing with the city venue access policy.
create or replace function public.qa_ambassador_city_allowed(p_city text)
returns boolean language sql immutable set search_path = '' as $$
  select p_city not in ('moscow','saint_petersburg','cairo','beirut','marrakech','kuala_lumpur',
    'almaty','istanbul','jakarta','bali','colombo','yerevan','guatemala_city','tegucigalpa')
$$;
