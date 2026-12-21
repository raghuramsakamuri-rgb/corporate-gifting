-- Internal SECURITY DEFINER helpers must not be callable through the API.
-- Postgres grants EXECUTE to PUBLIC by default (and Supabase also grants it
-- to anon/authenticated), so revoke it and allow only the service role.
-- Trigger functions cannot be called directly and are left as they are.

revoke execute on function public.next_reference(text)              from public, anon, authenticated;
revoke execute on function public.recalc_quotation(uuid)            from public, anon, authenticated;
revoke execute on function public.purge_expired_recipient_data()    from public, anon, authenticated;

grant execute on function public.next_reference(text)               to service_role;
grant execute on function public.recalc_quotation(uuid)             to service_role;
grant execute on function public.purge_expired_recipient_data()     to service_role;
