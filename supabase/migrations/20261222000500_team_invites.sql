-- Team invitations. An owner adds an email; that person gets access only by
-- opening the private link, because an email address alone proves nothing
-- while sign-ups aren't confirmed by email. Only a hash of the link is kept.
create table if not exists public.team_invites (
  id           uuid primary key default gen_random_uuid(),
  email        text not null unique check (email = lower(email) and char_length(email) <= 254),
  role         text not null default 'staff' check (role in ('staff', 'admin')),
  token_hash   text not null unique,
  invited_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  accepted_at  timestamptz,
  accepted_by  uuid references auth.users (id) on delete set null
);

-- Only the server (service role), after checking for an owner, touches this table.
alter table public.team_invites enable row level security;
revoke all on public.team_invites from anon, authenticated;
grant select, insert, update, delete on public.team_invites to service_role;
