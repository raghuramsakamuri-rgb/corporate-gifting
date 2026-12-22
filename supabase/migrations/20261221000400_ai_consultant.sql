-- =============================================================================
-- ARV Gifting platform · 0400 · AI gifting consultant
-- Sessions hold the customer's brief and conversation; recommendations hold
-- concepts whose product lines and prices were validated and computed by the
-- server against the live catalogue (never trusted from the model).
-- =============================================================================

create table public.ai_gifting_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users (id) on delete cascade,
  org_id      uuid references public.organisations (id) on delete set null,
  title       text,
  -- The structured brief: company, industry, occasion, recipient type, count,
  -- budgets, categories, colours, branding, regional preferences, location,
  -- required date, preferred experience.
  brief       jsonb not null default '{}',
  status      text not null default 'active' check (status in ('active', 'archived', 'converted')),
  provider    text,
  model       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger ai_sessions_touch before update on public.ai_gifting_sessions
  for each row execute function public.touch_updated_at();

create table public.ai_gifting_messages (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.ai_gifting_sessions (id) on delete cascade,
  role        text not null check (role in ('user', 'assistant', 'notice')),
  content     text not null,
  usage       jsonb,      -- token usage reported by the provider
  created_at  timestamptz not null default now()
);
create index ai_messages_session_idx on public.ai_gifting_messages (session_id, created_at);

create table public.ai_gifting_recommendations (
  id                     uuid primary key default gen_random_uuid(),
  session_id             uuid not null references public.ai_gifting_sessions (id) on delete cascade,
  round                  int not null default 1,
  title                  text not null,
  concept_theme          text,
  summary                text,
  why_it_fits            text,
  storytelling_angle     text,
  packaging_suggestion   text,
  personalisation_ideas  text[] not null default '{}',
  -- Validated lines: [{product_id, name, qty_per_box, unit_price_inr, line_total_inr, reason}]
  items                  jsonb not null default '[]',
  -- Server-computed from catalogue prices. NULL when any line is price-on-request.
  price_per_box_inr      numeric(12, 2),
  total_estimate_inr     numeric(14, 2),
  recipient_count        int,
  budget_fit             text check (budget_fit in ('within', 'over', 'under', 'unknown')),
  -- Output of the delivery estimator (never a commitment).
  feasibility            jsonb,
  warnings               text[] not null default '{}',
  is_saved               boolean not null default false,
  review_status          text not null default 'pending'
                           check (review_status in ('pending', 'approved', 'needs_changes', 'rejected')),
  review_notes           text,
  reviewed_by            uuid references auth.users (id) on delete set null,
  reviewed_at            timestamptz,
  enquiry_id             uuid references public.enquiries (id) on delete set null,
  created_at             timestamptz not null default now()
);
create index ai_recs_session_idx on public.ai_gifting_recommendations (session_id, round);
create index ai_recs_review_idx on public.ai_gifting_recommendations (review_status, created_at desc);

alter table public.enquiries
  add constraint enquiries_ai_rec_fk foreign key (ai_recommendation_id)
  references public.ai_gifting_recommendations (id) on delete set null;
alter table public.gift_boxes
  add constraint gift_boxes_ai_rec_fk foreign key (ai_recommendation_id)
  references public.ai_gifting_recommendations (id) on delete set null;

-- ---------------------------------------------------------------------------
-- RLS. Messages and recommendations are written by the server (service role)
-- after validation; customers read their own and may only toggle is_saved.
-- ---------------------------------------------------------------------------
alter table public.ai_gifting_sessions enable row level security;
alter table public.ai_gifting_messages enable row level security;
alter table public.ai_gifting_recommendations enable row level security;

create or replace function public.owns_ai_session(p_session uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.ai_gifting_sessions s where s.id = p_session and s.user_id = auth.uid())
$$;

create policy ai_sessions_owner_read on public.ai_gifting_sessions for select
  using (user_id = auth.uid() or public.is_staff());
create policy ai_sessions_owner_update on public.ai_gifting_sessions for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ai_sessions_staff on public.ai_gifting_sessions for all
  using (public.is_staff()) with check (public.is_staff());

create policy ai_messages_read on public.ai_gifting_messages for select
  using (public.owns_ai_session(session_id) or public.is_staff());

create policy ai_recs_read on public.ai_gifting_recommendations for select
  using (public.owns_ai_session(session_id) or public.is_staff());
create policy ai_recs_owner_save on public.ai_gifting_recommendations for update
  using (public.owns_ai_session(session_id)) with check (public.owns_ai_session(session_id));
create policy ai_recs_staff on public.ai_gifting_recommendations for all
  using (public.is_staff()) with check (public.is_staff());

-- Column privileges: customers can flip is_saved only; staff edit review fields.
revoke update on public.ai_gifting_recommendations from authenticated;
grant update (is_saved, review_status, review_notes, reviewed_by, reviewed_at, enquiry_id)
  on public.ai_gifting_recommendations to authenticated;

-- SECURITY INVOKER on purpose: current_user must be the caller's role.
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
create trigger ai_recs_guard before update on public.ai_gifting_recommendations
  for each row execute function public.guard_ai_review_fields();

revoke update on public.ai_gifting_sessions from authenticated;
grant update (title, status) on public.ai_gifting_sessions to authenticated;
