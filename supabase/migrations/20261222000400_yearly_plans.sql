-- Yearly festival gifting plans: a customer picks their festivals once and the
-- team plans, quotes and delivers each one through the year.
create table if not exists public.yearly_plans (
  id                uuid primary key default gen_random_uuid(),
  ref               text unique,
  user_id           uuid references auth.users (id) on delete set null,
  org_id            uuid references public.organisations (id) on delete set null,
  plan_year         int not null check (plan_year between 2026 and 2100),
  company_name      text not null check (char_length(company_name) <= 160),
  contact_name      text not null check (char_length(contact_name) <= 120),
  email             text not null default '',
  phone             text,
  recipient_count   int check (recipient_count > 0),
  budget_per_gift   numeric(12, 2) check (budget_per_gift >= 0),
  delivery_location text,
  message           text,
  status            text not null default 'new' check (status in ('new', 'in_review', 'active', 'on_hold', 'completed', 'cancelled')),
  staff_notes       text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
drop trigger if exists yearly_plans_ref on public.yearly_plans;
create trigger yearly_plans_ref before insert on public.yearly_plans
  for each row execute function public.assign_reference('YRP');
drop trigger if exists yearly_plans_touch on public.yearly_plans;
create trigger yearly_plans_touch before update on public.yearly_plans
  for each row execute function public.touch_updated_at();

create table if not exists public.yearly_plan_festivals (
  id              uuid primary key default gen_random_uuid(),
  plan_id         uuid not null references public.yearly_plans (id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 120),
  festival_date   date not null,
  order_by        date,
  recipient_count int check (recipient_count > 0),
  gift            text check (char_length(gift) <= 300),
  status          text not null default 'pending' check (status in ('pending', 'confirmed', 'in_progress', 'delivered', 'skipped')),
  enquiry_id      uuid references public.enquiries (id) on delete set null,
  unique (plan_id, name)
);
create index if not exists yearly_plan_festivals_date_idx on public.yearly_plan_festivals (festival_date);

alter table public.yearly_plans enable row level security;
alter table public.yearly_plan_festivals enable row level security;

-- Requests arrive through the server (service role). Staff manage every plan.
drop policy if exists yearly_plans_staff on public.yearly_plans;
create policy yearly_plans_staff on public.yearly_plans for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists yearly_plan_festivals_staff on public.yearly_plan_festivals;
create policy yearly_plan_festivals_staff on public.yearly_plan_festivals for all using (public.is_staff()) with check (public.is_staff());

-- Customers see their own plan. staff_notes is not granted, so a customer's
-- request for it fails; staff read it through the server.
drop policy if exists yearly_plans_own_read on public.yearly_plans;
create policy yearly_plans_own_read on public.yearly_plans for select
  using (user_id = auth.uid() or (org_id is not null and public.is_org_member(org_id)));
drop policy if exists yearly_plan_festivals_own_read on public.yearly_plan_festivals;
create policy yearly_plan_festivals_own_read on public.yearly_plan_festivals for select
  using (exists (select 1 from public.yearly_plans p where p.id = plan_id));

revoke all on public.yearly_plans, public.yearly_plan_festivals from anon, authenticated;
grant select (id, ref, user_id, org_id, plan_year, company_name, contact_name, email, phone, recipient_count,
              budget_per_gift, delivery_location, message, status, created_at, updated_at)
  on public.yearly_plans to authenticated;
grant update (status, staff_notes) on public.yearly_plans to authenticated;
grant select, insert, update, delete on public.yearly_plan_festivals to authenticated;
grant select, insert, update, delete on public.yearly_plans, public.yearly_plan_festivals to service_role;
