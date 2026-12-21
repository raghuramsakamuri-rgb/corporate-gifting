import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatINR } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { respondToQuotation } from "@/app/actions/account";

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;

export default async function QuotePage({ params, searchParams }: { params: P; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  await requireUser();
  const db = await createClient();
  const { data: q } = await db.from("quotations").select("*, quotation_items(*)").eq("id", id).maybeSingle();
  if (!q) notFound();
  const items = [...(q.quotation_items ?? [])].sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order);
  const expired = q.valid_until && new Date(q.valid_until) < new Date(new Date().toDateString());
  return (
    <div className="stack" style={{ "--gap": "1.5rem", maxWidth: 900 } as React.CSSProperties}>
      <Link href="/account" className="small">← Back</Link>
      <div className="row row--between">
        <div><p className="eyebrow mb-0">{q.ref}</p><h1 className="mb-0">{q.title}</h1></div>
        <StatusBadge status={q.status} />
      </div>
      {sp.done && <div className="notice notice--success">Thank you — quotation {sp.done}. {sp.done === "accepted" ? "Our team will confirm your order and delivery date shortly." : ""}</div>}
      {sp.error && <div className="notice notice--error">{sp.error}</div>}
      <div className="table-wrap"><table className="table">
        <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Amount</th></tr></thead>
        <tbody>
          {items.map((i: { id: string; description: string; qty: number; unit_price: number; line_total: number }) => (
            <tr key={i.id}><td>{i.description}</td><td className="num">{Number(i.qty)}</td><td className="num">{formatINR(i.unit_price, true)}</td><td className="num">{formatINR(i.line_total, true)}</td></tr>
          ))}
          <tr><td colSpan={3} className="num">Subtotal</td><td className="num">{formatINR(q.subtotal, true)}</td></tr>
          {Number(q.discount) > 0 && <tr><td colSpan={3} className="num">Discount</td><td className="num">−{formatINR(q.discount, true)}</td></tr>}
          <tr><td colSpan={3} className="num">GST ({Number(q.tax_rate)}%)</td><td className="num">{formatINR(q.tax_amount, true)}</td></tr>
          <tr><td colSpan={3} className="num"><strong>Total</strong></td><td className="num"><strong>{formatINR(q.total, true)}</strong></td></tr>
        </tbody>
      </table></div>
      <dl className="facts">
        <dt>Valid until</dt><dd>{formatDate(q.valid_until)}</dd>
        {q.estimated_delivery && (<><dt>Estimated delivery</dt><dd>{formatDate(q.estimated_delivery)} <span className="tiny muted">(an estimate; confirmed when the order is placed)</span></dd></>)}
        {q.customer_notes && (<><dt>Notes</dt><dd>{q.customer_notes}</dd></>)}
        {q.terms && (<><dt>Terms</dt><dd style={{ whiteSpace: "pre-wrap" }}>{q.terms}</dd></>)}
      </dl>
      {q.status === "sent" && !expired && (
        <form action={respondToQuotation} className="row">
          <input type="hidden" name="id" value={q.id} />
          <button className="btn" name="decision" value="accept">Accept quotation</button>
          <button className="btn btn--outline" name="decision" value="decline">Decline</button>
        </form>
      )}
      {q.status === "sent" && expired && <div className="notice">This quotation has expired. Please contact us for an updated one.</div>}
    </div>
  );
}
