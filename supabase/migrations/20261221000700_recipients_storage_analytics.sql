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
