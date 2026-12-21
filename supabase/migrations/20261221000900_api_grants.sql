-- Explicit API grants. Newer Supabase projects do not grant the API roles
-- access to new tables automatically, so grant it here. Every table has
-- row level security enabled; the policies decide what each role can see.

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;

-- Re-apply the column-level limits the broad grant above would undo.
revoke update on public.profiles from anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

revoke update on public.ai_gifting_recommendations from anon, authenticated;
grant update (is_saved, review_status, review_notes, reviewed_by, reviewed_at, enquiry_id)
  on public.ai_gifting_recommendations to authenticated;

revoke update on public.ai_gifting_sessions from anon, authenticated;
grant update (title, status) on public.ai_gifting_sessions to authenticated;
