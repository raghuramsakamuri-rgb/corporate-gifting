-- Heat maps. Visits are stored only as daily totals per page and spot: no
-- visitor id, IP address, or anything typed. Kept for 90 days.
create table if not exists public.heat_pages (
  day      date not null,
  path     text not null check (char_length(path) <= 200),
  device   text not null check (device in ('phone', 'laptop')),
  views    int not null default 0,
  reached  int[] not null default array_fill(0, array[10]),  -- views that got 10%, 20% … 100% down
  primary key (day, path, device)
);
create table if not exists public.heat_clicks (
  day     date not null,
  path    text not null check (char_length(path) <= 200),
  device  text not null check (device in ('phone', 'laptop')),
  target  text not null check (char_length(target) <= 400),   -- which part of the page
  gx      smallint not null check (gx between 0 and 19),      -- where inside it, on a 20 × 20 grid
  gy      smallint not null check (gy between 0 and 19),
  n       int not null default 0,
  primary key (day, path, device, target, gx, gy)
);
create table if not exists public.heat_hours (
  day    date not null,
  hour   smallint not null check (hour between 0 and 23),
  views  int not null default 0,
  primary key (day, hour)
);
alter table public.heat_pages enable row level security;
alter table public.heat_clicks enable row level security;
alter table public.heat_hours enable row level security;
revoke all on public.heat_pages, public.heat_clicks, public.heat_hours from anon, authenticated;
grant select, insert, update, delete on public.heat_pages, public.heat_clicks, public.heat_hours to service_role;

create or replace function public.record_page_activity(p_path text, p_device text, p_view boolean, p_reached int[], p_clicks jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_now timestamp := now() at time zone 'Asia/Kolkata';
  v_day date := v_now::date;
begin
  insert into heat_pages as h (day, path, device, views, reached)
  values (v_day, p_path, p_device, p_view::int, (select array_agg((i = any (p_reached))::int order by i) from generate_series(1, 10) i))
  on conflict (day, path, device) do update set
    views = h.views + excluded.views,
    reached = (select array_agg(h.reached[i] + excluded.reached[i] order by i) from generate_series(1, 10) i);
  if p_view then
    insert into heat_hours as h (day, hour, views) values (v_day, extract(hour from v_now)::int, 1)
    on conflict (day, hour) do update set views = h.views + 1;
    delete from heat_pages where day < v_day - 90;
    delete from heat_clicks where day < v_day - 90;
    delete from heat_hours where day < v_day - 90;
  end if;
  -- A daily ceiling, so nobody can fill the database through the public address.
  if (select count(*) from heat_clicks where day = v_day) < 20000 then
    insert into heat_clicks as h (day, path, device, target, gx, gy, n)
    select v_day, p_path, p_device, c ->> 't', (c ->> 'x')::int, (c ->> 'y')::int, count(*)
    from jsonb_array_elements(p_clicks) c group by 4, 5, 6
    on conflict (day, path, device, target, gx, gy) do update set n = h.n + excluded.n;
  end if;
end $$;

create or replace function public.heat_page_totals(p_days int)
returns jsonb language sql stable security definer set search_path = public as $$
  with d as (select (now() at time zone 'Asia/Kolkata')::date - p_days + 1 as since),
  p as (select path, device, sum(views) as views,
          array[sum(reached[1]), sum(reached[2]), sum(reached[3]), sum(reached[4]), sum(reached[5]), sum(reached[6]), sum(reached[7]), sum(reached[8]), sum(reached[9]), sum(reached[10])] as reached
        from heat_pages, d where day >= since group by 1, 2),
  c as (select path, device, sum(n) as clicks from heat_clicks, d where day >= since group by 1, 2)
  select coalesce(jsonb_agg(jsonb_build_object('path', path, 'device', device, 'views', views, 'reached', reached, 'clicks', coalesce(clicks, 0)) order by views desc), '[]')
  from p left join c using (path, device)
$$;

create or replace function public.heat_click_points(p_path text, p_device text, p_days int)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('t', target, 'x', gx, 'y', gy, 'n', n)), '[]') from (
    select target, gx, gy, sum(n) as n from heat_clicks
    where path = p_path and device = p_device and day > (now() at time zone 'Asia/Kolkata')::date - p_days
    group by 1, 2, 3 order by 4 desc limit 4000) s
$$;

-- Day of week (1 = Monday) and hour, Indian time.
create or replace function public.heat_times(p_what text, p_days int)
returns jsonb language sql stable security definer set search_path = public as $$
  with d as (select (now() at time zone 'Asia/Kolkata')::date - p_days + 1 as since),
  t as (
    select extract(isodow from day)::int as dow, hour::int as hour, views as n from heat_hours, d where p_what = 'visits' and day >= since
    union all
    select extract(isodow from at)::int, extract(hour from at)::int, 1 from (
      select e.created_at at time zone 'Asia/Kolkata' as at from enquiries e
        where not exists (select 1 from yearly_plan_festivals f where f.enquiry_id = e.id)
      union all select created_at at time zone 'Asia/Kolkata' from event_enquiries
      union all select created_at at time zone 'Asia/Kolkata' from yearly_plans
    ) x, d where p_what = 'enquiries' and at::date >= since)
  select coalesce(jsonb_agg(jsonb_build_object('dow', dow, 'hour', hour, 'n', n)), '[]')
  from (select dow, hour, sum(n) as n from t group by 1, 2) s
$$;

-- Delivery places as typed by customers; the website works out city and state.
create or replace function public.heat_places(p_what text, p_days int)
returns jsonb language sql stable security definer set search_path = public as $$
  with d as (select (now() at time zone 'Asia/Kolkata')::date - p_days + 1 as since),
  r as (
    select e.delivery_location as place, e.created_at from enquiries e
      where p_what = 'enquiries' and not exists (select 1 from yearly_plan_festivals f where f.enquiry_id = e.id)
    union all select coalesce(nullif((select string_agg(l ->> 'city', '; ') from jsonb_array_elements(delivery_locations) l), ''), location), created_at
      from event_enquiries where p_what = 'enquiries'
    union all select delivery_location, created_at from yearly_plans where p_what = 'enquiries'
    union all select delivery_location, created_at from orders where p_what = 'orders' and status <> 'cancelled')
  select coalesce(jsonb_agg(coalesce(left(place, 300), '')), '[]') from r, d where (created_at at time zone 'Asia/Kolkata')::date >= since
$$;

revoke all on function public.record_page_activity(text, text, boolean, int[], jsonb), public.heat_page_totals(int), public.heat_click_points(text, text, int),
  public.heat_times(text, int), public.heat_places(text, int) from public, anon, authenticated;
grant execute on function public.record_page_activity(text, text, boolean, int[], jsonb), public.heat_page_totals(int), public.heat_click_points(text, text, int),
  public.heat_times(text, int), public.heat_places(text, int) to service_role;
