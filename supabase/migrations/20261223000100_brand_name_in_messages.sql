-- The refusal message names the brand; the rule itself is unchanged.
create or replace function public.guard_ai_review_fields()
returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_staff() and current_user not in ('postgres', 'service_role', 'supabase_admin') and (
       new.review_status is distinct from old.review_status
    or new.review_notes is distinct from old.review_notes
    or new.reviewed_by is distinct from old.reviewed_by
    or new.reviewed_at is distinct from old.reviewed_at
    or new.enquiry_id is distinct from old.enquiry_id) then
    raise exception 'Only the ARV Gifting team can review concepts';
  end if;
  return new;
end $$;
