-- =============================================================================
-- ARV Gifting platform · 0300 · Gift boxes, enquiries, quotations, orders
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Custom gift-box builder
-- ---------------------------------------------------------------------------
create table public.gift_boxes (
  id                          uuid primary key default gen_random_uuid(),
  owner_id                    uuid not null references auth.users (id) on delete cascade,
  org_id                      uuid references public.organisations (id) on delete set null,
  name                        text not null default 'My gift box',
  quantity                    int not null default 1 check (quantity > 0),
  packaging_option_id         uuid references public.packaging_options (id) on delete set null,
  brand_colours               text[] not null default '{}',
  -- [{option_id, value}] for packaging-level personalisation (sleeves, inserts, cards…)
  packaging_personalisation   jsonb not null default '[]',
  greeting_message            text,
  source                      text not null default 'builder' check (source in ('builder', 'ai_concept', 'gift_set', 'reorder')),
  ai_recommendation_id        uuid,
  status                      text not null default 'draft' check (status in ('draft', 'submitted')),
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);
create trigger gift_boxes_touch before update on public.gift_boxes
  for each row execute function public.touch_updated_at();

create table public.gift_box_items (
  id                  uuid primary key default gen_random_uuid(),
  gift_box_id         uuid not null references public.gift_boxes (id) on delete cascade,
  product_id          uuid not null references public.products (id) on delete restrict,
  qty_per_box         int not null default 1 check (qty_per_box > 0),
  -- [{option_id, value}] product-level personalisation (name, engraving, logo…)
  personalisation     jsonb not null default '[]',
  include_story_card  boolean not null default false,
  sort_order          int not null default 0
);
create index gift_box_items_box_idx on public.gift_box_items (gift_box_id);

-- ---------------------------------------------------------------------------
-- Corporate & bulk enquiries (anyone may submit; staff manage)
-- ---------------------------------------------------------------------------
create table public.enquiries (
  id                     uuid primary key default gen_random_uuid(),
  ref                    text unique,
  kind                   text not null default 'corporate'
                           check (kind in ('corporate', 'bulk', 'gift_box', 'region_themed', 'ai_concept', 'reorder')),
  user_id                uuid references auth.users (id) on delete set null,
  org_id                 uuid references public.organisations (id) on delete set null,
  company_name           text not null,
  contact_name           text not null,
  email                  text not null,
  phone                  text,
  industry               text,
  occasion               text,
  recipient_type         text,
  recipient_count        int check (recipient_count is null or recipient_count > 0),
  budget_per_gift        numeric(12, 2),
  total_budget           numeric(12, 2),
  delivery_location      text,
  destination_count      int,
  required_by            date,
  region_preference      text,     -- e.g. a Stories from India collection slug
  personalisation_notes  text,
  message                text,
  gift_box_id            uuid references public.gift_boxes (id) on delete set null,
  ai_recommendation_id   uuid,
  source_order_id        uuid,     -- for reorders
  status                 text not null default 'new'
                           check (status in ('new', 'in_review', 'quoted', 'won', 'lost', 'closed')),
  assigned_to            uuid references auth.users (id) on delete set null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create trigger enquiries_ref before insert on public.enquiries
  for each row execute function public.assign_reference('ENQ');
create trigger enquiries_touch before update on public.enquiries
  for each row execute function public.touch_updated_at();
create index enquiries_status_idx on public.enquiries (status, created_at desc);

-- ---------------------------------------------------------------------------
-- Events & weddings — a separate pipeline
-- ---------------------------------------------------------------------------
create table public.event_enquiries (
  id                          uuid primary key default gen_random_uuid(),
  ref                         text unique,
  kind                        text not null check (kind in ('event', 'wedding')),
  gifting_type                text,     -- e.g. 'delegate_kits', 'wedding_welcome_hampers'
  user_id                     uuid references auth.users (id) on delete set null,
  org_id                      uuid references public.organisations (id) on delete set null,
  event_name                  text not null,
  event_date                  date,
  location                    text,
  recipient_count             int check (recipient_count is null or recipient_count > 0),
  budget_per_gift             numeric(12, 2),
  theme                       text,
  personalisation_requirements text,
  delivery_deadline           date,
  -- [{label, city, address, recipients}]
  delivery_locations          jsonb not null default '[]',
  additional_requirements     text,
  contact_name                text not null,
  email                       text not null,
  phone                       text,
  status                      text not null default 'new'
                                check (status in ('new', 'in_review', 'quoted', 'won', 'lost', 'closed')),
  assigned_to                 uuid references auth.users (id) on delete set null,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);
create trigger event_enquiries_ref before insert on public.event_enquiries
  for each row execute function public.assign_reference('EVT');
create trigger event_enquiries_touch before update on public.event_enquiries
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Quotations
-- ---------------------------------------------------------------------------
create table public.quotations (
  id                 uuid primary key default gen_random_uuid(),
  ref                text unique,
  enquiry_id         uuid references public.enquiries (id) on delete set null,
  event_enquiry_id   uuid references public.event_enquiries (id) on delete set null,
  org_id             uuid references public.organisations (id) on delete set null,
  customer_user_id   uuid references auth.users (id) on delete set null,
  prepared_by        uuid references auth.users (id) on delete set null,
  title              text not null default 'Gifting proposal',
  status             text not null default 'draft'
                       check (status in ('draft', 'sent', 'accepted', 'declined', 'expired', 'superseded')),
  valid_until        date,
  recipient_count    int,
  subtotal           numeric(14, 2) not null default 0,
  discount           numeric(14, 2) not null default 0,
  tax_rate           numeric(5, 2) not null default 18,
  tax_amount         numeric(14, 2) not null default 0,
  total              numeric(14, 2) not null default 0,
  estimated_delivery date,          -- an estimate only; commitments live in delivery_commitments
  customer_notes     text,
  terms              text,
  sent_at            timestamptz,
  responded_at       timestamptz,
  responded_by       uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger quotations_ref before insert on public.quotations
  for each row execute function public.assign_reference('QUO');
create trigger quotations_touch before update on public.quotations
  for each row execute function public.touch_updated_at();

create table public.quotation_items (
  id             uuid primary key default gen_random_uuid(),
  quotation_id   uuid not null references public.quotations (id) on delete cascade,
  kind           text not null default 'product'
                   check (kind in ('product', 'packaging', 'personalisation', 'story_card', 'delivery', 'other')),
  product_id     uuid references public.products (id) on delete set null,
  description    text not null,
  qty            numeric(12, 2) not null default 1 check (qty > 0),
  unit_price     numeric(12, 2) not null default 0 check (unit_price >= 0),
  line_total     numeric(14, 2) generated always as (round(qty * unit_price, 2)) stored,
  sort_order     int not null default 0
);

-- Recalculate totals whenever lines change.
create or replace function public.recalc_quotation(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_sub numeric(14, 2);
begin
  select coalesce(sum(line_total), 0) into v_sub from public.quotation_items where quotation_id = p_id;
  update public.quotations
     set subtotal = v_sub,
         tax_amount = round(greatest(v_sub - discount, 0) * tax_rate / 100, 2),
         total = round(greatest(v_sub - discount, 0) * (1 + tax_rate / 100), 2)
   where id = p_id;
end $$;

create or replace function public.quotation_items_changed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.recalc_quotation(coalesce(new.quotation_id, old.quotation_id));
  return null;
end $$;
create trigger quotation_items_recalc after insert or update or delete on public.quotation_items
  for each row execute function public.quotation_items_changed();

create or replace function public.quotation_header_changed()
returns trigger language plpgsql as $$
begin
  if new.discount is distinct from old.discount or new.tax_rate is distinct from old.tax_rate then
    new.tax_amount := round(greatest(new.subtotal - new.discount, 0) * new.tax_rate / 100, 2);
    new.total := round(greatest(new.subtotal - new.discount, 0) * (1 + new.tax_rate / 100), 2);
  end if;
  return new;
end $$;
create trigger quotations_recalc before update on public.quotations
  for each row execute function public.quotation_header_changed();

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  ref                text unique,
  quotation_id       uuid references public.quotations (id) on delete set null,
  org_id             uuid references public.organisations (id) on delete set null,
  customer_user_id   uuid references auth.users (id) on delete set null,
  title              text not null,
  status             text not null default 'confirmed'
                       check (status in ('confirmed', 'in_progress', 'dispatched', 'delivered', 'on_hold', 'cancelled')),
  recipient_count    int,
  destination_count  int not null default 1,
  dispatch_city      text,
  delivery_location  text,
  requested_by       date,          -- what the customer asked for
  total              numeric(14, 2),
  current_milestone  text,
  is_delayed         boolean not null default false,
  created_by         uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger orders_ref before insert on public.orders
  for each row execute function public.assign_reference('ORD');
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();
create trigger orders_audit after insert or update or delete on public.orders
  for each row execute function public.write_audit();

create table public.order_items (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders (id) on delete cascade,
  product_id       uuid references public.products (id) on delete set null,
  description      text not null,
  qty              numeric(12, 2) not null check (qty > 0),
  unit_price       numeric(12, 2) not null default 0,
  personalisation  jsonb not null default '[]',
  sort_order       int not null default 0
);

create table public.order_documents (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid not null references public.orders (id) on delete cascade,
  kind                 text not null check (kind in ('quotation', 'invoice', 'proforma', 'dispatch', 'proof_of_delivery', 'qc_report', 'artwork', 'other')),
  title                text not null,
  storage_path         text not null,     -- in the private 'order-files' bucket
  visible_to_customer  boolean not null default false,
  uploaded_by          uuid references auth.users (id) on delete set null,
  created_at           timestamptz not null default now()
);

-- Internal notes on enquiries live in their own staff-only table so they can
-- never leak through a customer's read access to the enquiry row.
create table public.enquiry_notes (
  id                uuid primary key default gen_random_uuid(),
  enquiry_id        uuid references public.enquiries (id) on delete cascade,
  event_enquiry_id  uuid references public.event_enquiries (id) on delete cascade,
  body              text not null,
  author            uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  check (num_nonnulls(enquiry_id, event_enquiry_id) = 1)
);

-- Customer accepts or declines a sent quotation.
create or replace function public.respond_to_quotation(p_id uuid, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare q public.quotations;
begin
  select * into q from public.quotations where id = p_id for update;
  if not found then raise exception 'Quotation not found'; end if;
  if not (q.customer_user_id = auth.uid() or (q.org_id is not null and public.is_org_member(q.org_id))) then
    raise exception 'Not allowed';
  end if;
  if q.status <> 'sent' then raise exception 'This quotation can no longer be changed'; end if;
  if q.valid_until is not null and q.valid_until < current_date then
    update public.quotations set status = 'expired' where id = p_id;
    raise exception 'This quotation has expired';
  end if;
  update public.quotations
     set status = case when p_accept then 'accepted' else 'declined' end,
         responded_at = now(), responded_by = auth.uid()
   where id = p_id;
  return case when p_accept then 'accepted' else 'declined' end;
end $$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.gift_boxes enable row level security;
alter table public.gift_box_items enable row level security;
alter table public.enquiries enable row level security;
alter table public.event_enquiries enable row level security;
alter table public.quotations enable row level security;
alter table public.quotation_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_documents enable row level security;
alter table public.enquiry_notes enable row level security;
create policy enquiry_notes_staff on public.enquiry_notes for all using (public.is_staff()) with check (public.is_staff());

create policy gift_boxes_owner on public.gift_boxes for all
  using (owner_id = auth.uid() or public.is_staff())
  with check (owner_id = auth.uid() or public.is_staff());
create policy gift_box_items_owner on public.gift_box_items for all
  using (exists (select 1 from public.gift_boxes b where b.id = gift_box_id and (b.owner_id = auth.uid() or public.is_staff())))
  with check (exists (select 1 from public.gift_boxes b where b.id = gift_box_id and (b.owner_id = auth.uid() or public.is_staff())));

-- Anyone (signed in or not) may submit; they cannot set workflow fields.
create policy enquiries_submit on public.enquiries for insert
  with check (status = 'new' and assigned_to is null
              and (user_id is null or user_id = auth.uid())
              and (org_id is null or public.is_org_member(org_id)));
create policy enquiries_own_read on public.enquiries for select
  using (user_id = auth.uid() or (org_id is not null and public.is_org_member(org_id)) or public.is_staff());
create policy enquiries_staff_write on public.enquiries for update using (public.is_staff()) with check (public.is_staff());
create policy enquiries_staff_delete on public.enquiries for delete using (public.is_staff());

create policy event_enquiries_submit on public.event_enquiries for insert
  with check (status = 'new' and assigned_to is null
              and (user_id is null or user_id = auth.uid()));
create policy event_enquiries_own_read on public.event_enquiries for select
  using (user_id = auth.uid() or public.is_staff());
create policy event_enquiries_staff_write on public.event_enquiries for update using (public.is_staff()) with check (public.is_staff());
create policy event_enquiries_staff_delete on public.event_enquiries for delete using (public.is_staff());

create policy quotations_staff on public.quotations for all using (public.is_staff()) with check (public.is_staff());
create policy quotations_customer_read on public.quotations for select
  using (status <> 'draft' and (customer_user_id = auth.uid() or (org_id is not null and public.is_org_member(org_id))));
create policy quotation_items_staff on public.quotation_items for all using (public.is_staff()) with check (public.is_staff());
create policy quotation_items_customer_read on public.quotation_items for select
  using (exists (select 1 from public.quotations q where q.id = quotation_id and q.status <> 'draft'
                 and (q.customer_user_id = auth.uid() or (q.org_id is not null and public.is_org_member(q.org_id)))));

create or replace function public.can_view_order(p_order uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.orders o where o.id = p_order
      and (o.customer_user_id = auth.uid() or (o.org_id is not null and public.is_org_member(o.org_id))))
$$;

create policy orders_staff on public.orders for all using (public.is_staff()) with check (public.is_staff());
create policy orders_customer_read on public.orders for select using (public.can_view_order(id));
create policy order_items_staff on public.order_items for all using (public.is_staff()) with check (public.is_staff());
create policy order_items_customer_read on public.order_items for select using (public.can_view_order(order_id));
create policy order_documents_staff on public.order_documents for all using (public.is_staff()) with check (public.is_staff());
create policy order_documents_customer_read on public.order_documents for select
  using (visible_to_customer and public.can_view_order(order_id));
