-- =============================================================================
-- ARV Gifting platform · 0100 · Foundation
-- Profiles, roles, organisations, shared helpers, audit log, settings.
-- Roles: customer (default) · staff · admin. Customers belong to organisations.
-- =============================================================================

-- gen_random_uuid() is built into Postgres 13+; no extension needed.

-- ---------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  phone       text,
  email       text,
  role        text not null default 'customer' check (role in ('customer', 'staff', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Role helpers. SECURITY DEFINER so policies can call them without recursion.
-- ---------------------------------------------------------------------------
create or replace function public.current_role_name()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'anon')
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('staff', 'admin'))
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- Only admins may change a role; everyone else keeps theirs.
-- SECURITY INVOKER on purpose: current_user must be the caller's role.
create or replace function public.guard_profile_role()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin()
     and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    raise exception 'Only an administrator can change roles';
  end if;
  return new;
end $$;
create trigger profiles_guard_role before update on public.profiles
  for each row execute function public.guard_profile_role();

-- ---------------------------------------------------------------------------
-- Organisations (customer companies) and membership
-- ---------------------------------------------------------------------------
create table public.organisations (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  industry         text,
  gstin            text,
  billing_address  text,
  website          text,
  created_by       uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create trigger organisations_touch before update on public.organisations
  for each row execute function public.touch_updated_at();

create table public.organisation_members (
  org_id                 uuid not null references public.organisations (id) on delete cascade,
  user_id                uuid not null references auth.users (id) on delete cascade,
  member_role            text not null default 'member' check (member_role in ('owner', 'manager', 'member')),
  -- Recipient spreadsheets hold personal data: only explicitly authorised members see them.
  can_manage_recipients  boolean not null default false,
  created_at             timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index organisation_members_user_idx on public.organisation_members (user_id);

create or replace function public.is_org_member(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.organisation_members where org_id = p_org and user_id = auth.uid())
$$;

create or replace function public.is_org_manager(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.organisation_members
                 where org_id = p_org and user_id = auth.uid() and member_role in ('owner', 'manager'))
$$;

create or replace function public.can_manage_recipients(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.organisation_members
    where org_id = p_org and user_id = auth.uid() and can_manage_recipients)
$$;

-- Create an organisation and make the caller its owner in one step.
create or replace function public.create_organisation(p_name text, p_industry text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into public.organisations (name, industry, created_by) values (p_name, p_industry, auth.uid())
  returning id into v_id;
  insert into public.organisation_members (org_id, user_id, member_role, can_manage_recipients)
  values (v_id, auth.uid(), 'owner', true);
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Human-friendly references: ENQ-2026-00001, QUO-…, ORD-…, EVT-…
-- ---------------------------------------------------------------------------
create table public.reference_counters (
  prefix  text not null,
  year    int  not null,
  value   int  not null default 0,
  primary key (prefix, year)
);

create or replace function public.next_reference(p_prefix text)
returns text language plpgsql security definer set search_path = public as $$
declare v_year int := extract(year from now())::int; v_val int;
begin
  insert into public.reference_counters (prefix, year, value) values (p_prefix, v_year, 1)
  on conflict (prefix, year) do update set value = public.reference_counters.value + 1
  returning value into v_val;
  return p_prefix || '-' || v_year || '-' || lpad(v_val::text, 5, '0');
end $$;

-- Generic trigger: fill NEW.ref with a reference using TG_ARGV[0] as prefix.
create or replace function public.assign_reference()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.ref is null then new.ref := public.next_reference(tg_argv[0]); end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Operational settings (key/value, admin-editable)
-- ---------------------------------------------------------------------------
create table public.app_settings (
  key         text primary key,
  value       jsonb not null,
  description text,
  updated_by  uuid references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now()
);
create trigger app_settings_touch before update on public.app_settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Audit log (written by triggers and server actions; staff-readable)
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  actor       uuid,
  table_name  text not null,
  row_id      text,
  action      text not null,
  detail      jsonb,
  created_at  timestamptz not null default now()
);
create index audit_log_table_row_idx on public.audit_log (table_name, row_id);

create or replace function public.write_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor, table_name, row_id, action, detail)
  values (auth.uid(), tg_table_name,
          coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id', ''),
          lower(tg_op),
          case when tg_op = 'UPDATE' then jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new))
               when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end);
  return coalesce(new, old);
end $$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.organisations enable row level security;
alter table public.organisation_members enable row level security;
alter table public.reference_counters enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_log enable row level security;

create policy profiles_self_read on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy profiles_self_update on public.profiles for update using (id = auth.uid() or public.is_admin());
-- Customers may edit only their name and phone; role changes go through admins.
revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

create policy organisations_member_read on public.organisations for select
  using (public.is_org_member(id) or public.is_staff());
create policy organisations_manager_update on public.organisations for update
  using (public.is_org_manager(id) or public.is_staff());
create policy organisations_staff_all on public.organisations for all
  using (public.is_staff()) with check (public.is_staff());

create policy members_read on public.organisation_members for select
  using (user_id = auth.uid() or public.is_org_member(org_id) or public.is_staff());
create policy members_manage on public.organisation_members for all
  using (public.is_org_manager(org_id) or public.is_staff())
  with check (public.is_org_manager(org_id) or public.is_staff());

-- reference_counters: no direct access (functions are SECURITY DEFINER).

create policy settings_staff_read on public.app_settings for select using (public.is_staff());
create policy settings_admin_write on public.app_settings for all
  using (public.is_admin()) with check (public.is_admin());

create policy audit_staff_read on public.audit_log for select using (public.is_staff());
