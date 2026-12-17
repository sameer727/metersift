-- Follow-up to 0002: Supabase's default privileges grant EXECUTE to PUBLIC on new
-- functions (=X/postgres in proacl), which my revoke-all-from-anon/authenticated did
-- not remove. Only service_role (and the owner) may run the cleanup.
revoke execute on function public.retention_cleanup(boolean) from public;
revoke execute on function public.retention_cleanup(boolean) from anon;
revoke execute on function public.retention_cleanup(boolean) from authenticated;
