-- rls_auto_enable() is the event-trigger helper that switches on RLS for new tables.
-- Event triggers don't need EXECUTE grants, so nobody should be able to call it over the API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
