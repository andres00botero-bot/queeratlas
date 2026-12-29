-- Direct publication, public reads and city-SEO maintenance boundaries.
-- Does not change assignments, submissions, content or existing definer RPCs.
begin;
set local lock_timeout = '5s';

do $$
declare t text;
begin
  foreach t in array array['places','events'] loop
    -- Match the existing restrictive ambassador policy at the permissive layer
    -- too. Legacy trusted publishers retain their existing approved workflow.
    execute format('drop policy if exists qa_insert_authenticated on public.%I', t);
    execute format(
      'create policy qa_insert_authenticated on public.%I for insert to authenticated with check ((select public.qa_legacy_city_publisher()))', t
    );

    -- SEO noindex alone is not a publication decision. Admin can still inspect
    -- and edit held/rejected rows. Existing broad SELECT policies cannot bypass
    -- this restrictive guard, including through security-invoker views.
    execute format('drop policy if exists qa_publication_read_guard on public.%I', t);
    execute format(
      'create policy qa_publication_read_guard on public.%I as restrictive for select to anon,authenticated using ((select public.qa_is_admin()) or lower(btrim(coalesce(seo_quality_status, ''''))) not in (''draft'',''hold'',''rejected'',''blocked'',''not_published''))', t
    );
  end loop;
end $$;

-- Admin city API uses the server-only service client. Existing SECURITY DEFINER
-- write triggers run as the function owner and retain internal refresh access.
revoke execute on function public.qa_refresh_city_seo_status(text) from public,anon,authenticated;
grant execute on function public.qa_refresh_city_seo_status(text) to service_role;

notify pgrst, 'reload schema';
commit;
