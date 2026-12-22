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
