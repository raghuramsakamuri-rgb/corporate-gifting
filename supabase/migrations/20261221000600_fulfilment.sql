-- =============================================================================
-- ARV Gifting platform · 0600 · Delivery assurance, fulfilment and transparency
-- "Your gifting, delivered when it matters."
--
-- Rules enforced here:
--  * A delivery date can only be marked guaranteed after a named staff member
--    verified feasibility and explicitly accepted the commitment.
--  * Delay reasons and internal communications are staff-only; customers see
--    milestones, commitments, shipments, and updates marked for customers.
-- =============================================================================

create table public.milestone_definitions (
  code            text primary key,
  position        int  not null unique,
  label           text not null,          -- internal label
  customer_label  text not null,          -- shown on the customer journey
  description     text,
  default_days    int  not null default 1
);

create table public.order_fulfilment_milestones (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.orders (id) on delete cascade,
  code           text not null references public.milestone_definitions (code),
  position       int  not null,
  status         text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'skipped')),
  planned_date   date,                    -- when this stage should be complete
  started_at     timestamptz,
  completed_at   timestamptz,
  is_delayed     boolean not null default false,
  customer_note  text,                    -- safe to show to the customer
  updated_by     uuid references auth.users (id) on delete set null,
  updated_at     timestamptz not null default now(),
  unique (order_id, code)
);
create trigger milestones_touch before update on public.order_fulfilment_milestones
  for each row execute function public.touch_updated_at();

-- Every new order gets the full milestone workflow; "Order confirmed" completes immediately.
create or replace function public.create_order_milestones()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.order_fulfilment_milestones (order_id, code, position, status, completed_at)
  select new.id, d.code, d.position,
         case when d.position = 1 then 'completed' else 'pending' end,
         case when d.position = 1 then now() end
  from public.milestone_definitions d;
  update public.orders set current_milestone = (select code from public.milestone_definitions order by position limit 1)
  where id = new.id;
  return new;
end $$;
create trigger orders_create_milestones after insert on public.orders
  for each row execute function public.create_order_milestones();

-- Keep orders.current_milestone / status / is_delayed in step with milestones.
create or replace function public.sync_order_progress()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_current text; v_delayed boolean; v_status text;
begin
  select code into v_current from public.order_fulfilment_milestones
   where order_id = new.order_id and status in ('completed', 'skipped')
   order by position desc limit 1;
  select bool_or(is_delayed) into v_delayed from public.order_fulfilment_milestones
   where order_id = new.order_id and status not in ('completed', 'skipped');
  v_status := case
    when v_current = 'delivered' then 'delivered'
    when v_current in ('dispatched', 'in_transit') then 'dispatched'
    when v_current = 'order_confirmed' then 'confirmed'
    else 'in_progress' end;
  update public.orders
     set current_milestone = v_current,
         is_delayed = coalesce(v_delayed, false),
         status = case when status in ('on_hold', 'cancelled') then status else v_status end
   where id = new.order_id;
  return new;
end $$;
create trigger milestones_sync after insert or update on public.order_fulfilment_milestones
  for each row execute function public.sync_order_progress();

-- ---------------------------------------------------------------------------
-- Delivery commitments
-- ---------------------------------------------------------------------------
create table public.delivery_commitments (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid not null references public.orders (id) on delete cascade,
  status               text not null default 'estimate'
                         check (status in ('estimate', 'committed', 'superseded', 'met', 'missed')),
  estimated_date       date,               -- from the estimator; never a promise
  committed_date       date,               -- agreed with the customer
  estimate_breakdown   jsonb,              -- estimator output at the time
  -- Feasibility checks a staff member confirmed before committing:
  -- {stock_confirmed, vendor_confirmed, personalisation_capacity, packaging_capacity, courier_confirmed}
  feasibility_checks   jsonb not null default '{}',
  is_guaranteed        boolean not null default false,
  accepted_by          uuid references auth.users (id) on delete set null,
  accepted_at          timestamptz,
  revision_reason      text,
  customer_message     text,               -- what the customer was told
  created_by           uuid references auth.users (id) on delete set null,
  created_at           timestamptz not null default now(),
  constraint commitment_requires_date check (status <> 'committed' or committed_date is not null),
  constraint guarantee_requires_acceptance check (
    not is_guaranteed or (
      status in ('committed', 'met', 'missed')
      and accepted_by is not null and accepted_at is not null
      and coalesce((feasibility_checks ->> 'stock_confirmed')::boolean, false)
      and coalesce((feasibility_checks ->> 'vendor_confirmed')::boolean, false)
      and coalesce((feasibility_checks ->> 'personalisation_capacity')::boolean, false)
      and coalesce((feasibility_checks ->> 'packaging_capacity')::boolean, false)
      and coalesce((feasibility_checks ->> 'courier_confirmed')::boolean, false)))
);
create index delivery_commitments_order_idx on public.delivery_commitments (order_id, created_at desc);
create unique index delivery_commitments_one_live on public.delivery_commitments (order_id) where status = 'committed';

-- The current commitment per order (latest live one, else latest estimate).
create view public.current_delivery_commitments with (security_invoker = true) as
select distinct on (order_id) *
from public.delivery_commitments
where status in ('committed', 'estimate', 'met', 'missed')
order by order_id, (status in ('committed', 'met', 'missed')) desc, created_at desc;

-- ---------------------------------------------------------------------------
-- Delays (internal) and communications (internal)
-- ---------------------------------------------------------------------------
create table public.order_delay_events (
  id                 uuid primary key default gen_random_uuid(),
  order_id           uuid not null references public.orders (id) on delete cascade,
  milestone_code     text references public.milestone_definitions (code),
  reason             text not null,
  previous_date      date,
  new_expected_date  date,
  is_significant     boolean not null default false,
  customer_notified  boolean not null default false,
  resolved_at        timestamptz,
  recorded_by        uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now()
);

create table public.communications_log (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid references public.orders (id) on delete cascade,
  enquiry_id        uuid references public.enquiries (id) on delete cascade,
  event_enquiry_id  uuid references public.event_enquiries (id) on delete cascade,
  vendor_id         uuid references public.vendors (id) on delete cascade,
  channel           text not null check (channel in ('email', 'whatsapp', 'phone', 'portal', 'meeting', 'other')),
  direction         text not null default 'outbound' check (direction in ('outbound', 'inbound')),
  recipient         text,
  subject           text,
  body              text,
  status            text not null default 'logged' check (status in ('logged', 'queued', 'sent', 'failed', 'not_configured')),
  external_id       text,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now()
);
create index communications_order_idx on public.communications_log (order_id, created_at desc);

-- Outbox for email / WhatsApp. A worker sends queued rows only when the
-- integration is configured; otherwise rows are marked 'not_configured'.
create table public.notification_outbox (
  id            uuid primary key default gen_random_uuid(),
  channel       text not null check (channel in ('email', 'whatsapp')),
  to_address    text not null,
  template      text not null,
  payload       jsonb not null default '{}',
  order_id      uuid references public.orders (id) on delete cascade,
  status        text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'not_configured', 'cancelled')),
  attempts      int not null default 0,
  last_error    text,
  created_at    timestamptz not null default now(),
  sent_at       timestamptz
);
create index notification_outbox_status_idx on public.notification_outbox (status, created_at);

-- Customer notification preferences per user.
create table public.notification_preferences (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  email_updates   boolean not null default true,
  whatsapp_updates boolean not null default false,
  whatsapp_number text,
  whatsapp_opt_in_at timestamptz,
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Shipments & tracking
-- ---------------------------------------------------------------------------
create table public.shipments (
  id                      uuid primary key default gen_random_uuid(),
  order_id                uuid not null references public.orders (id) on delete cascade,
  destination_label       text,          -- e.g. 'Bengaluru office' or a recipient batch
  shipment_ref            text,          -- courier AWB / shipment ID
  courier                 text,
  tracking_url            text,
  parcel_count            int,
  dispatch_date           date,
  expected_delivery_date  date,
  actual_delivery_date    date,
  status                  text not null default 'pending'
                            check (status in ('pending', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered', 'exception', 'returned')),
  proof_of_delivery_path  text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint tracking_url_is_http check (tracking_url is null or tracking_url ~* '^https?://')
);
create trigger shipments_touch before update on public.shipments
  for each row execute function public.touch_updated_at();

create table public.shipment_updates (
  id           uuid primary key default gen_random_uuid(),
  shipment_id  uuid not null references public.shipments (id) on delete cascade,
  status       text not null,
  location     text,
  note         text,
  occurred_at  timestamptz not null default now(),
  source       text not null default 'manual' check (source in ('manual', 'courier_api'))
);

-- ---------------------------------------------------------------------------
-- Order updates & evidence (photos, documents) for the customer journey
-- ---------------------------------------------------------------------------
create table public.order_updates (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders (id) on delete cascade,
  milestone_code  text references public.milestone_definitions (code),
  title           text not null,
  body            text,
  visibility      text not null default 'customer' check (visibility in ('internal', 'customer')),
  -- [{path, kind: product|packaging|qc|final_box|dispatch, caption}] in 'order-files'
  media           jsonb not null default '[]',
  author          uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now()
);
create index order_updates_order_idx on public.order_updates (order_id, created_at desc);

-- Operational inputs for the delivery estimator (admin-maintained).
create table public.transit_lanes (
  id                uuid primary key default gen_random_uuid(),
  origin_city       text not null,
  destination_state text not null,
  destination_city  text,              -- NULL = whole state
  courier           text,
  min_days          int not null check (min_days >= 0),
  max_days          int not null check (max_days >= min_days),
  notes             text,
  is_active         boolean not null default true
);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.milestone_definitions enable row level security;
alter table public.order_fulfilment_milestones enable row level security;
alter table public.delivery_commitments enable row level security;
alter table public.order_delay_events enable row level security;
alter table public.communications_log enable row level security;
alter table public.notification_outbox enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.shipments enable row level security;
alter table public.shipment_updates enable row level security;
alter table public.order_updates enable row level security;
alter table public.transit_lanes enable row level security;

create policy milestone_defs_read on public.milestone_definitions for select using (true);
create policy milestone_defs_admin on public.milestone_definitions for all using (public.is_admin()) with check (public.is_admin());

create policy milestones_staff on public.order_fulfilment_milestones for all using (public.is_staff()) with check (public.is_staff());
create policy milestones_customer on public.order_fulfilment_milestones for select using (public.can_view_order(order_id));

create policy commitments_staff on public.delivery_commitments for all using (public.is_staff()) with check (public.is_staff());
create policy commitments_customer on public.delivery_commitments for select
  using (status <> 'superseded' and public.can_view_order(order_id));

create policy delays_staff on public.order_delay_events for all using (public.is_staff()) with check (public.is_staff());
create policy comms_staff on public.communications_log for all using (public.is_staff()) with check (public.is_staff());
create policy outbox_staff on public.notification_outbox for all using (public.is_staff()) with check (public.is_staff());

create policy prefs_self on public.notification_preferences for all
  using (user_id = auth.uid() or public.is_staff()) with check (user_id = auth.uid());

create policy shipments_staff on public.shipments for all using (public.is_staff()) with check (public.is_staff());
create policy shipments_customer on public.shipments for select using (public.can_view_order(order_id));
create policy shipment_updates_staff on public.shipment_updates for all using (public.is_staff()) with check (public.is_staff());
create policy shipment_updates_customer on public.shipment_updates for select
  using (exists (select 1 from public.shipments s where s.id = shipment_id and public.can_view_order(s.order_id)));

create policy order_updates_staff on public.order_updates for all using (public.is_staff()) with check (public.is_staff());
create policy order_updates_customer on public.order_updates for select
  using (visibility = 'customer' and public.can_view_order(order_id));

create policy transit_lanes_staff on public.transit_lanes for all using (public.is_staff()) with check (public.is_staff());
