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
