import Link from "next/link";
import { notFound } from "next/navigation";
import { addPlanFestival, startFestivalEnquiry, updatePlanFestival, updateYearlyPlan } from "@/app/actions/yearly-plans";
import { StatusBadge } from "@/components/status-badge";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatINR, humanise } from "@/lib/format";
import { createServiceClient } from "@/lib/supabase/server";

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;
type Row = { id: string; name: string; festival_date: string; order_by: string | null; recipient_count: number | null; gift: string | null; status: string; enquiry_id: string | null };

export default async function YearlyPlanDetail({ params, searchParams }: { params: P; searchParams: SP }) {
  await requireStaff();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { data: p } = await createServiceClient().from("yearly_plans").select("*, yearly_plan_festivals(*)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const rows = (p.yearly_plan_festivals as Row[]).sort((a, b) => a.festival_date.localeCompare(b.festival_date));
  return (
    <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <Link href="/admin/yearly-plans" className="small">← Yearly plans</Link>
      <div className="row row--between">
        <div><p className="eyebrow mb-0">{p.ref} · {p.plan_year}</p><h1 className="mb-0">{p.company_name}</h1></div>
        <StatusBadge status={p.status} />
      </div>
      {sp.saved && <div className="notice notice--success">Saved.</div>}
      {sp.error && <div className="notice notice--error">{sp.error}</div>}
      <div className="two-col">
        <div className="stack">
          {rows.map((f) => (
            <div key={f.id} className="card stack">
              <div className="row row--between">
                <div><p className="card__title mb-0">{f.name}</p><span className="small muted">{formatDate(f.festival_date)}</span></div>
                <StatusBadge status={f.status} />
              </div>
              <form action={updatePlanFestival} className="stack">
                <input type="hidden" name="plan_id" value={id} /><input type="hidden" name="id" value={f.id} />
                <div className="form-grid">
                  <div className="field field--full"><label htmlFor={`g-${f.id}`}>Gift</label><input id={`g-${f.id}`} name="gift" defaultValue={f.gift ?? ""} maxLength={300} placeholder="What you agreed to send" /></div>
                  <div className="field"><label htmlFor={`d-${f.id}`}>Festival date</label><input id={`d-${f.id}`} name="festival_date" type="date" required defaultValue={f.festival_date} /></div>
                  <div className="field"><label htmlFor={`o-${f.id}`}>Order by</label><input id={`o-${f.id}`} name="order_by" type="date" defaultValue={f.order_by ?? ""} /></div>
                  <div className="field"><label htmlFor={`n-${f.id}`}>Number of gifts</label><input id={`n-${f.id}`} name="recipient_count" type="number" min={1} defaultValue={f.recipient_count ?? ""} placeholder={p.recipient_count ? `${p.recipient_count} (from the plan)` : ""} /></div>
                  <div className="field"><label htmlFor={`s-${f.id}`}>Status</label><select id={`s-${f.id}`} name="status" defaultValue={f.status}>{["pending", "confirmed", "in_progress", "delivered", "skipped"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select></div>
                </div>
                <div><button className="btn btn--sm">Save</button></div>
              </form>
              {f.enquiry_id
                ? <Link href={`/admin/enquiries/${f.enquiry_id}`} className="small">Open its enquiry and quotation →</Link>
                : f.status !== "skipped" && f.status !== "delivered" && (
                  <form action={startFestivalEnquiry}>
                    <input type="hidden" name="plan_id" value={id} /><input type="hidden" name="id" value={f.id} />
                    <button className="btn btn--outline btn--sm">Start this order</button>
                    <p className="tiny muted mb-0 mt-1">Save any changes first. This opens an enquiry with these details, ready to quote.</p>
                  </form>
                )}
            </div>
          ))}
          <form action={addPlanFestival} className="card stack">
            <p className="card__title mb-0">Add another date</p>
            <input type="hidden" name="plan_id" value={id} />
            <div className="form-grid">
              <div className="field"><label htmlFor="a-n">Festival or occasion</label><input id="a-n" name="name" required maxLength={120} /></div>
              <div className="field"><label htmlFor="a-d">Date</label><input id="a-d" name="festival_date" type="date" required /></div>
            </div>
            <div><button className="btn btn--outline btn--sm">Add</button></div>
          </form>
        </div>
        <aside className="stack">
          <div className="card">
            <dl className="facts">
              <dt>Contact</dt><dd>{p.contact_name}</dd>
              {p.phone && <><dt>Phone</dt><dd><a href={`tel:${p.phone}`}>{p.phone}</a></dd></>}
              {p.email && <><dt>Email</dt><dd><a href={`mailto:${p.email}`}>{p.email}</a></dd></>}
              <dt>Gifts each</dt><dd>{p.recipient_count ?? "Not given"}</dd>
              <dt>Per gift</dt><dd>{p.budget_per_gift === null ? "Not given" : formatINR(p.budget_per_gift)}</dd>
              {p.delivery_location && <><dt>Deliver to</dt><dd>{p.delivery_location}</dd></>}
              <dt>Received</dt><dd>{formatDate(p.created_at)}</dd>
            </dl>
            {p.message && <p className="small mt-1 mb-0">“{p.message}”</p>}
          </div>
          <form action={updateYearlyPlan} className="card stack">
            <input type="hidden" name="plan_id" value={id} />
            <div className="field"><label htmlFor="st">Plan status</label><select id="st" name="status" defaultValue={p.status}>{["new", "in_review", "active", "on_hold", "completed", "cancelled"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select></div>
            <div className="field"><label htmlFor="sn">Private notes</label><textarea id="sn" name="staff_notes" defaultValue={p.staff_notes ?? ""} style={{ minHeight: 100 }} /><small>Only your team sees these.</small></div>
            <button className="btn btn--sm">Save plan</button>
          </form>
        </aside>
      </div>
    </div>
  );
}
