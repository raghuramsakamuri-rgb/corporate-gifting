"use client";
import { useActionState } from "react";
import { startConsultation, refineConsultation, type ConsultState } from "@/app/actions/consultant";
import { OCCASIONS, RECIPIENT_TYPES } from "@/lib/site";
import { requestAiAccess, type AccessState } from "@/app/actions/ai-access";

export function BriefForm({ categories, regions, defaults }: { categories: { slug: string; name: string }[]; regions: { slug: string; name: string }[]; defaults: Record<string, string> }) {
  const [state, action, pending] = useActionState<ConsultState, FormData>(startConsultation, {});
  return (
    <form action={action} className="form-card stack">
      <p className="card__title mb-0">Your gifting brief</p>
      <div className="form-grid">
        <div className="field"><label htmlFor="b-company">Company</label><input id="b-company" name="company_name" defaultValue={defaults.company_name} maxLength={120} /></div>
        <div className="field"><label htmlFor="b-industry">Industry</label><input id="b-industry" name="industry" defaultValue={defaults.industry} maxLength={80} placeholder="e.g. Technology" /></div>
        <div className="field"><label htmlFor="b-occasion">Occasion</label>
          <input id="b-occasion" name="occasion" list="occasions" maxLength={120} placeholder="e.g. Employee onboarding" required />
          <datalist id="occasions">{OCCASIONS.map((o) => <option key={o} value={o} />)}</datalist>
        </div>
        <div className="field"><label htmlFor="b-recipient">Recipient type</label>
          <input id="b-recipient" name="recipient_type" list="recipients" maxLength={120} placeholder="e.g. New employees" />
          <datalist id="recipients">{RECIPIENT_TYPES.map((o) => <option key={o} value={o} />)}</datalist>
        </div>
        <div className="field"><label htmlFor="b-count">Number of recipients</label><input id="b-count" name="recipient_count" type="number" min={1} required /></div>
        <div className="field"><label htmlFor="b-budget">Budget per gift (₹)</label><input id="b-budget" name="budget_per_gift" type="number" min={0} step={50} /></div>
        <div className="field"><label htmlFor="b-total">Total budget (₹)</label><input id="b-total" name="total_budget" type="number" min={0} step={1000} /></div>
        <div className="field"><label htmlFor="b-date">Needed by</label><input id="b-date" name="required_by" type="date" /></div>
        <div className="field field--full"><label htmlFor="b-loc">Delivery location(s)</label><input id="b-loc" name="delivery_location" placeholder="Bengaluru, Karnataka; Pune, Maharashtra" maxLength={300} /></div>
        <fieldset className="field field--full" style={{ border: 0, padding: 0 }}>
          <legend className="small" style={{ fontWeight: 700, color: "var(--maroon-800)" }}>Preferred categories</legend>
          <div className="row" style={{ "--gap": "0.4rem 1rem" } as React.CSSProperties}>
            {categories.map((c) => <label key={c.slug} className="check small"><input type="checkbox" name="preferred_categories" value={c.name} /> {c.name}</label>)}
          </div>
        </fieldset>
        <div className="field"><label htmlFor="b-colours">Preferred colours</label><input id="b-colours" name="preferred_colours" maxLength={200} placeholder="Brand blue and white" /></div>
        <div className="field"><label htmlFor="b-region">Regional or cultural preference</label>
          <input id="b-region" name="regional_preferences" list="regions" maxLength={300} placeholder="e.g. Karnataka crafts" />
          <datalist id="regions">{regions.map((r) => <option key={r.slug} value={r.name} />)}</datalist>
        </div>
        <div className="field field--full"><label htmlFor="b-brand">Branding requirements</label><input id="b-brand" name="branding_requirements" maxLength={600} placeholder="Logo on the box sleeve, welcome card from the CEO…" /></div>
        <div className="field field--full"><label htmlFor="b-exp">Preferred gifting experience</label><input id="b-exp" name="preferred_experience" maxLength={300} placeholder="Creative, useful and memorable" /></div>
        <div className="field field--full"><label htmlFor="b-notes">Anything else</label><textarea id="b-notes" name="notes" maxLength={2000} style={{ minHeight: 90 }} placeholder="We need 500 employee welcome kits for a technology company…" /></div>
      </div>
      <button className="btn" disabled={pending}>{pending ? "Designing concepts… this can take a minute" : "Generate gifting concepts"}</button>
      {state.error && <div className="notice notice--error">{state.error}</div>}
    </form>
  );
}

export function RefineForm({ sessionId }: { sessionId: string }) {
  const [state, action, pending] = useActionState<ConsultState, FormData>(refineConsultation, {});
  return (
    <form action={action} className="stack" style={{ "--gap": "0.5rem" } as React.CSSProperties}>
      <input type="hidden" name="session_id" value={sessionId} />
      <label htmlFor="refine" className="small"><strong>Refine the concepts</strong></label>
      <textarea id="refine" name="message" maxLength={1500} required placeholder="Make the second one more premium, swap the notebook for something handmade, keep it under ₹1,200…" style={{ minHeight: 80, padding: "0.75rem", borderRadius: 12, border: "1px solid var(--line)" }} />
      <button className="btn btn--sm" disabled={pending}>{pending ? "Working on it…" : "Send"}</button>
      {state.error && <div className="notice notice--error small">{state.error}</div>}
    </form>
  );
}

export function AccessRequestForm({ defaults }: { defaults: { company: string } }) {
  const [state, action, pending] = useActionState<AccessState, FormData>(requestAiAccess, {});
  if (state.ok) {
    return <div className="notice notice--success" role="status">Thanks — your request is in. We&apos;ll email you as soon as it&apos;s approved, usually within one working day.</div>;
  }
  return (
    <form action={action} className="form-card stack">
      <p className="card__title mb-0">Request access</p>
      <div className="field"><label htmlFor="a-company">Company or organisation</label><input id="a-company" name="company" defaultValue={defaults.company} maxLength={160} required /></div>
      <div className="field"><label htmlFor="a-purpose">What are you planning?</label>
        <textarea id="a-purpose" name="purpose" maxLength={1000} required placeholder="e.g. Diwali gifts for about 200 employees across Bengaluru and Pune" style={{ minHeight: 90 }} />
      </div>
      <div><button className="btn" disabled={pending}>{pending ? "Sending…" : "Request access"}</button></div>
      {state.error && <div className="notice notice--error" role="alert">{state.error}</div>}
    </form>
  );
}
