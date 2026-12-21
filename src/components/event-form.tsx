"use client";
import { useState } from "react";
import { useKeepValues } from "./use-keep-values";
import { submitEventEnquiry, type FormState } from "@/app/actions/enquiries";
import { Field, FormStatus } from "./fields";

export function EventEnquiryForm({ kind, giftingTypes }: { kind: "event" | "wedding"; giftingTypes: { value: string; label: string }[] }) {
  const { state, action, pending, typed, typedLists, formKey } = useKeepValues<FormState>(submitEventEnquiry, {});
  const d = typed ?? {};
  const locs = typedLists ?? {};
  const [locations, setLocations] = useState(1);
  const shownLocations = Math.max(locations, locs.loc_label?.length ?? 0);
  const e = state.fieldErrors ?? {};
  if (state.ok) return <FormStatus state={state} />;
  return (
    <form key={formKey} action={action} className="form-card" noValidate>
      <input type="hidden" name="kind" value={kind} />
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="form-grid">
        <Field label={kind === "wedding" ? "Wedding / celebration name" : "Event name"} name="event_name" defaultValue={d.event_name} required error={e.event_name} placeholder={kind === "wedding" ? "e.g. Ananya & Rohan" : "e.g. DevSummit 2027"} />
        <Field label="What are you gifting?" name="gifting_type">
          <select id="f-gifting_type" name="gifting_type" defaultValue={d.gifting_type ?? ""}>
            <option value="">Select…</option>
            {giftingTypes.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </Field>
        <Field label={kind === "wedding" ? "Wedding date" : "Event date"} name="event_date" defaultValue={d.event_date} type="date" error={e.event_date} />
        <Field label="Venue / location" name="location" defaultValue={d.location} />
        <Field label="Number of recipients" name="recipient_count" defaultValue={d.recipient_count} type="number" min={1} error={e.recipient_count} />
        <Field label="Budget per gift (₹)" name="budget_per_gift" defaultValue={d.budget_per_gift} type="number" min={0} step={50} />
        <Field label="Theme" name="theme" defaultValue={d.theme} placeholder={kind === "wedding" ? "Colours, motifs, a destination…" : "Event branding, colours, theme"} />
        <Field label="Gifts needed by" name="delivery_deadline" defaultValue={d.delivery_deadline} type="date" error={e.delivery_deadline} />
        <Field label="Personalisation" name="personalisation_requirements" defaultValue={d.personalisation_requirements} type="textarea" full placeholder="Guest names, monograms, logos, messages…" />
        <div className="field field--full">
          <label>Delivery locations <span className="opt">(add one per venue, hotel or city)</span></label>
          {Array.from({ length: shownLocations }).map((_, i) => (
            <div key={i} className="form-grid form-grid--3" style={{ marginBottom: "0.5rem" }}>
              <input name="loc_label" defaultValue={locs.loc_label?.[i]} placeholder="Label (e.g. Bride's family hotel)" aria-label={`Location ${i + 1} label`} />
              <input name="loc_city" defaultValue={locs.loc_city?.[i]} placeholder="City / address" aria-label={`Location ${i + 1} city`} />
              <input name="loc_recipients" defaultValue={locs.loc_recipients?.[i]} type="number" min={1} placeholder="Recipients" aria-label={`Location ${i + 1} recipients`} />
            </div>
          ))}
          <button type="button" className="linkish" onClick={() => setLocations(Math.min(20, shownLocations + 1))}>+ Add another location</button>
        </div>
        <Field label="Additional requirements" name="additional_requirements" defaultValue={d.additional_requirements} type="textarea" full />
        <Field label="Your name" name="contact_name" defaultValue={d.contact_name} required error={e.contact_name} autoComplete="name" />
        <Field label="Email" name="email" defaultValue={d.email} type="email" required error={e.email} autoComplete="email" />
        <Field label="Phone" name="phone" defaultValue={d.phone} type="tel" autoComplete="tel" />
      </div>
      <div className="form-actions"><button className="btn" disabled={pending}>{pending ? "Sending…" : "Send enquiry"}</button></div>
      <FormStatus state={state} />
    </form>
  );
}
