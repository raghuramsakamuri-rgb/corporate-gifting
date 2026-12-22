"use client";
import { useState } from "react";
import { submitYearlyPlan } from "@/app/actions/yearly-plans";
import type { FormState } from "@/app/actions/enquiries";
import { Field, FormStatus } from "./fields";
import { SentNotice } from "./sent-notice";
import { useKeepValues } from "./use-keep-values";

export interface FestivalOption { slug: string; name: string; when: string }

export function YearlyPlanForm({ options, ownRows, defaults: initial = {} }: { options: FestivalOption[]; ownRows: number[]; defaults?: Record<string, string> }) {
  const { state, action, pending, typed, formKey } = useKeepValues<FormState>(submitYearlyPlan, {});
  const [picked, setPicked] = useState<string[]>([]);
  const d: Record<string, string> = typed ? { ...initial, ...typed } : initial;
  const e = state.fieldErrors ?? {};
  if (state.ok)
    return (
      <SentNotice>
        Thank you, we have your yearly plan{state.ref ? <> (reference <strong>{state.ref}</strong>)</> : null}. Our team will be in touch to agree the gifts and dates with you.
      </SentNotice>
    );
  const toggle = (slug: string) => setPicked((p) => (p.includes(slug) ? p.filter((s) => s !== slug) : [...p, slug]));
  return (
    <form key={formKey} action={action} className="form-card" noValidate>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <fieldset className="festival-picker" aria-describedby="festival-count">
        <legend>1. Pick your festivals</legend>
        <div className="festival-picker__grid">
          {options.map((o) => (
            <label key={o.slug} className="festival-option">
              <input type="checkbox" name="festival" value={o.slug} checked={picked.includes(o.slug)} onChange={() => toggle(o.slug)} />
              <span><strong>{o.name}</strong><small>{o.when}</small></span>
            </label>
          ))}
        </div>
        <p id="festival-count" className="small muted mb-0" aria-live="polite">{picked.length ? `${picked.length} ${picked.length === 1 ? "festival" : "festivals"} picked` : "Pick as many as you like."}</p>
        <details className="more-details" open={ownRows.some((n) => d[`own_name_${n}`] || d[`own_date_${n}`])}>
          <summary>Add your own dates <span className="opt">(company anniversary, founder&apos;s day…)</span></summary>
          <div className="form-grid">
            {ownRows.map((n) => (
              <div key={n} className="form-grid field--full">
                <Field label="Occasion" name={`own_name_${n}`} maxLength={120} defaultValue={d[`own_name_${n}`]} />
                <Field label="Date" name={`own_date_${n}`} type="date" defaultValue={d[`own_date_${n}`]} />
              </div>
            ))}
          </div>
        </details>
        {e.festivals && <span className="field__error" role="alert">{e.festivals}</span>}
      </fieldset>
      <fieldset className="festival-picker">
        <legend>2. Your details</legend>
        <div className="form-grid">
          <Field label="Your name" name="contact_name" required error={e.contact_name} defaultValue={d.contact_name} autoComplete="name" />
          <Field label="Company" name="company_name" required error={e.company_name} defaultValue={d.company_name} autoComplete="organization" />
          <Field label="Phone" name="phone" type="tel" note="phone or email" error={e.phone} defaultValue={d.phone} autoComplete="tel" />
          <Field label="Email" name="email" type="email" note="phone or email" error={e.email} defaultValue={d.email} autoComplete="email" />
          <Field label="Gifts each festival" name="recipient_count" type="number" min={1} error={e.recipient_count} hint="A rough number is fine. It can change for each festival." defaultValue={d.recipient_count} />
          <Field label="Budget per gift (₹)" name="budget_per_gift" type="number" min={0} error={e.budget_per_gift} defaultValue={d.budget_per_gift} />
          <Field label="Delivery location(s)" name="delivery_location" full defaultValue={d.delivery_location} />
          <Field label="Anything we should know?" name="message" type="textarea" full defaultValue={d.message} />
        </div>
      </fieldset>
      <div className="form-actions"><button className="btn" disabled={pending}>{pending ? "Sending…" : "Send my yearly plan"}</button></div>
      <p className="form-note">You pay nothing now. We use these details only to plan your gifts with you.</p>
      <FormStatus state={state} />
    </form>
  );
}
