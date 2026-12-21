# ARV Gifting & Co platform

The full-stack ARV Gifting & Co gifting platform: a story-led catalogue, Stories from India regional collections, the Beyond the Ordinary experiential range, maker profiles and story cards, a gift box builder, an AI gifting consultant, corporate and event/wedding enquiries, quotations, orders with delivery assurance and a customer transparency dashboard, plus private admin modules (vendors, sourcing, fulfilment, QC, catalogue, settings).

It sits beside `../tohfa-website` (the static marketing site) and reuses its design system (`src/app/brand.css`).

**Stack:** Next.js 16 (App Router, Server Actions) · Supabase (Postgres + RLS, Auth, Storage) · Anthropic Claude for the consultant (swappable) · Resend email and WhatsApp Cloud API notifications (optional).

## Setup

1. **Create a Supabase project.** Then apply the schema and reference data, either with the Supabase CLI (`supabase link`, then `supabase db push`, then run `supabase/seed.sql`) or by running each file in `supabase/migrations/` in order, followed by `supabase/seed.sql`, in the SQL editor.
2. **Configure the environment.** Copy `.env.example` to `.env.local` and fill in the Supabase URL, anon key and service-role key. Everything else is optional.
3. **Configure auth.** In Supabase Auth, enable the Email provider (the login page offers both a password and a magic link) and add `http://localhost:3000/auth/callback` (and your production URL) to the redirect URLs.
4. **Run it.**
   ```bash
   npm install
   ```
   ```bash
   npm run dev
   ```
5. **Make yourself an admin.** Sign in once, then run this in the SQL editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@yourcompany.com';
   ```
   After that you can promote staff from **Admin → Settings → Team**.
6. **Schedule recipient-data purging.** Enable `pg_cron` and run:
   ```sql
   select cron.schedule('purge-recipients', '15 2 * * *', 'select public.purge_expired_recipient_data()');
   ```
   Admins can also run it from Settings.

### Optional integrations

| Feature | Variables | Without them |
|---|---|---|
| AI gifting consultant | `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, `AI_MODEL` (default `claude-opus-5-5`) | The consultant page says it isn't connected and links to the enquiry form. Nothing is faked. |
| Email updates | `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL` | Messages are stored in `notification_outbox` / `communications_log` as `not_configured`. |
| WhatsApp updates | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Same as email. Only opted-in customers receive WhatsApp updates. |

To add another AI provider, implement `GiftingAIProvider` in `src/lib/ai/provider.ts` and add it to `getProvider()`. The consultant runs only on the server. It sees only published, priced, available catalogue products. Its output is validated on the server: unknown or unavailable products are dropped, prices are recomputed from the catalogue, and feasibility comes from the delivery estimator, so no prices or dates are invented. Claude requests use server-side refusal fallbacks (`fallbacks: "default"`).

## How the main rules are enforced

- **No invented stories.** Makers appear publicly only with `consent_to_publish`. Impact and sustainability claims are shown only once a verification date and source are recorded. The seed data contains categories, regions (factual craft background) and personalisation types only, with no products, makers or prices.
- **Estimates vs commitments.** The estimator (`src/lib/fulfilment/estimate.ts`) always returns an estimate with a disclaimer. A date becomes *committed* only when staff record it on an order. It can be marked *guaranteed* only when all five feasibility checks are confirmed and a staff member accepts it. A database constraint enforces the same rule.
- **Customers see only their own orders.** RLS on every table: `can_view_order()` limits orders to the customer or members of their organisation. Internal notes, vendor data, delay reasons and costs are staff-only. Evidence files live in a private bucket and are served through short-lived signed URLs, only when attached to a customer-visible update or document.
- **Recipient spreadsheets** are validated (columns, pincodes, phones, duplicates, max 5,000 rows) and visible only to staff and the organisation's recipient managers. They are purged after the retention period (default 180 days, set in Settings).

## Tests

```bash
npm test
```

- `tests/db.test.ts`: applies every migration and the seed to an in-process Postgres (PGlite) with Supabase stubs, then checks RLS, triggers, references, the guarantee constraint, column grants and function privileges (48 checks).
- `tests/unit.test.ts`: covers the delivery estimator, AI output validation and recipient validation.

## Notes

- **Cache Components is off** (`next.config.ts`) and the root layout renders per request: almost every page depends on the session or live data. Turning it on later means wrapping dynamic sections in `<Suspense>` and caching public catalogue reads with `"use cache"`.
- Uploads go through Server Actions (body limit 25 MB; each file is capped at 8–10 MB in code).
- Admin areas: `/admin` (dashboard and analytics), enquiries (corporate, and events & weddings), quotations, AI concepts, orders (milestones, delays, commitments, shipments, evidence, documents, QC, comms), vendors and sourcing, products, catalogue records (`/admin/manage/...`) and settings.

### Sign-in links in any browser

With Supabase's default email sender, sign-in links use the PKCE flow and only work in
the browser that requested them. Once custom SMTP (e.g. Resend) is set up, edit the
**Magic link** and **Confirm sign up** templates to link to
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}`
so links work on any device (handled by `src/app/auth/confirm/route.ts`).
