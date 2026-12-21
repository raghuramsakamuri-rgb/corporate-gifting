import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatINR, humanise } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

type SP = Promise<Record<string, string | undefined>>;

export default async function AdminQuotations({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const db = await createClient();
  let q = db.from("quotations").select("id, ref, title, status, total, valid_until, recipient_count, sent_at, created_at");
  if (sp.status) q = q.eq("status", sp.status);
  const { data } = await q.order("created_at", { ascending: false }).limit(300);
  return (
    <div className="stack">
      <h1 className="mb-0">Quotations</h1>
      {sp.error && <div className="notice notice--error">{sp.error}</div>}
      <p className="small muted mb-0">Create a quotation from an enquiry; it is pre-filled from the customer’s gift box or AI concept.</p>
      <div className="chips">
        {["", "draft", "sent", "accepted", "declined", "expired"].map((s) => (
          <Link key={s} className="chip" aria-pressed={(sp.status ?? "") === s} href={`/admin/quotations${s ? `?status=${s}` : ""}`}>{s ? humanise(s) : "All"}</Link>
        ))}
      </div>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>Ref</th><th>Title</th><th className="num">Gifts</th><th className="num">Total</th><th>Valid until</th><th>Status</th></tr></thead>
        <tbody>
          {data?.map((r) => (
            <tr key={r.id}>
              <td><Link href={`/admin/quotations/${r.id}`}>{r.ref}</Link></td>
              <td>{r.title}</td>
              <td className="num">{r.recipient_count ?? "—"}</td>
              <td className="num">{formatINR(r.total, true)}</td>
              <td>{formatDate(r.valid_until)}</td>
              <td><StatusBadge status={r.status} /></td>
            </tr>
          ))}
          {!data?.length && <tr><td colSpan={6} className="muted">No quotations yet.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
