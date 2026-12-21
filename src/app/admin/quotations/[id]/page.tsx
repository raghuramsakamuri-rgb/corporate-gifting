import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { formatDate, formatINR, humanise } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { addQuotationLine, createOrderFromQuotation, linkQuotationCustomer, removeQuotationLine, sendQuotation, updateQuotation } from "@/app/actions/admin-sales";

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;
const KINDS = ["product", "packaging", "personalisation", "story_card", "delivery", "other"];

export default async function QuotationEditor({ params, searchParams }: { params: P; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const db = await createClient();
  const { data: q } = await db.from("quotations").select("*, quotation_items(*), enquiries(id, ref, company_name, email), event_enquiries(id, ref, event_name, email)").eq("id", id).maybeSingle();
  if (!q) notFound();
  const [{ data: products }, { data: order }] = await Promise.all([
    db.from("products").select("id, name, price_inr").eq("status", "published").order("name").limit(500),
    db.from("orders").select("id, ref").eq("quotation_id", id).maybeSingle(),
  ]);
  let customerEmail: string | null = null;
  if (q.customer_user_id) {
    const { data: p } = await createServiceClient().from("profiles").select("email").eq("id", q.customer_user_id).maybeSingle();
    customerEmail = p?.email ?? null;
  }
  const items = ((q.quotation_items ?? []) as { id: string; kind: string; description: string; qty: number; unit_price: number; line_total: number; sort_order: number }[]).sort((a, b) => a.sort_order - b.sort_order);
  const enq = (q.enquiries ?? q.event_enquiries) as { id: string; ref: string; email: string } | null;
  const editable = q.status === "draft" || q.status === "sent";

  return (
    <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <Link href="/admin/quotations" className="small">← Quotations</Link>
      <div className="row row--between">
        <div><p className="eyebrow mb-0">{q.ref}</p><h1 className="mb-0">{q.title}</h1></div>
        <StatusBadge status={q.status} />
      </div>
      {sp.error && <div className="notice notice--error" role="alert">{sp.error}</div>}
      {enq && <p className="small mb-0">From enquiry <Link href={`/admin/enquiries/${enq.id}${q.event_enquiry_id ? "?type=event" : ""}`}>{enq.ref}</Link> · contact {enq.email}</p>}

      <div className="table-wrap"><table className="table">
        <thead><tr><th>Type</th><th>Description</th><th className="num">Qty</th><th className="num">Unit</th><th className="num">Line total</th><th /></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td><span className="badge badge--muted">{humanise(i.kind)}</span></td>
              <td>{i.description}{Number(i.unit_price) === 0 && <span className="badge badge--warning" style={{ marginLeft: 6 }}>Price needed</span>}</td>
              <td className="num">{i.qty}</td>
              <td className="num">{formatINR(i.unit_price, true)}</td>
              <td className="num">{formatINR(i.line_total, true)}</td>
              <td>{editable && <form action={removeQuotationLine}><input type="hidden" name="line_id" value={i.id} /><input type="hidden" name="quotation_id" value={id} /><button className="link-btn small">Remove</button></form>}</td>
            </tr>
          ))}
          {!items.length && <tr><td colSpan={6} className="muted">No lines yet.</td></tr>}
        </tbody>
        <tfoot>
          <tr><td colSpan={4} className="num">Subtotal</td><td className="num">{formatINR(q.subtotal, true)}</td><td /></tr>
          <tr><td colSpan={4} className="num">Discount</td><td className="num">−{formatINR(q.discount, true)}</td><td /></tr>
          <tr><td colSpan={4} className="num">GST {q.tax_rate}%</td><td className="num">{formatINR(q.tax_amount, true)}</td><td /></tr>
          <tr><td colSpan={4} className="num"><strong>Total</strong></td><td className="num"><strong>{formatINR(q.total, true)}</strong></td><td /></tr>
        </tfoot>
      </table></div>

      {editable && (
        <form action={addQuotationLine} className="card filters">
          <input type="hidden" name="quotation_id" value={id} />
          <div className="field"><label htmlFor="k">Type</label><select id="k" name="kind">{KINDS.map((k) => <option key={k} value={k}>{humanise(k)}</option>)}</select></div>
          <div className="field"><label htmlFor="p">Catalogue product</label>
            <select id="p" name="product_id"><option value="">— none —</option>{products?.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatINR(p.price_inr)})</option>)}</select>
          </div>
          <div className="field"><label htmlFor="d">Description</label><input id="d" name="description" placeholder="Defaults to product name" /></div>
          <div className="field"><label htmlFor="qn">Qty</label><input id="qn" name="qty" type="number" min="0.01" step="0.01" defaultValue={q.recipient_count ?? 1} /></div>
          <div className="field"><label htmlFor="u">Unit price (₹)</label><input id="u" name="unit_price" type="number" min="0" step="0.01" placeholder="Catalogue price" /></div>
          <button className="btn btn--sm">Add line</button>
        </form>
      )}

      <div className="two-col">
        <form action={updateQuotation} className="card stack">
          <p className="card__title mb-0">Details</p>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="org_id" value={q.org_id ?? ""} />
          <input type="hidden" name="customer_user_id" value={q.customer_user_id ?? ""} />
          <div className="field"><label htmlFor="t">Title</label><input id="t" name="title" defaultValue={q.title} /></div>
          <div className="grid grid--2">
            <div className="field"><label htmlFor="v">Valid until</label><input id="v" name="valid_until" type="date" defaultValue={q.valid_until ?? ""} /></div>
            <div className="field"><label htmlFor="ed">Estimated delivery</label><input id="ed" name="estimated_delivery" type="date" defaultValue={q.estimated_delivery ?? ""} /><span className="hint">Shown as an estimate, not a commitment.</span></div>
            <div className="field"><label htmlFor="ds">Discount (₹)</label><input id="ds" name="discount" type="number" min="0" step="0.01" defaultValue={q.discount} /></div>
            <div className="field"><label htmlFor="tx">GST rate %</label><input id="tx" name="tax_rate" type="number" min="0" max="100" step="0.01" defaultValue={q.tax_rate} /></div>
          </div>
          <div className="field"><label htmlFor="cn">Notes for customer</label><textarea id="cn" name="customer_notes" defaultValue={q.customer_notes ?? ""} /></div>
          <div className="field"><label htmlFor="tm">Terms</label><textarea id="tm" name="terms" defaultValue={q.terms ?? ""} /></div>
          {editable && <button className="btn btn--sm">Save details</button>}
        </form>
        <aside className="stack">
          <div className="card stack">
            <p className="card__title mb-0">Customer</p>
            <p className="small mb-0">{customerEmail ? <>Linked to <strong>{customerEmail}</strong></> : "Not linked to an account yet."}</p>
            {editable && (
              <form action={linkQuotationCustomer} className="row">
                <input type="hidden" name="id" value={id} />
                <input name="email" type="email" required placeholder="customer@company.com" defaultValue={enq?.email ?? ""} aria-label="Customer email" />
                <button className="btn btn--outline btn--sm">Link</button>
              </form>
            )}
          </div>
          <div className="card stack">
            <p className="card__title mb-0">Next step</p>
            {q.status === "draft" && <form action={sendQuotation}><input type="hidden" name="id" value={id} /><button className="btn btn--sm">Send to customer</button><p className="tiny muted mt-1 mb-0">Emails a link if email is configured, and lets them accept online.</p></form>}
            {q.status === "sent" && <div className="small mb-0">Sent {formatDate(q.sent_at)} — waiting for the customer to respond. <form action={sendQuotation} style={{ display: "inline" }}><input type="hidden" name="id" value={id} /><button className="link-btn small">Resend</button></form></div>}
            {q.status === "accepted" && !order && <form action={createOrderFromQuotation}><input type="hidden" name="id" value={id} /><button className="btn btn--sm">Create order</button></form>}
            {order && <p className="small mb-0">Order <Link href={`/admin/orders/${order.id}`}>{order.ref}</Link> created.</p>}
            {q.status === "declined" && <p className="small mb-0">The customer declined on {formatDate(q.responded_at)}.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
