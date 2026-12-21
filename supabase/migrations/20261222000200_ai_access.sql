-- AI consultant access: customers ask for access, the team approves.
-- Only approved users (and staff) can run the consultant, each with a daily limit,
-- so API usage is spent on real prospects.
create table if not exists public.ai_access (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'denied', 'revoked')),
  company       text check (char_length(company) <= 160),
  purpose       text check (char_length(purpose) <= 1000),
  daily_limit   int not null default 10 check (daily_limit between 1 and 200),
  requested_at  timestamptz not null default now(),
  decided_at    timestamptz,
  decided_by    uuid references auth.users (id) on delete set null,
  admin_note    text check (char_length(admin_note) <= 1000)
);

alter table public.ai_access enable row level security;

-- Customers can read their own request; the team can read all. All writes go
-- through server actions with the service role after their own checks.
drop policy if exists ai_access_read on public.ai_access;
create policy ai_access_read on public.ai_access for select
  using (user_id = auth.uid() or public.is_staff());

grant select on public.ai_access to authenticated;
revoke insert, update, delete on public.ai_access from anon, authenticated;
-- The server (service role) writes requests and decisions.
grant select, insert, update, delete on public.ai_access to service_role;
