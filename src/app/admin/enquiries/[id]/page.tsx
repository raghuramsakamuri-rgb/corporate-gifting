import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatINR, humanise } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { updateEnquiry, createQuotation } from "@/app/actions/admin-sales";

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;

export default async function EnquiryDetail({ params, searchParams }: { params: P; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const isEvent = sp.type === "event";
  const db = await createClient();
  const { data: e } = await db.from(isEvent ? "event_enquiries" : "enquiries").select("*").eq("id", id).maybeSingle();
  if (!e) notFound();
  const [notes, quotes, box, rec, owner] = await Promise.all([
    db.from("enquiry_notes").select("*").eq(isEvent ? "event_enquiry_id" : "enquiry_id", id).order("created_at", { ascending: false }),
    db.from("quotations").select("id, ref, status, total").eq(isEvent ? "event_enquiry_id" : "enquiry_id", id),
    !isEvent && e.gift_box_id ? db.from("gift_boxes").select("*, gift_box_items(qty_per_box, include_story_card, personalisation, products(name, slug, price_inr))").eq("id", e.gift_box_id).single() : Promise.resolve({ data: null }),
    !isEvent && e.ai_recommendation_id ? db.from("ai_gifting_recommendations").select("id, title, price_per_box_inr, review_status").eq("id", e.ai_recommendation_id).single() : Promise.resolve({ data: null }),
    e.assigned_to ? db.from("profiles").select("full_name, email").eq("id", e.assigned_to).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const skip = new Set(["id", "ref", "status", "assigned_to", "created_at", "updated_at", "user_id", "org_id", "gift_box_id", "ai_recommendation_id", "delivery_locations", "source_order_id"]);
  const fields = Object.entries(e).filter(([k, v]) => !skip.has(k) && v !== null && v !== "");

  return (
    <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <Link href={isEvent ? "/admin/enquiries?type=events" : "/admin/enquiries"} className="small">← Enquiries</Link>
      <div className="row row--between">
        <div><p className="eyebrow mb-0">{e.ref} · {humanise(e.kind)}</p><h1 className="mb-0">{isEvent ? e.event_name : e.company_name}</h1></div>
        <StatusBadge status={e.status} />
      </div>
      <div className="two-col">
        <div className="stack">
          <div className="card">
            <dl className="facts">
              {fields.map(([k, v]) => (<Fragment key={k}><dt>{humanise(k)}</dt><dd>{typeof v === "number" && /budget/.test(k) ? formatINR(v) : /date|deadline|required_by/.test(k) ? formatDate(String(v)) : String(v)}</dd></Fragment>))}
            </dl>
          </div>
          {isEvent && Array.isArray(e.delivery_locations) && e.delivery_locations.length > 0 && (
            <div className="card"><p className="card__title">Delivery locations</p>
              <ul className="mb-0">{(e.delivery_locations as { label?: string; city: string; recipients?: number }[]).map((l, i) => <li key={i}>{l.label ? `${l.label} — ` : ""}{l.city}{l.recipients ? ` · ${l.recipients} recipients` : ""}</li>)}</ul>
            </div>
          )}
          {box.data && (
            <div className="card"><p className="card__title">Gift box: {box.data.name} × {box.data.quantity}</p>
              <ul className="small mb-0">{(box.data.gift_box_items as { qty_per_box: number; include_story_card: boolean; personalisation: { value: string }[]; products: { name: string; price_inr: number | null } }[]).map((i, n) => (
                <li key={n}>{i.products.name} × {i.qty_per_box} · {formatINR(i.products.price_inr)}{i.include_story_card ? " · story card" : ""}{i.personalisation.length ? ` · personalised: ${i.personalisation.map((p) => p.value).join(", ")}` : ""}</li>
              ))}</ul>
              {box.data.greeting_message && <p className="small mt-1 mb-0">Greeting: “{box.data.greeting_message}”</p>}
              {box.data.brand_colours?.length > 0 && <p className="small mb-0">Brand colours: {box.data.brand_colours.map((c: string) => <span key={c} className="swatch" style={{ background: c, marginRight: 4 }} title={c} />)}</p>}
            </div>
          )}
          {rec.data && <div className="card"><p className="card__title">From AI concept</p><Link href="/admin/ai-concepts">{rec.data.title}</Link> · {formatINR(rec.data.price_per_box_inr)} per box · <StatusBadge status={rec.data.review_status} /></div>}
          <div className="card">
            <p className="card__title">Internal notes</p>
            {notes.data?.map((n) => <div key={n.id} className="box-line" style={{ gridTemplateColumns: "1fr" }}><span className="tiny muted">{formatDateTime(n.created_at)}</span><span className="small">{n.body}</span></div>)}
            {!notes.data?.length && <p className="small muted">No notes yet.</p>}
          </div>
        </div>
        <aside className="stack">
          <form action={updateEnquiry} className="card stack">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="type" value={isEvent ? "event" : "corporate"} />
            <div className="field"><label htmlFor="st">Status</label>
              <select id="st" name="status" defaultValue={e.status}>{["new", "in_review", "quoted", "won", "lost", "closed"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select>
            </div>
            <p className="small mb-0">Assigned to: <strong>{owner.data ? (owner.data.full_name || owner.data.email) : "nobody yet"}</strong></p>
            <label className="check small"><input type="checkbox" name="assign_to_me" /> Assign to me</label>
            <div className="field"><label htmlFor="nt">Add internal note</label><textarea id="nt" name="note" style={{ minHeight: 80 }} /></div>
            <button className="btn btn--sm">Update</button>
          </form>
          <div className="card stack">
            <p className="card__title mb-0">Quotations</p>
            {quotes.data?.map((q) => <div key={q.id} className="row row--between"><Link href={`/admin/quotations/${q.id}`}>{q.ref}</Link><span className="row"><span className="small">{formatINR(q.total)}</span><StatusBadge status={q.status} /></span></div>)}
            <form action={createQuotation}>
              <input type="hidden" name={isEvent ? "event_enquiry_id" : "enquiry_id"} value={id} />
              <button className="btn btn--outline btn--sm">Create quotation</button>
            </form>
          </div>
          <p className="tiny muted">Contact: {e.contact_name} · {e.email ? <a href={`mailto:${e.email}`}>{e.email}</a> : "no email given"}{e.phone ? ` · ${e.phone}` : ""}</p>
        </aside>
      </div>
    </div>
  );
}
