"use client";
import { useKeepValues } from "./use-keep-values";
import { submitEnquiry, type FormState } from "@/app/actions/enquiries";
import { Field, FormStatus } from "./fields";
import { OCCASIONS, RECIPIENT_TYPES } from "@/lib/site";

const MORE = ["message", "occasion", "recipient_type", "budget_per_gift", "delivery_location", "region", "region_preference", "personalisation_notes"];

export function EnquiryForm({ defaults: initialDefaults = {}, regions = [] }: { defaults?: Record<string, string>; regions?: { slug: string; name: string }[] }) {
  const { state, action, pending, typed, formKey } = useKeepValues<FormState>(submitEnquiry, {});
  const defaults: Record<string, string> = typed ? { ...initialDefaults, ...typed } : initialDefaults;
  const e = state.fieldErrors ?? {};
  // Open the extra fields when one already has something in it, or needs fixing.
  const showMore = MORE.some((n) => defaults[n] || e[n]);
  if (state.ok) return <FormStatus state={state} />;
  return (
    <form key={formKey} action={action} className="form-card" noValidate>
      <input type="hidden" name="kind" value={defaults.kind ?? "corporate"} />
      <input type="hidden" name="gift_box_id" value={defaults.gift_box_id ?? ""} />
      <input type="hidden" name="ai_recommendation_id" value={defaults.ai_recommendation_id ?? ""} />
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="form-grid">
        <Field label="Your name" name="contact_name" required error={e.contact_name} defaultValue={defaults.contact_name} autoComplete="name" />
        <Field label="Company" name="company_name" required error={e.company_name} defaultValue={defaults.company_name} autoComplete="organization" />
        <Field label="Phone" name="phone" type="tel" note="phone or email" error={e.phone} defaultValue={defaults.phone} autoComplete="tel" />
        <Field label="Email" name="email" type="email" note="phone or email" error={e.email} defaultValue={defaults.email} autoComplete="email" />
        <Field label="Number of gifts" name="recipient_count" type="number" min={1} error={e.recipient_count} defaultValue={defaults.recipient_count} />
        <Field label="Needed by" name="required_by" type="date" error={e.required_by} defaultValue={defaults.required_by} />
      </div>
      <details className="more-details" open={showMore}>
        <summary>Add more details <span className="opt">(optional)</span></summary>
        <div className="form-grid">
          <Field label="Anything we should know?" name="message" type="textarea" full error={e.message} defaultValue={defaults.message} />
          <Field label="Occasion" name="occasion">
            <select id="f-occasion" name="occasion" defaultValue={defaults.occasion ?? ""}>
              <option value="">Select…</option>
              {OCCASIONS.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Recipients" name="recipient_type">
            <select id="f-recipient_type" name="recipient_type" defaultValue={defaults.recipient_type ?? ""}>
              <option value="">Select…</option>
              {RECIPIENT_TYPES.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Budget per gift (₹)" name="budget_per_gift" type="number" min={0} error={e.budget_per_gift} defaultValue={defaults.budget_per_gift} />
          <Field label="Delivery location(s)" name="delivery_location" hint="City, State. Separate multiple with semicolons." defaultValue={defaults.delivery_location} />
          {regions.length > 0 && (
            <Field label="Regional theme (Stories from India)" name="region_preference">
              <select id="f-region_preference" name="region_preference" defaultValue={defaults.region_preference ?? defaults.region ?? ""}>
                <option value="">No preference</option>
                {regions.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="Personalisation & branding" name="personalisation_notes" type="textarea" full defaultValue={defaults.personalisation_notes} placeholder="Logo printing, names, brand colours, card messages…" />
        </div>
      </details>
      <div className="form-actions">
        <button className="btn" disabled={pending}>{pending ? "Sending…" : "Get my free quote"}</button>
      </div>
      <p className="form-note">We use these details only to respond to your enquiry.</p>
      <FormStatus state={state} />
    </form>
  );
}
