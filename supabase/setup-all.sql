-- ARV Gifting: full database setup (all migrations + seed). Paste into Supabase SQL editor and Run, once, on a new project.

-- ===== migrations/20261221000100_foundation.sql =====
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

-- ===== migrations/20261221000200_catalogue.sql =====
-- =============================================================================
-- ARV Gifting platform · 0200 · Story-driven catalogue
-- Categories, collections (regional "Stories from India", "Beyond the Ordinary",
-- occasion), makers, products with stories and experiences, story cards,
-- personalisation options, packaging and suggested gift sets.
--
-- Truthfulness rule baked into the model: maker identity, impact and
-- sustainability claims carry a verification timestamp + source. The site only
-- shows such a claim when it has been verified (see *_verified_at columns).
-- =============================================================================

create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  name         text not null,
  description  text,
  parent_id    uuid references public.categories (id) on delete set null,
  -- Groups categories into storefront experiences, e.g. 'beyond_the_ordinary'.
  group_key    text,
  sort_order   int not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now()
);

create table public.collections (
  id                     uuid primary key default gen_random_uuid(),
  slug                   text not null unique,
  kind                   text not null check (kind in ('regional', 'experiential', 'occasion', 'curated')),
  name                   text not null,
  tagline                text,
  -- Regional collections
  region_name            text,            -- e.g. 'Karnataka', 'Northeast India'
  introduction           text,
  cultural_background    text,
  packaging_inspiration  text,
  relevant_occasions     text[] not null default '{}',
  hero_image_url         text,
  -- Experiential collections are tied to a use case such as 'onboarding'
  use_case               text,
  is_published           boolean not null default false,
  sort_order             int not null default 0,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create trigger collections_touch before update on public.collections
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Makers & artisans (public profiles — never invented; admins create them)
-- ---------------------------------------------------------------------------
create table public.makers (
  id                      uuid primary key default gen_random_uuid(),
  slug                    text not null unique,
  name                    text not null,
  maker_type              text not null default 'individual'
                            check (maker_type in ('individual', 'family_workshop', 'cooperative', 'self_help_group', 'social_enterprise', 'company', 'ngo')),
  photo_url               text,
  collection_id           uuid references public.collections (id) on delete set null,  -- regional collection
  state                   text,
  city                    text,
  background_story        text,
  craft_specialisation    text,
  organisation_details    text,
  women_led               boolean not null default false,
  -- Impact text is shown publicly only when verified_at is set.
  impact_summary          text,
  impact_source           text,
  impact_verified_at      timestamptz,
  consent_to_publish      boolean not null default false,  -- maker agreed to a public profile
  is_published            boolean not null default false,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint makers_publish_needs_consent check (not is_published or consent_to_publish)
);
create trigger makers_touch before update on public.makers
  for each row execute function public.touch_updated_at();

create table public.maker_stories (
  id            uuid primary key default gen_random_uuid(),
  maker_id      uuid not null references public.makers (id) on delete cascade,
  title         text not null,
  body          text not null,
  media_url     text,
  sort_order    int not null default 0,
  is_published  boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
create table public.products (
  id                     uuid primary key default gen_random_uuid(),
  slug                   text not null unique,
  name                   text not null,
  short_description      text,
  description            text,
  category_id            uuid references public.categories (id) on delete set null,
  maker_id               uuid references public.makers (id) on delete set null,
  -- Price shown to customers and used by the AI consultant. NULL = price on request;
  -- such products are never priced by the AI.
  price_inr              numeric(12, 2) check (price_inr is null or price_inr >= 0),
  min_order_qty          int not null default 1 check (min_order_qty >= 1),
  stock_status           text not null default 'made_to_order'
                           check (stock_status in ('in_stock', 'made_to_order', 'limited', 'unavailable')),
  available_qty          int check (available_qty is null or available_qty >= 0),
  -- Typical production lead time when no vendor data is recorded.
  production_lead_days   int check (production_lead_days is null or production_lead_days >= 0),
  occasions              text[] not null default '{}',
  recipient_types        text[] not null default '{}',
  colours                text[] not null default '{}',
  tags                   text[] not null default '{}',
  weight_grams           int,
  dimensions             text,
  is_published           boolean not null default false,
  is_featured            boolean not null default false,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
create index products_category_idx on public.products (category_id);
create index products_maker_idx on public.products (maker_id);

create table public.product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  url         text not null,
  alt         text not null default '',
  kind        text not null default 'product' check (kind in ('product', 'detail', 'in_use', 'maker', 'packaging')),
  sort_order  int not null default 0
);
create index product_images_product_idx on public.product_images (product_id);

create table public.product_collections (
  product_id     uuid not null references public.products (id) on delete cascade,
  collection_id  uuid not null references public.collections (id) on delete cascade,
  sort_order     int not null default 0,
  primary key (product_id, collection_id)
);

-- Storytelling attributes (one row per product that has a story)
create table public.product_stories (
  product_id                 uuid primary key references public.products (id) on delete cascade,
  origin_collection_id       uuid references public.collections (id) on delete set null,  -- regional collection
  state                      text,
  city                       text,
  craft_tradition            text,
  cultural_significance      text,
  materials                  text[] not null default '{}',
  manufacturing_process      text,
  social_impact              text,
  women_led_source           boolean not null default false,
  handmade                   boolean not null default false,
  sustainability_attributes  text[] not null default '{}',
  -- Sustainability attributes are only displayed when verified.
  sustainability_verified_at timestamptz,
  sustainability_source      text,
  story                      text,
  updated_at                 timestamptz not null default now()
);
create trigger product_stories_touch before update on public.product_stories
  for each row execute function public.touch_updated_at();

-- "Beyond the Ordinary" experience attributes
create table public.product_experiences (
  product_id               uuid primary key references public.products (id) on delete cascade,
  what_recipient_does      text,
  why_memorable            text,
  suitable_for             text[] not null default '{}',
  personalisation_ideas    text,
  supports_team_interaction boolean not null default false,
  group_size_min           int,
  group_size_max           int,
  duration_minutes         int,
  gift_box_notes           text,
  updated_at               timestamptz not null default now()
);
create trigger product_experiences_touch before update on public.product_experiences
  for each row execute function public.touch_updated_at();

-- Physical story card that can travel in the box with a product
create table public.story_cards (
  id                 uuid primary key default gen_random_uuid(),
  product_id         uuid not null unique references public.products (id) on delete cascade,
  heading            text not null,
  maker_name         text,
  region             text,
  short_story        text not null,
  craft_description  text,
  include_qr         boolean not null default true,  -- QR links to the maker's public profile
  addon_price_inr    numeric(10, 2) check (addon_price_inr is null or addon_price_inr >= 0),
  is_active          boolean not null default true,
  updated_at         timestamptz not null default now()
);
create trigger story_cards_touch before update on public.story_cards
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Personalisation engine
-- ---------------------------------------------------------------------------
create table public.personalisation_options (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique,
  name             text not null,
  description      text,
  scope            text not null check (scope in ('product', 'packaging', 'recipient')),
  kind             text not null check (kind in (
                     'name', 'initials', 'message', 'engraving', 'printing', 'embroidery', 'logo',
                     'brand_colours', 'custom_box', 'printed_sleeve', 'sticker', 'insert', 'greeting_card', 'story_card')),
  input_type       text not null default 'text' check (input_type in ('text', 'textarea', 'colour', 'file', 'toggle')),
  max_chars        int,
  requires_artwork boolean not null default false,
  price_inr        numeric(10, 2) check (price_inr is null or price_inr >= 0),  -- NULL = quoted
  price_basis      text not null default 'per_unit' check (price_basis in ('per_unit', 'per_order')),
  setup_fee_inr    numeric(10, 2) check (setup_fee_inr is null or setup_fee_inr >= 0),
  lead_days        int,
  is_active        boolean not null default true,
  sort_order       int not null default 0,
  created_at       timestamptz not null default now()
);

create table public.product_personalisation_options (
  product_id        uuid not null references public.products (id) on delete cascade,
  option_id         uuid not null references public.personalisation_options (id) on delete cascade,
  price_override    numeric(10, 2),
  lead_days_override int,
  primary key (product_id, option_id)
);

create table public.packaging_options (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  description  text,
  image_url    text,
  price_inr    numeric(10, 2) check (price_inr is null or price_inr >= 0),
  lead_days    int,
  supports_brand_colours boolean not null default false,
  is_active    boolean not null default true,
  sort_order   int not null default 0
);

-- Suggested gift combinations shown on collection pages
create table public.gift_sets (
  id             uuid primary key default gen_random_uuid(),
  collection_id  uuid references public.collections (id) on delete cascade,
  name           text not null,
  description    text,
  occasion       text,
  is_published   boolean not null default true,
  sort_order     int not null default 0
);
create table public.gift_set_items (
  gift_set_id  uuid not null references public.gift_sets (id) on delete cascade,
  product_id   uuid not null references public.products (id) on delete cascade,
  qty          int not null default 1 check (qty > 0),
  primary key (gift_set_id, product_id)
);

-- ---------------------------------------------------------------------------
-- Public catalogue view: only published products with verified claims exposed.
-- security_invoker so the caller's RLS applies.
-- ---------------------------------------------------------------------------
create view public.catalogue_products with (security_invoker = true) as
select
  p.id, p.slug, p.name, p.short_description, p.price_inr, p.min_order_qty, p.stock_status,
  p.occasions, p.recipient_types, p.colours, p.tags, p.is_featured,
  c.slug as category_slug, c.name as category_name, c.group_key as category_group,
  m.slug as maker_slug, m.name as maker_name,
  s.handmade, s.women_led_source, s.craft_tradition, s.state as origin_state,
  rc.slug as region_slug, rc.name as region_name,
  e.supports_team_interaction,
  (select url from public.product_images i where i.product_id = p.id order by sort_order limit 1) as image_url,
  (select alt from public.product_images i where i.product_id = p.id order by sort_order limit 1) as image_alt,
  p.created_at
from public.products p
left join public.categories c on c.id = p.category_id
left join public.makers m on m.id = p.maker_id and m.is_published
left join public.product_stories s on s.product_id = p.id
left join public.collections rc on rc.id = s.origin_collection_id and rc.kind = 'regional'
left join public.product_experiences e on e.product_id = p.id
where p.is_published;

-- ---------------------------------------------------------------------------
-- RLS: public can read what is published; staff manage everything.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['categories', 'collections', 'makers', 'maker_stories', 'products', 'product_images',
                           'product_collections', 'product_stories', 'product_experiences', 'story_cards',
                           'personalisation_options', 'product_personalisation_options', 'packaging_options',
                           'gift_sets', 'gift_set_items']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all using (public.is_staff()) with check (public.is_staff())',
                   t || '_staff_all', t);
  end loop;
end $$;

create policy categories_public on public.categories for select using (is_published);
create policy collections_public on public.collections for select using (is_published);
create policy makers_public on public.makers for select using (is_published);
create policy maker_stories_public on public.maker_stories for select
  using (is_published and exists (select 1 from public.makers m where m.id = maker_id and m.is_published));
create policy products_public on public.products for select using (is_published);
create policy product_images_public on public.product_images for select
  using (exists (select 1 from public.products p where p.id = product_id and p.is_published));
create policy product_collections_public on public.product_collections for select
  using (exists (select 1 from public.products p where p.id = product_id and p.is_published));
create policy product_stories_public on public.product_stories for select
  using (exists (select 1 from public.products p where p.id = product_id and p.is_published));
create policy product_experiences_public on public.product_experiences for select
  using (exists (select 1 from public.products p where p.id = product_id and p.is_published));
create policy story_cards_public on public.story_cards for select
  using (is_active and exists (select 1 from public.products p where p.id = product_id and p.is_published));
create policy personalisation_options_public on public.personalisation_options for select using (is_active);
create policy ppo_public on public.product_personalisation_options for select using (true);
create policy packaging_public on public.packaging_options for select using (is_active);
create policy gift_sets_public on public.gift_sets for select using (is_published);
create policy gift_set_items_public on public.gift_set_items for select using (true);

-- ===== migrations/20261221000300_commerce.sql =====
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

-- ===== migrations/20261221000400_ai_consultant.sql =====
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

-- ===== migrations/20261221000500_vendors.sql =====
-- =============================================================================
-- ARV Gifting platform · 0500 · Vendor & sourcing management (INTERNAL ONLY)
-- Every table here is staff-only. Nothing is readable by customers or the
-- public; customer-facing features (e.g. delivery estimates) read vendor data
-- on the server and expose only aggregates.
-- =============================================================================

create table public.vendors (
  id                       uuid primary key default gen_random_uuid(),
  name                     text not null,
  company                  text,
  contact_person           text,
  phone                    text,
  email                    text,
  address                  text,
  region                   text,
  state                    text,
  city                     text,
  product_categories       text[] not null default '{}',
  min_order_qty            int,
  production_capacity_per_week int,
  avg_lead_days            int,
  quality_rating           numeric(2, 1) check (quality_rating is null or quality_rating between 0 and 5),
  reliability_rating       numeric(2, 1) check (reliability_rating is null or reliability_rating between 0 and 5),
  payment_terms            text,
  customisation_capabilities text,
  maker_id                 uuid references public.makers (id) on delete set null,  -- when the vendor is also a public maker
  status                   text not null default 'onboarding' check (status in ('onboarding', 'active', 'inactive')),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create trigger vendors_touch before update on public.vendors
  for each row execute function public.touch_updated_at();
create trigger vendors_audit after insert or update or delete on public.vendors
  for each row execute function public.write_audit();

create table public.vendor_documents (
  id            uuid primary key default gen_random_uuid(),
  vendor_id     uuid not null references public.vendors (id) on delete cascade,
  kind          text not null default 'other'
                  check (kind in ('gst_certificate', 'pan', 'msme', 'agreement', 'bank_details', 'catalogue', 'certification', 'other')),
  title         text not null,
  storage_path  text not null,           -- private 'vendor-files' bucket
  expires_on    date,
  uploaded_by   uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now()
);

-- Product sourcing: which vendors can supply a product and at what cost.
create table public.vendor_products (
  id                 uuid primary key default gen_random_uuid(),
  vendor_id          uuid not null references public.vendors (id) on delete cascade,
  product_id         uuid not null references public.products (id) on delete cascade,
  vendor_sku         text,
  unit_cost_inr      numeric(12, 2) check (unit_cost_inr is null or unit_cost_inr >= 0),
  min_order_qty      int,
  lead_days          int check (lead_days is null or lead_days >= 0),
  capacity_per_week  int check (capacity_per_week is null or capacity_per_week > 0),
  is_preferred       boolean not null default false,
  is_active          boolean not null default true,
  notes              text,
  updated_at         timestamptz not null default now(),
  unique (vendor_id, product_id)
);
create trigger vendor_products_touch before update on public.vendor_products
  for each row execute function public.touch_updated_at();
create index vendor_products_product_idx on public.vendor_products (product_id);

create table public.vendor_quotes (
  id             uuid primary key default gen_random_uuid(),
  vendor_id      uuid not null references public.vendors (id) on delete cascade,
  product_id     uuid references public.products (id) on delete set null,
  enquiry_id     uuid references public.enquiries (id) on delete set null,
  order_id       uuid references public.orders (id) on delete set null,
  quote_ref      text,
  qty            int,
  unit_cost_inr  numeric(12, 2),
  lead_days      int,
  valid_until    date,
  document_path  text,
  status         text not null default 'received' check (status in ('requested', 'received', 'accepted', 'rejected', 'expired')),
  notes          text,
  recorded_by    uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now()
);

-- Scorecard entries (1–5 on each dimension), optionally tied to an order.
create table public.vendor_performance (
  id              uuid primary key default gen_random_uuid(),
  vendor_id       uuid not null references public.vendors (id) on delete cascade,
  order_id        uuid references public.orders (id) on delete set null,
  quality         smallint check (quality between 1 and 5),
  pricing         smallint check (pricing between 1 and 5),
  reliability     smallint check (reliability between 1 and 5),
  communication   smallint check (communication between 1 and 5),
  customisation   smallint check (customisation between 1 and 5),
  capacity        smallint check (capacity between 1 and 5),
  delivered_on_time boolean,
  notes           text,
  recorded_by     uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now()
);

create table public.vendor_notes (
  id          uuid primary key default gen_random_uuid(),
  vendor_id   uuid not null references public.vendors (id) on delete cascade,
  body        text not null,
  author      uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.supplier_issues (
  id           uuid primary key default gen_random_uuid(),
  vendor_id    uuid not null references public.vendors (id) on delete cascade,
  order_id     uuid references public.orders (id) on delete set null,
  product_id   uuid references public.products (id) on delete set null,
  severity     text not null default 'medium' check (severity in ('low', 'medium', 'high', 'critical')),
  category     text not null default 'quality' check (category in ('quality', 'delay', 'quantity', 'communication', 'pricing', 'other')),
  description  text not null,
  resolution   text,
  status       text not null default 'open' check (status in ('open', 'resolved')),
  recorded_by  uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz
);

create table public.quality_checks (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid references public.orders (id) on delete cascade,
  vendor_id        uuid references public.vendors (id) on delete set null,
  product_id       uuid references public.products (id) on delete set null,
  stage            text not null check (stage in ('incoming', 'personalisation', 'packaging', 'final')),
  result           text not null check (result in ('pass', 'fail', 'conditional')),
  sample_size      int,
  defects_found    int not null default 0,
  checklist        jsonb not null default '[]',   -- [{item, ok, note}]
  photo_paths      text[] not null default '{}',  -- private 'order-files' bucket
  notes            text,
  checked_by       uuid references auth.users (id) on delete set null,
  checked_at       timestamptz not null default now()
);
create index quality_checks_order_idx on public.quality_checks (order_id);

-- Internal scorecard: averages + issue counts + QC pass rate.
create view public.vendor_scorecards with (security_invoker = true) as
select
  v.id as vendor_id, v.name, v.status,
  count(distinct p.id)                                as reviews,
  round(avg(p.quality), 2)                            as quality,
  round(avg(p.pricing), 2)                            as pricing,
  round(avg(p.reliability), 2)                        as reliability,
  round(avg(p.communication), 2)                      as communication,
  round(avg(p.customisation), 2)                      as customisation,
  round(avg(p.capacity), 2)                           as capacity,
  round((coalesce(avg(p.quality), 0) + coalesce(avg(p.pricing), 0) + coalesce(avg(p.reliability), 0)
       + coalesce(avg(p.communication), 0) + coalesce(avg(p.customisation), 0) + coalesce(avg(p.capacity), 0))
       / nullif((avg(p.quality) is not null)::int + (avg(p.pricing) is not null)::int + (avg(p.reliability) is not null)::int
              + (avg(p.communication) is not null)::int + (avg(p.customisation) is not null)::int + (avg(p.capacity) is not null)::int, 0), 2)
                                                      as overall,
  round(100.0 * count(*) filter (where p.delivered_on_time) / nullif(count(*) filter (where p.delivered_on_time is not null), 0), 1)
                                                      as on_time_pct,
  (select count(*) from public.supplier_issues i where i.vendor_id = v.id and i.status = 'open') as open_issues,
  (select count(*) from public.supplier_issues i where i.vendor_id = v.id)                       as total_issues,
  (select round(100.0 * count(*) filter (where q.result = 'pass') / nullif(count(*), 0), 1)
     from public.quality_checks q where q.vendor_id = v.id)                                       as qc_pass_pct
from public.vendors v
left join public.vendor_performance p on p.vendor_id = v.id
group by v.id;

-- Sourcing comparison per product.
create view public.sourcing_options with (security_invoker = true) as
select vp.product_id, pr.name as product_name, pr.price_inr as sell_price_inr,
       vp.vendor_id, v.name as vendor_name, v.status as vendor_status,
       vp.unit_cost_inr, vp.min_order_qty, vp.lead_days, vp.capacity_per_week, vp.is_preferred, vp.is_active,
       case when pr.price_inr > 0 and vp.unit_cost_inr is not null
            then round(100 * (pr.price_inr - vp.unit_cost_inr) / pr.price_inr, 1) end as gross_margin_pct,
       sc.overall as vendor_score
from public.vendor_products vp
join public.vendors v on v.id = vp.vendor_id
join public.products pr on pr.id = vp.product_id
left join public.vendor_scorecards sc on sc.vendor_id = vp.vendor_id;

do $$
declare t text;
begin
  foreach t in array array['vendors', 'vendor_documents', 'vendor_products', 'vendor_quotes',
                           'vendor_performance', 'vendor_notes', 'supplier_issues', 'quality_checks']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all using (public.is_staff()) with check (public.is_staff())',
                   t || '_staff_only', t);
  end loop;
end $$;

-- ===== migrations/20261221000600_fulfilment.sql =====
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

-- ===== migrations/20261221000700_recipients_storage_analytics.sql =====
-- =============================================================================
-- ARV Gifting platform · 0700 · Recipient personalisation, storage, analytics, reorder
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Recipient spreadsheets (bulk personalisation). Personal data: access is
-- limited to staff and organisation members with can_manage_recipients, and
-- every upload carries a retention date after which rows are purged.
-- ---------------------------------------------------------------------------
create table public.recipient_uploads (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid references public.organisations (id) on delete cascade,
  order_id         uuid references public.orders (id) on delete cascade,
  enquiry_id       uuid references public.enquiries (id) on delete cascade,
  uploaded_by      uuid references auth.users (id) on delete set null,
  file_name        text not null,
  row_count        int not null default 0,
  valid_count      int not null default 0,
  error_count      int not null default 0,
  errors           jsonb not null default '[]',   -- [{row, field, message}]
  status           text not null default 'validated'
                     check (status in ('validated', 'rejected', 'accepted', 'purged')),
  retention_until  date not null default (current_date + 180),
  created_at       timestamptz not null default now(),
  check (num_nonnulls(order_id, enquiry_id) >= 1)
);

create table public.recipient_personalisations (
  id               uuid primary key default gen_random_uuid(),
  upload_id        uuid not null references public.recipient_uploads (id) on delete cascade,
  org_id           uuid references public.organisations (id) on delete cascade,
  order_id         uuid references public.orders (id) on delete cascade,
  row_number       int not null,
  recipient_name   text not null,
  address_line1    text not null,
  address_line2    text,
  city             text not null,
  state            text not null,
  postcode         text not null,
  phone            text,
  personal_message text,
  product_variant  text,
  extra            jsonb not null default '{}',   -- other approved personalisation fields
  shipment_id      uuid references public.shipments (id) on delete set null,
  created_at       timestamptz not null default now()
);
create index recipient_personalisations_upload_idx on public.recipient_personalisations (upload_id);
create index recipient_personalisations_order_idx on public.recipient_personalisations (order_id);

alter table public.recipient_uploads enable row level security;
alter table public.recipient_personalisations enable row level security;

create or replace function public.can_access_recipient_upload(p_upload uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.recipient_uploads u
    where u.id = p_upload and u.org_id is not null and public.can_manage_recipients(u.org_id))
$$;

create policy recipient_uploads_access on public.recipient_uploads for select
  using (public.is_staff() or (org_id is not null and public.can_manage_recipients(org_id)));
create policy recipient_uploads_staff on public.recipient_uploads for all
  using (public.is_staff()) with check (public.is_staff());
create policy recipient_rows_access on public.recipient_personalisations for select
  using (public.can_access_recipient_upload(upload_id));
create policy recipient_rows_staff on public.recipient_personalisations for all
  using (public.is_staff()) with check (public.is_staff());
-- Inserts from customers go through the server (validated, service role).

-- Retention: delete personal rows once retention_until has passed.
-- Schedule daily with pg_cron:  select cron.schedule('purge-recipients', '15 2 * * *', 'select public.purge_expired_recipient_data()');
create or replace function public.purge_expired_recipient_data()
returns int language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  with expired as (
    select id from public.recipient_uploads where retention_until < current_date and status <> 'purged'
  ), del as (
    delete from public.recipient_personalisations r using expired e where r.upload_id = e.id returning r.id
  )
  select count(*) into v_count from del;
  update public.recipient_uploads set status = 'purged', errors = '[]'
   where retention_until < current_date and status <> 'purged';
  insert into public.audit_log (table_name, action, detail)
  values ('recipient_personalisations', 'purge', jsonb_build_object('rows', v_count));
  return v_count;
end $$;

-- ---------------------------------------------------------------------------
-- Reorder: a customer turns a past order into a new enquiry in one click.
-- ---------------------------------------------------------------------------
create or replace function public.request_reorder(p_order uuid, p_quantity int default null, p_required_by date default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare o public.orders; v_enquiry uuid; v_email text; v_name text; v_company text;
begin
  if not public.can_view_order(p_order) then raise exception 'Not allowed'; end if;
  select * into o from public.orders where id = p_order;
  select email, coalesce(nullif(full_name, ''), email) into v_email, v_name from public.profiles where id = auth.uid();
  select name into v_company from public.organisations where id = o.org_id;
  insert into public.enquiries (kind, user_id, org_id, company_name, contact_name, email, recipient_count,
                                delivery_location, required_by, message, source_order_id)
  values ('reorder', auth.uid(), o.org_id, coalesce(v_company, 'Reorder'), v_name, v_email,
          coalesce(p_quantity, o.recipient_count), o.delivery_location, p_required_by,
          'Reorder of ' || o.ref || ' — ' || o.title, o.id)
  returning id into v_enquiry;
  return v_enquiry;
end $$;

-- ---------------------------------------------------------------------------
-- Analytics views (staff only through RLS on the underlying tables)
-- ---------------------------------------------------------------------------
create view public.analytics_pipeline with (security_invoker = true) as
select date_trunc('month', created_at)::date as month, 'corporate' as pipeline, status, count(*) as enquiries,
       sum(recipient_count) as recipients
from public.enquiries group by 1, 2, 3
union all
select date_trunc('month', created_at)::date, kind, status, count(*), sum(recipient_count)
from public.event_enquiries group by 1, 2, 3;

create view public.analytics_quotes with (security_invoker = true) as
select date_trunc('month', created_at)::date as month, status, count(*) as quotations, sum(total) as value_inr
from public.quotations group by 1, 2;

create view public.analytics_delivery with (security_invoker = true) as
select o.id as order_id, o.ref, o.status, o.is_delayed,
       c.committed_date, c.is_guaranteed,
       (select max(s.actual_delivery_date) from public.shipments s where s.order_id = o.id) as delivered_on,
       case when c.committed_date is null then null
            when o.status <> 'delivered' then null
            else (select max(s.actual_delivery_date) from public.shipments s where s.order_id = o.id) <= c.committed_date end
         as on_time
from public.orders o
left join public.current_delivery_commitments c on c.order_id = o.id;

-- ---------------------------------------------------------------------------
-- Storage buckets & policies
--   catalogue      public  product, maker, collection imagery
--   order-files    private evidence photos & documents, path: <order_id>/...
--   vendor-files   private vendor documents, staff only
--   recipient-files private raw recipient spreadsheets, staff only
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values
  ('catalogue', 'catalogue', true),
  ('order-files', 'order-files', false),
  ('vendor-files', 'vendor-files', false),
  ('recipient-files', 'recipient-files', false)
on conflict (id) do nothing;

create policy catalogue_public_read on storage.objects for select using (bucket_id = 'catalogue');
create policy catalogue_staff_write on storage.objects for all
  using (bucket_id = 'catalogue' and public.is_staff()) with check (bucket_id = 'catalogue' and public.is_staff());

create policy order_files_staff on storage.objects for all
  using (bucket_id = 'order-files' and public.is_staff()) with check (bucket_id = 'order-files' and public.is_staff());
-- Customers can read an order file only when it is attached to a customer-visible update or document.
create policy order_files_customer_read on storage.objects for select using (
  bucket_id = 'order-files'
  and public.can_view_order(((storage.foldername(name))[1])::uuid)
  and (
    exists (select 1 from public.order_documents d where d.storage_path = name and d.visible_to_customer)
    or exists (select 1 from public.order_updates u, jsonb_array_elements(u.media) m
               where u.visibility = 'customer' and m ->> 'path' = name)
    or exists (select 1 from public.shipments s where s.proof_of_delivery_path = name)
  ));

create policy vendor_files_staff on storage.objects for all
  using (bucket_id = 'vendor-files' and public.is_staff()) with check (bucket_id = 'vendor-files' and public.is_staff());
create policy recipient_files_staff on storage.objects for all
  using (bucket_id = 'recipient-files' and public.is_staff()) with check (bucket_id = 'recipient-files' and public.is_staff());

-- ===== migrations/20261221000800_function_privileges.sql =====
-- Internal SECURITY DEFINER helpers must not be callable through the API.
-- Postgres grants EXECUTE to PUBLIC by default (and Supabase also grants it
-- to anon/authenticated), so revoke it and allow only the service role.
-- Trigger functions cannot be called directly and are left as they are.

revoke execute on function public.next_reference(text)              from public, anon, authenticated;
revoke execute on function public.recalc_quotation(uuid)            from public, anon, authenticated;
revoke execute on function public.purge_expired_recipient_data()    from public, anon, authenticated;

grant execute on function public.next_reference(text)               to service_role;
grant execute on function public.recalc_quotation(uuid)             to service_role;
grant execute on function public.purge_expired_recipient_data()     to service_role;

-- ===== migrations/20261221000900_api_grants.sql =====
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

-- ===== migrations/20261221001000_bucket_limits.sql =====
-- Files upload straight from the browser to Storage, so enforce size and
-- type on the buckets themselves (the app checks too, but this is the guard).
update storage.buckets
   set file_size_limit = 10485760,  -- 10 MB
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
 where id in ('order-files', 'vendor-files');

update storage.buckets
   set file_size_limit = 8388608,   -- 8 MB
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'catalogue';

update storage.buckets
   set file_size_limit = 4194304,   -- 4 MB
       allowed_mime_types = array['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel']
 where id = 'recipient-files';

-- ===== seed.sql =====
-- =============================================================================
-- ARV Gifting platform · reference data
-- Contains NO products, makers, vendors, prices or impact claims: those are
-- business data your team enters in the admin dashboard. Regional collection
-- text describes publicly documented craft traditions only, and makes no claim
-- that any supplier from that region has been onboarded. Review before launch.
-- =============================================================================

-- Fulfilment workflow ---------------------------------------------------------
insert into public.milestone_definitions (code, position, label, customer_label, description, default_days) values
  ('order_confirmed',     1,  'Order confirmed',        'Order confirmed',  'Quotation accepted and order created.', 0),
  ('vendor_procurement',  2,  'Vendor procurement',     'Product sourcing', 'Products ordered from makers and vendors.', 3),
  ('products_received',   3,  'Products received',      'Product sourcing', 'All products received at the studio.', 1),
  ('quality_inspection',  4,  'Quality inspection',     'Quality check',    'Incoming quality inspection of every product.', 1),
  ('personalisation',     5,  'Personalisation & branding', 'Personalisation', 'Names, engraving, printing and branding applied.', 2),
  ('packaging',           6,  'Packaging',              'Packaging',        'Boxes assembled with inserts and story cards.', 2),
  ('final_qc',            7,  'Final quality approval', 'Final quality approval',    'Final box-level inspection and approval.', 1),
  ('dispatched',          8,  'Dispatch',               'Dispatched',       'Handed to the courier partner.', 0),
  ('in_transit',          9,  'In transit',             'Dispatched',       'On the way to the delivery location(s).', 2),
  ('delivered',           10, 'Delivered',              'Delivered',        'Delivered and confirmed.', 0)
on conflict (code) do nothing;

-- Delivery estimator inputs (operational defaults — review these) -------------
insert into public.app_settings (key, value, description) values
  ('estimator', '{
     "default_dispatch_city": null,
     "working_days": [1, 2, 3, 4, 5, 6],
     "stock_pick_days": 1,
     "quality_inspection_days": 1,
     "personalisation_units_per_day": 200,
     "personalisation_min_days": 1,
     "packing_boxes_per_day": 150,
     "final_qc_days": 1,
     "dispatch_buffer_days": 1,
     "extra_days_per_10_destinations": 1
   }', 'Inputs used to estimate delivery dates. Estimates are never shown as commitments.'),
  ('recipient_data', '{"retention_days": 180}', 'How long recipient personal data is kept after upload.'),
  ('notifications', '{"email_enabled": true, "whatsapp_enabled": true}', 'Channels the team wants to use when integrations are configured.')
on conflict (key) do nothing;

-- Categories ------------------------------------------------------------------
insert into public.categories (slug, name, description, group_key, sort_order) values
  ('hampers',            'Curated hampers',          'Ready-curated gift hampers.', 'core', 10),
  ('gourmet',            'Gourmet & dry fruits',     'Dry fruits, teas, coffees and artisanal food.', 'core', 20),
  ('home-decor',         'Home & décor',             'Décor, lighting and keepsakes for the home.', 'core', 30),
  ('textiles',           'Textiles & accessories',   'Stoles, throws, bags and wearable craft.', 'core', 40),
  ('desk-and-work',      'Desk & work',              'Useful things for the workday.', 'core', 50),
  ('wellness',           'Wellness',                 'Self-care and wellbeing.', 'core', 60),
  ('puzzles-brain-games','Puzzles & brain games',    'Jigsaws, logic puzzles and brain teasers.', 'beyond_the_ordinary', 110),
  ('art-painting-kits',  'Art & painting kits',      'Everything needed to make something beautiful.', 'beyond_the_ordinary', 120),
  ('diy-creative-kits',  'DIY creative kits',        'Make-it-yourself craft kits.', 'beyond_the_ordinary', 130),
  ('card-games-rummy',   'Card games & rummy sets',  'Card games and premium rummy sets.', 'beyond_the_ordinary', 140),
  ('board-games',        'Board games',              'Board games for teams, families and friends.', 'beyond_the_ordinary', 150),
  ('personalised-games', 'Personalised games',       'Games made around your brand, team or story.', 'beyond_the_ordinary', 160),
  ('interactive-experiences', 'Interactive experiences', 'Workshops, sessions and experiences to share.', 'beyond_the_ordinary', 170),
  ('creative-desk',      'Creative desk accessories','Desk objects that spark play and focus.', 'beyond_the_ordinary', 180),
  ('hobby-kits',         'Hobby kits',               'Start a new hobby: gardening, brewing, journaling and more.', 'beyond_the_ordinary', 190),
  ('team-activity-kits', 'Team activity kits',       'Kits designed for groups to do together.', 'beyond_the_ordinary', 200)
on conflict (slug) do nothing;

-- Stories from India: regional collections ------------------------------------
insert into public.collections (slug, kind, name, tagline, region_name, introduction, cultural_background, packaging_inspiration, relevant_occasions, is_published, sort_order) values
  ('rajasthan', 'regional', 'Rajasthan', 'Colour, pattern and the patience of the hand block.', 'Rajasthan',
   'A collection inspired by Rajasthan''s textile and craft traditions, where pattern is carved, printed and dyed by hand.',
   'Rajasthan is known for hand block printing — towns such as Sanganer and Bagru have long been associated with it — where carved wooden blocks stamp repeating motifs onto cloth. The region is also known for bandhani tie-dye and for Jaipur''s blue pottery.',
   'Indigo and madder tones, block-printed fabric wraps, a carved-block motif on the lid.',
   array['Diwali', 'Client appreciation', 'Weddings', 'Conferences'], true, 10),
  ('kashmir', 'regional', 'Kashmir', 'Painted papier-mâché and the warmth of the valley.', 'Kashmir',
   'A collection inspired by Kashmir''s fine, detailed crafts.',
   'Kashmiri papier-mâché is made by layering paper pulp into forms, then painting it by hand with intricate floral motifs. The region is also known for walnut-wood carving, sozni needlework and pashmina weaving.',
   'Deep jewel tones, floral chinar-leaf motifs, a lined keepsake box.',
   array['Winter gifting', 'Leadership gifting', 'Weddings'], true, 20),
  ('karnataka', 'regional', 'Karnataka', 'Lacquered toys, sandalwood and the art of play.', 'Karnataka',
   'A collection inspired by Karnataka''s craft towns and their playful, polished objects.',
   'Channapatna, near Bengaluru, is known for turned wooden toys finished with lacquer — a craft recognised with a Geographical Indication. Karnataka is also associated with Mysuru sandalwood carving and Bidriware, a metal inlay craft from Bidar.',
   'Bright lacquer colours, a wooden toy as the box closure, sandalwood-toned tissue.',
   array['Employee onboarding', 'Family days', 'Return gifts'], true, 30),
  ('andhra-pradesh', 'regional', 'Andhra Pradesh', 'Stories drawn in natural dye.', 'Andhra Pradesh',
   'A collection inspired by Andhra Pradesh''s storytelling textiles and toy-making traditions.',
   'Kalamkari is a textile art made with natural dyes, either drawn freehand with a pen (associated with Srikalahasti) or block-printed (associated with Machilipatnam). The state is also known for Kondapalli and Etikoppaka wooden toys.',
   'Earthy natural-dye palette, a Kalamkari-style illustrated sleeve, cotton pouches.',
   array['Festive gifting', 'Client appreciation', 'Weddings'], true, 40),
  ('tamil-nadu', 'regional', 'Tamil Nadu', 'Gold leaf, temple towns and bronze.', 'Tamil Nadu',
   'A collection inspired by the arts of Tamil Nadu''s temple towns.',
   'Thanjavur (Tanjore) painting is a classical style known for rich colours and gold-foil relief. Thanjavur art plates, Swamimalai bronze casting and Kanchipuram silk weaving are among the region''s other well-known traditions.',
   'Temple-gold accents, deep red and green, a framed card insert.',
   array['Pongal', 'Leadership gifting', 'Weddings'], true, 50),
  ('kerala', 'regional', 'Kerala', 'Coconut, coir and the coast.', 'Kerala',
   'A collection inspired by Kerala''s coastal, coconut-based crafts.',
   'Coir — fibre from coconut husk — has long been spun and woven in Kerala into mats and products, and coconut shell is carved into utensils and décor. Kerala is also known for the Aranmula metal mirror.',
   'Natural coir textures, banana-fibre ties, green and cream palette.',
   array['Onam', 'Sustainable gifting', 'Conferences'], true, 60),
  ('northeast-india', 'regional', 'Northeast India', 'Bamboo, cane and woven colour.', 'Northeast India',
   'A collection inspired by the textiles and bamboo crafts of India''s northeastern states.',
   'The northeastern states have rich handloom traditions — Assam is known for muga and eri silk, and many communities across the region weave distinctive shawls and textiles. Bamboo and cane craft is practised widely across the region.',
   'Woven bamboo baskets as boxes, handloom fabric ties, earthy reds and blacks.',
   array['Sustainable gifting', 'Client appreciation', 'Winter gifting'], true, 70),
  ('bengal', 'regional', 'Bengal', 'Terracotta, kantha and quiet artistry.', 'West Bengal',
   'A collection inspired by Bengal''s artistic and craft traditions.',
   'Bengal''s craft traditions include Bishnupur terracotta (the Bankura horse is a well-known form), kantha — running-stitch embroidery that layers cloth — and dokra, a lost-wax metal casting technique.',
   'Terracotta tones, kantha-stitch borders, hand-lettered Bengali typography.',
   array['Durga Puja', 'Client appreciation', 'Weddings'], true, 80)
on conflict (slug) do nothing;

-- Beyond the Ordinary: experiential collections by use case ---------------------
insert into public.collections (slug, kind, name, tagline, introduction, use_case, is_published, sort_order) values
  ('onboarding-experiences', 'experiential', 'Employee onboarding', 'A first day they''ll talk about.', 'Welcome kits that mix the useful with something to do, make or solve.', 'employee_onboarding', true, 110),
  ('team-celebrations', 'experiential', 'Team celebrations', 'Celebrate together, not just with a cake.', 'Games and kits built for shared moments.', 'team_celebrations', true, 120),
  ('employee-engagement', 'experiential', 'Employee engagement', 'Gifts that start conversations.', 'Hobby kits, creative challenges and team activities for engaged teams.', 'employee_engagement', true, 130),
  ('corporate-retreats', 'experiential', 'Corporate retreats', 'Unplug, play, make.', 'Games and creative kits for offsites and retreats.', 'corporate_retreats', true, 140),
  ('client-appreciation-experiences', 'experiential', 'Client appreciation', 'Thank-yous they''ll actually use.', 'Elegant games and creative gifts for clients and partners.', 'client_appreciation', true, 150),
  ('conference-experiences', 'experiential', 'Conferences', 'Delegate kits that don''t end up in a drawer.', 'Interactive and memorable kits for conferences and events.', 'conferences', true, 160),
  ('celebration-experiences', 'experiential', 'Weddings & celebrations', 'Play is part of the party.', 'Personalised games and keepsakes for weddings and celebrations.', 'weddings_celebrations', true, 170)
on conflict (slug) do nothing;

-- Personalisation options (prices left blank = quoted per order) ---------------
insert into public.personalisation_options (code, name, scope, kind, input_type, max_chars, requires_artwork, price_basis, sort_order) values
  ('recipient_name',   'Recipient name',       'product',   'name',          'text',     40,   false, 'per_unit', 10),
  ('initials',         'Initials',             'product',   'initials',      'text',     4,    false, 'per_unit', 20),
  ('product_message',  'Personal message',     'product',   'message',       'textarea', 240,  false, 'per_unit', 30),
  ('engraving',        'Engraving',            'product',   'engraving',     'text',     30,   false, 'per_unit', 40),
  ('printing',         'Printing',             'product',   'printing',      'text',     60,   false, 'per_unit', 50),
  ('embroidery',       'Embroidery',           'product',   'embroidery',    'text',     24,   false, 'per_unit', 60),
  ('company_logo',     'Company logo',         'product',   'logo',          'file',     null, true,  'per_unit', 70),
  ('brand_colours',    'Brand colours',        'packaging', 'brand_colours', 'colour',   null, false, 'per_order', 110),
  ('custom_box',       'Custom box design',    'packaging', 'custom_box',    'file',     null, true,  'per_order', 120),
  ('printed_sleeve',   'Printed sleeve',       'packaging', 'printed_sleeve','file',     null, true,  'per_unit', 130),
  ('custom_stickers',  'Custom stickers',      'packaging', 'sticker',       'file',     null, true,  'per_unit', 140),
  ('personalised_insert','Personalised insert','packaging', 'insert',        'textarea', 400,  false, 'per_unit', 150),
  ('greeting_card',    'Greeting card',        'packaging', 'greeting_card', 'textarea', 300,  false, 'per_unit', 160),
  ('story_cards',      'Story cards',          'packaging', 'story_card',    'toggle',   null, false, 'per_unit', 170),
  ('per_recipient_message', 'Per-recipient message', 'recipient', 'message', 'textarea', 240, false, 'per_unit', 210)
on conflict (code) do nothing;
