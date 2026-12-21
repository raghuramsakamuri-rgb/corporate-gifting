-- Sign-in links the website emails itself (see src/app/actions/sign-in.ts).
-- Used only to limit how often a link can be sent to one address.
create table if not exists public.sign_in_link_log (
  id bigint generated always as identity primary key,
  email text not null,
  sent_at timestamptz not null default now()
);
create index if not exists sign_in_link_log_email_sent on public.sign_in_link_log (email, sent_at desc);
alter table public.sign_in_link_log enable row level security;
revoke all on public.sign_in_link_log from anon, authenticated;
grant select, insert, delete on public.sign_in_link_log to service_role;
