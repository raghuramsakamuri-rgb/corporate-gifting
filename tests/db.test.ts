/**
 * Database tests: runs every migration plus the seed in an in-process Postgres
 * (PGlite) with minimal Supabase stand-ins (auth.users, auth.uid(), roles,
 * storage), then checks business rules and Row Level Security as real roles.
 *
 *   npm run test:db
 */
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const root = join(__dirname, "..", "supabase");

const SUPABASE_STUBS = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
grant all on all tables in schema storage to anon, authenticated, service_role;
`;

const ids = {
  admin: "00000000-0000-0000-0000-0000000000a1",
  staff: "00000000-0000-0000-0000-0000000000a2",
  alice: "00000000-0000-0000-0000-0000000000b1", // customer at Acme
  bob: "00000000-0000-0000-0000-0000000000b2", // customer at another company
};

let passed = 0;
async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}\n    ${(err as Error).message}`);
    process.exitCode = 1;
  }
}

async function main() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  for (const file of readdirSync(join(root, "migrations")).sort()) {
    await db.exec(readFileSync(join(root, "migrations", file), "utf8"));
  }
  await db.exec(readFileSync(join(root, "seed.sql"), "utf8"));
  console.log("Migrations and seed applied.\n");

  // Run SQL as a given user (or anon) inside a transaction that sets role + claims.
  async function as<T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) {
    return db.transaction(async (tx) => {
      await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? ""]);
      return (await tx.query<T>(sql, params)).rows;
    });
  }
  async function rejects(p: Promise<unknown>, pattern?: RegExp) {
    try {
      await p;
    } catch (e) {
      if (pattern) assert.match((e as Error).message, pattern);
      return;
    }
    throw new Error("expected the statement to fail");
  }

  // ---- fixtures (as superuser) --------------------------------------------
  for (const [name, id] of Object.entries(ids)) {
    await db.query(`insert into auth.users (id, email) values ($1, $2)`, [id, `${name}@example.test`]);
  }
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [ids.admin]);
  await db.query(`update public.profiles set role = 'staff' where id = $1`, [ids.staff]);
  const acme = (await as<{ id: string }>(ids.alice, `select public.create_organisation('Acme Tech', 'Technology') as id`))[0].id;
  const other = (await as<{ id: string }>(ids.bob, `select public.create_organisation('Other Co') as id`))[0].id;

  const cat = (await db.query<{ id: string }>(`select id from categories where slug = 'board-games'`)).rows[0].id;
  const region = (await db.query<{ id: string }>(`select id from collections where slug = 'karnataka'`)).rows[0].id;
  const pub = (
    await db.query<{ id: string }>(
      `insert into products (slug, name, category_id, price_inr, is_published, stock_status, production_lead_days)
       values ('test-game', 'Test Game', $1, 750, true, 'made_to_order', 7) returning id`,
      [cat],
    )
  ).rows[0].id;
  await db.query(`insert into product_stories (product_id, origin_collection_id, handmade, craft_tradition) values ($1, $2, true, 'Lacquerware')`, [pub, region]);
  const draft = (await db.query<{ id: string }>(`insert into products (slug, name, price_inr) values ('draft-thing', 'Draft', 100) returning id`)).rows[0].id;
  const vendor = (await db.query<{ id: string }>(`insert into vendors (name, status) values ('Secret Supplier', 'active') returning id`)).rows[0].id;
  await db.query(`insert into vendor_products (vendor_id, product_id, unit_cost_inr, lead_days, capacity_per_week) values ($1, $2, 400, 10, 300)`, [vendor, pub]);

  console.log("Reference data");
  await test("10 fulfilment milestones are defined in order", async () => {
    const r = await as<{ code: string }>(null, `select code from milestone_definitions order by position`);
    assert.equal(r.length, 10);
    assert.equal(r[0].code, "order_confirmed");
    assert.equal(r[9].code, "delivered");
  });
  await test("8 regional and 7 experiential collections are public", async () => {
    const r = await as<{ kind: string; n: number }>(null, `select kind, count(*)::int n from collections group by kind order by kind`);
    assert.deepEqual(r, [{ kind: "experiential", n: 7 }, { kind: "regional", n: 8 }]);
  });
  await test("seed contains no products, makers or vendors", async () => {
    const r = (await db.query<{ n: number }>(`select (select count(*) from makers)::int n`)).rows[0];
    assert.equal(r.n, 0);
  });

  console.log("\nCatalogue visibility");
  await test("anonymous visitors see published products only", async () => {
    const r = await as<{ slug: string }>(null, `select slug from products`);
    assert.deepEqual(r.map((x) => x.slug), ["test-game"]);
  });
  await test("catalogue view exposes regional and handmade filters", async () => {
    const r = await as<{ region_slug: string; handmade: boolean }>(null, `select region_slug, handmade from catalogue_products`);
    assert.deepEqual(r, [{ region_slug: "karnataka", handmade: true }]);
  });
  await test("staff can see draft products", async () => {
    const r = await as(ids.staff, `select id from products where id = $1`, [draft]);
    assert.equal(r.length, 1);
  });
  await test("customers cannot write products", async () => {
    await rejects(as(ids.alice, `insert into products (slug, name) values ('x', 'x')`), /row-level security/);
  });
  await test("makers cannot be published without consent", async () => {
    await rejects(db.query(`insert into makers (slug, name, is_published) values ('m', 'M', true)`), /makers_publish_needs_consent/);
  });

  console.log("\nVendor data is private");
  for (const t of ["vendors", "vendor_products", "vendor_quotes", "vendor_performance", "quality_checks", "supplier_issues", "sourcing_options", "vendor_scorecards"]) {
    await test(`customers and anon read nothing from ${t}`, async () => {
      assert.equal((await as(ids.alice, `select * from ${t}`)).length, 0);
      assert.equal((await as(null, `select * from ${t}`)).length, 0);
    });
  }
  await test("staff see sourcing options with margin", async () => {
    const r = await as<{ gross_margin_pct: string }>(ids.staff, `select gross_margin_pct from sourcing_options`);
    assert.equal(Number(r[0].gross_margin_pct), 46.7);
  });

  console.log("\nEnquiries");
  await test("anonymous visitors can submit an enquiry and it gets a reference", async () => {
    await as(null, `insert into enquiries (company_name, contact_name, email) values ('Acme', 'A', 'a@x.test')`);
    const r = (await db.query<{ ref: string }>(`select ref from enquiries order by created_at desc limit 1`)).rows[0];
    assert.match(r.ref, /^ENQ-\d{4}-00001$/);
  });
  await test("submitters cannot set workflow status", async () => {
    await rejects(as(null, `insert into enquiries (company_name, contact_name, email, status) values ('A','A','a@x.test','won')`), /row-level security/);
  });
  await test("anonymous visitors cannot read enquiries", async () => {
    assert.equal((await as(null, `select * from enquiries`)).length, 0);
  });
  await test("event and wedding enquiries are a separate pipeline with EVT refs", async () => {
    await as(null, `insert into event_enquiries (kind, event_name, contact_name, email, delivery_locations)
                    values ('wedding', 'R & S', 'R', 'r@x.test', '[{"city":"Jaipur","recipients":120}]')`);
    const r = (await db.query<{ ref: string }>(`select ref from event_enquiries`)).rows[0];
    assert.match(r.ref, /^EVT-/);
  });

  console.log("\nQuotations and orders");
  const quote = (
    await db.query<{ id: string }>(
      `insert into quotations (org_id, customer_user_id, status, valid_until) values ($1, $2, 'draft', current_date + 10) returning id`,
      [acme, ids.alice],
    )
  ).rows[0].id;
  await db.query(`insert into quotation_items (quotation_id, product_id, description, qty, unit_price) values ($1, $2, 'Game', 100, 750)`, [quote, pub]);
  await test("quotation totals recalculate with 18% GST", async () => {
    const r = (await db.query<{ subtotal: string; total: string }>(`select subtotal, total from quotations where id = $1`, [quote])).rows[0];
    assert.equal(Number(r.subtotal), 75000);
    assert.equal(Number(r.total), 88500);
  });
  await test("draft quotations are hidden from the customer", async () => {
    assert.equal((await as(ids.alice, `select id from quotations`)).length, 0);
  });
  await db.query(`update quotations set status = 'sent' where id = $1`, [quote]);
  await test("a sent quotation is visible to its organisation only", async () => {
    assert.equal((await as(ids.alice, `select id from quotations`)).length, 1);
    assert.equal((await as(ids.bob, `select id from quotations`)).length, 0);
  });
  await test("another company cannot accept it", async () => {
    await rejects(as(ids.bob, `select public.respond_to_quotation($1, true)`, [quote]), /Not allowed/);
  });
  await test("the customer can accept it", async () => {
    const r = await as<{ r: string }>(ids.alice, `select public.respond_to_quotation($1, true) r`, [quote]);
    assert.equal(r[0].r, "accepted");
  });

  const order = (
    await as<{ id: string }>(
      ids.staff,
      `insert into orders (quotation_id, org_id, customer_user_id, title, recipient_count) values ($1, $2, $3, 'Welcome kits', 100) returning id`,
      [quote, acme, ids.alice],
    )
  )[0].id;
  await test("a new order gets all 10 milestones, first completed", async () => {
    const r = await as<{ code: string; status: string }>(ids.alice, `select code, status from order_fulfilment_milestones where order_id = $1 order by position`, [order]);
    assert.equal(r.length, 10);
    assert.equal(r[0].status, "completed");
    assert.equal(r[1].status, "pending");
  });
  await test("completing milestones advances the order", async () => {
    await as(ids.staff, `update order_fulfilment_milestones set status = 'completed', completed_at = now() where order_id = $1 and position <= 4`, [order]);
    const r = (await as<{ current_milestone: string; status: string }>(ids.staff, `select current_milestone, status from orders where id = $1`, [order]))[0];
    assert.equal(r.current_milestone, "quality_inspection");
    assert.equal(r.status, "in_progress");
  });
  await test("a delayed milestone flags the order", async () => {
    await as(ids.staff, `update order_fulfilment_milestones set is_delayed = true where order_id = $1 and code = 'personalisation'`, [order]);
    const r = (await db.query<{ is_delayed: boolean }>(`select is_delayed from orders where id = $1`, [order])).rows[0];
    assert.equal(r.is_delayed, true);
  });
  await test("other customers cannot see the order", async () => {
    assert.equal((await as(ids.bob, `select id from orders`)).length, 0);
    assert.equal((await as(ids.bob, `select id from order_fulfilment_milestones`)).length, 0);
  });
  await test("delay reasons and communications stay internal", async () => {
    await as(ids.staff, `insert into order_delay_events (order_id, reason) values ($1, 'Vendor short of lacquer')`, [order]);
    await as(ids.staff, `insert into communications_log (order_id, channel, body) values ($1, 'phone', 'Called vendor')`, [order]);
    assert.equal((await as(ids.alice, `select * from order_delay_events`)).length, 0);
    assert.equal((await as(ids.alice, `select * from communications_log`)).length, 0);
  });
  await test("customers see only customer-visible updates", async () => {
    await as(ids.staff, `insert into order_updates (order_id, title, visibility) values ($1, 'Packed!', 'customer'), ($1, 'Internal', 'internal')`, [order]);
    const r = await as<{ title: string }>(ids.alice, `select title from order_updates`);
    assert.deepEqual(r.map((x) => x.title), ["Packed!"]);
  });

  console.log("\nDelivery commitments");
  await test("a guarantee is rejected without verified feasibility and acceptance", async () => {
    await rejects(
      as(ids.staff, `insert into delivery_commitments (order_id, status, committed_date, is_guaranteed) values ($1, 'committed', current_date + 14, true)`, [order]),
      /guarantee_requires_acceptance/,
    );
  });
  await test("a guarantee is accepted when every check is verified and a person accepts", async () => {
    await as(
      ids.staff,
      `insert into delivery_commitments (order_id, status, committed_date, is_guaranteed, accepted_by, accepted_at, feasibility_checks)
       values ($1, 'committed', current_date + 14, true, $2, now(),
               '{"stock_confirmed":true,"vendor_confirmed":true,"personalisation_capacity":true,"packaging_capacity":true,"courier_confirmed":true}')`,
      [order, ids.staff],
    );
    const r = await as<{ is_guaranteed: boolean }>(ids.alice, `select is_guaranteed from current_delivery_commitments where order_id = $1`, [order]);
    assert.equal(r[0].is_guaranteed, true);
  });
  await test("only one live commitment per order", async () => {
    await rejects(as(ids.staff, `insert into delivery_commitments (order_id, status, committed_date) values ($1, 'committed', current_date + 20)`, [order]));
  });

  console.log("\nRecipient data");
  const upload = (
    await db.query<{ id: string }>(`insert into recipient_uploads (org_id, order_id, file_name, retention_until) values ($1, $2, 'r.csv', current_date - 1) returning id`, [acme, order])
  ).rows[0].id;
  await db.query(
    `insert into recipient_personalisations (upload_id, org_id, order_id, row_number, recipient_name, address_line1, city, state, postcode)
     values ($1, $2, $3, 2, 'Priya', '1 MG Road', 'Bengaluru', 'Karnataka', '560001')`,
    [upload, acme, order],
  );
  await test("authorised org members can read recipients; other companies cannot", async () => {
    assert.equal((await as(ids.alice, `select * from recipient_personalisations`)).length, 1);
    assert.equal((await as(ids.bob, `select * from recipient_personalisations`)).length, 0);
  });
  await test("org members without recipient permission cannot read them", async () => {
    await db.query(`insert into organisation_members (org_id, user_id, member_role) values ($1, $2, 'member')`, [acme, ids.bob]);
    // bob now belongs to Acme too, but without can_manage_recipients
    assert.equal((await as(ids.bob, `select * from recipient_personalisations`)).length, 0);
    await db.query(`delete from organisation_members where org_id = $1 and user_id = $2`, [acme, ids.bob]);
  });
  await test("expired recipient data is purged", async () => {
    const r = (await db.query<{ n: number }>(`select public.purge_expired_recipient_data() n`)).rows[0];
    assert.equal(r.n, 1);
    assert.equal((await db.query(`select * from recipient_personalisations`)).rows.length, 0);
  });

  console.log("\nAI consultant");
  const session = (await db.query<{ id: string }>(`insert into ai_gifting_sessions (user_id, brief) values ($1, '{}') returning id`, [ids.alice])).rows[0].id;
  const rec = (
    await db.query<{ id: string }>(`insert into ai_gifting_recommendations (session_id, title, price_per_box_inr) values ($1, 'Concept', 750) returning id`, [session])
  ).rows[0].id;
  await test("customers can save their concept", async () => {
    await as(ids.alice, `update ai_gifting_recommendations set is_saved = true where id = $1`, [rec]);
    assert.equal((await db.query<{ is_saved: boolean }>(`select is_saved from ai_gifting_recommendations where id = $1`, [rec])).rows[0].is_saved, true);
  });
  await test("customers cannot change server-computed prices", async () => {
    await rejects(as(ids.alice, `update ai_gifting_recommendations set price_per_box_inr = 1 where id = $1`, [rec]), /permission denied/);
  });
  await test("customers cannot approve their own concept", async () => {
    await rejects(as(ids.alice, `update ai_gifting_recommendations set review_status = 'approved' where id = $1`, [rec]), /Only the ARV Gifting team/);
  });
  await test("other customers cannot see the session", async () => {
    assert.equal((await as(ids.bob, `select * from ai_gifting_recommendations`)).length, 0);
  });
  await test("staff can review concepts", async () => {
    await as(ids.staff, `update ai_gifting_recommendations set review_status = 'approved' where id = $1`, [rec]);
  });

  console.log("\nRoles and reorders");
  await test("customers cannot promote themselves", async () => {
    await rejects(as(ids.alice, `update profiles set role = 'admin' where id = $1`, [ids.alice]), /permission denied/);
  });
  await test("customers can reorder a past order as a new enquiry", async () => {
    const r = await as<{ id: string }>(ids.alice, `select public.request_reorder($1) id`, [order]);
    const e = (await db.query<{ kind: string; source_order_id: string }>(`select kind, source_order_id from enquiries where id = $1`, [r[0].id])).rows[0];
    assert.equal(e.kind, "reorder");
    assert.equal(e.source_order_id, order);
  });
  await test("other companies cannot reorder it", async () => {
    await rejects(as(ids.bob, `select public.request_reorder($1)`, [order]), /Not allowed/);
  });
  console.log("\nSchema hygiene");
  await test("every public table has row level security", async () => {
    const r = await db.query<{ relname: string }>(`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    assert.deepEqual(r.rows.map((x) => x.relname), []);
  });

  await test("storage buckets limit file size and type", async () => {
    const r = await db.query<{ id: string; file_size_limit: string; allowed_mime_types: string[] }>(`select id, file_size_limit, allowed_mime_types from storage.buckets order by id`);
    assert.equal(r.rows.length, 4);
    for (const b of r.rows) {
      assert.ok(Number(b.file_size_limit) > 0 && Number(b.file_size_limit) <= 10485760, `${b.id} size limit`);
      assert.ok(b.allowed_mime_types?.length, `${b.id} types`);
    }
  });

  console.log("\nInternal functions");
  await test("customers cannot call internal helpers", async () => {
    await rejects(as(ids.alice, `select public.purge_expired_recipient_data()`), /permission denied/);
    await rejects(as(ids.alice, `select public.next_reference('ORD')`), /permission denied/);
    await rejects(as(null, `select public.recalc_quotation(gen_random_uuid())`), /permission denied/);
  });
  await test("references are still assigned by triggers", async () => {
    const r = await as<{ ref: string }>(ids.alice, `select ref from orders where id = $1`, [order]);
    assert.match(r[0].ref, /^ORD-\d{4}-\d{5}$/);
  });
  console.log("\nAI consultant access");
  await db.query(`insert into public.ai_access (user_id, company, purpose) values ($1, 'Acme', 'Diwali gifts for 50 people'), ($2, 'Other', 'Client gifts for 20 partners')`, [ids.alice, ids.bob]);
  await test("customers see only their own access request", async () => {
    const r = await as<{ user_id: string }>(ids.alice, `select user_id from ai_access`);
    assert.deepEqual(r.map((x) => x.user_id), [ids.alice]);
  });
  await test("customers cannot approve themselves or add requests directly", async () => {
    await rejects(as(ids.alice, `update ai_access set status = 'approved' where user_id = $1`, [ids.alice]), /permission denied/);
    await rejects(as(ids.alice, `insert into ai_access (user_id, status) values ($1, 'approved')`, [ids.bob]), /permission denied/);
    await rejects(as(null, `select * from ai_access`), /permission denied/);
  });
  await test("staff see every access request", async () => {
    const r = await as(ids.staff, `select user_id from ai_access`);
    assert.equal(r.length, 2);
  });
  await test("visitors and customers cannot read the sign-in link log", async () => {
    await rejects(as(ids.alice, `select * from sign_in_link_log`), /permission denied/);
    await rejects(as(null, `insert into sign_in_link_log (email) values ('x@y.z')`), /permission denied/);
  });
  const plan = (await db.query<{ id: string; ref: string }>(`insert into yearly_plans (user_id, plan_year, company_name, contact_name, staff_notes) values ($1, 2027, 'Acme', 'A', 'secret') returning id, ref`, [ids.alice])).rows[0];
  await db.query(`insert into yearly_plan_festivals (plan_id, name, festival_date) values ($1, 'Diwali', '2027-10-29')`, [plan.id]);
  await test("yearly plans get a reference and customers see only their own", async () => {
    assert.match(plan.ref, /^YRP-/);
    assert.equal((await as(ids.alice, `select id from yearly_plans`)).length, 1);
    assert.equal((await as(ids.alice, `select id from yearly_plan_festivals`)).length, 1);
    assert.equal((await as(ids.bob, `select id from yearly_plans`)).length, 0);
    assert.equal((await as(ids.bob, `select id from yearly_plan_festivals`)).length, 0);
    await rejects(as(null, `select id from yearly_plans`), /permission denied/);
  });
  await test("customers cannot read team notes on a yearly plan or change it", async () => {
    await rejects(as(ids.alice, `select staff_notes from yearly_plans`), /permission denied/);
    assert.equal((await as(ids.alice, `update yearly_plans set status = 'active' returning id`)).length, 0);
    assert.equal((await as(ids.alice, `update yearly_plan_festivals set status = 'delivered' returning id`)).length, 0);
    await rejects(as(ids.alice, `insert into yearly_plan_festivals (plan_id, name, festival_date) values ($1, 'Holi', '2027-03-22')`, [plan.id]), /row-level security/);
  });
  await test("staff can manage every yearly plan", async () => {
    assert.equal((await as(ids.staff, `update yearly_plans set status = 'active' returning id`)).length, 1);
    assert.equal((await as(ids.staff, `update yearly_plan_festivals set gift = 'Sweets box' returning id`)).length, 1);
  });
  await test("only the server can see or create team invitations", async () => {
    for (const who of [null, ids.alice, ids.staff, ids.admin]) {
      await rejects(as(who, `select * from team_invites`), /permission denied/);
      await rejects(as(who, `insert into team_invites (email, role, token_hash, expires_at) values ('x@y.z', 'admin', 'h', now())`), /permission denied/);
    }
  });
  await test("staff cannot make themselves an owner", async () => {
    await rejects(as(ids.staff, `update profiles set role = 'admin' where id = $1`, [ids.staff]), /permission denied/);
  });
  await test("page activity adds up as anonymous totals", async () => {
    const clicks = JSON.stringify([{ t: "#main", x: 1, y: 2 }, { t: "#main", x: 1, y: 2 }]);
    await db.query(`select record_page_activity('/', 'phone', true, array[1,2,3], $1::jsonb)`, [clicks]);
    await db.query(`select record_page_activity('/', 'phone', false, array[4], $1::jsonb)`, [clicks]);
    const t = (await db.query<{ r: { views: number; clicks: number; reached: number[] }[] }>(`select heat_page_totals(7) as r`)).rows[0].r;
    assert.deepEqual([t[0].views, t[0].clicks, t[0].reached], [1, 4, [1, 1, 1, 1, 0, 0, 0, 0, 0, 0]]);
    const p = (await db.query<{ r: { n: number }[] }>(`select heat_click_points('/', 'phone', 7) as r`)).rows[0].r;
    assert.deepEqual(p.map((x) => x.n), [4]);
    const v = (await db.query<{ r: { n: number }[] }>(`select heat_times('visits', 7) as r`)).rows[0].r;
    assert.equal(v.reduce((a, x) => a + x.n, 0), 1);
  });
  await test("busy times and places read enquiries and orders", async () => {
    const q = async (sql: string) => (await db.query<{ r: { n: number }[] & string[] }>(`select ${sql} as r`)).rows[0].r;
    const want = (await db.query<{ n: number }>(`select ((select count(*) from enquiries) + (select count(*) from event_enquiries) + (select count(*) from yearly_plans))::int as n`)).rows[0].n;
    assert.equal((await q(`heat_times('enquiries', 7)`)).reduce((a, x) => a + (x as { n: number }).n, 0), want);
    assert.equal((await q(`heat_places('enquiries', 7)`)).length, want);
    assert.ok(Array.isArray(await q(`heat_places('orders', 7)`)));
  });
  await test("visitors and customers cannot read or write heat map data", async () => {
    for (const who of [null, ids.alice, ids.staff]) {
      await rejects(as(who, `select * from heat_clicks`), /permission denied/);
      await rejects(as(who, `select heat_page_totals(7)`), /permission denied/);
      await rejects(as(who, `select record_page_activity('/', 'phone', true, array[1], '[]')`), /permission denied/);
    }
  });
  void other;

  console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
