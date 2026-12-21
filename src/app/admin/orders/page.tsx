import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatINR, humanise } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

type SP = Promise<Record<string, string | undefined>>;

export default async function AdminOrders({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const db = await createClient();
  let q = db.from("orders").select("id, ref, title, status, current_milestone, is_delayed, recipient_count, requested_by, total, created_at");
  if (sp.filter === "delayed") q = q.eq("is_delayed", true);
  if (sp.filter === "open") q = q.not("status", "in", "(delivered,cancelled)");
  const [{ data }, { data: commitments }] = await Promise.all([
    q.order("created_at", { ascending: false }).limit(300),
    db.from("current_delivery_commitments").select("order_id, committed_date, is_guaranteed, estimated_date, status"),
  ]);
  const byOrder = new Map((commitments ?? []).map((c) => [c.order_id, c]));
  return (
    <div className="stack">
      <h1 className="mb-0">Orders</h1>
      <div className="chips">
        {[["", "All"], ["open", "Open"], ["delayed", "Delayed"]].map(([k, l]) => (
          <Link key={k} className="chip" aria-pressed={(sp.filter ?? "") === k} href={`/admin/orders${k ? `?filter=${k}` : ""}`}>{l}</Link>
        ))}
      </div>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>Ref</th><th>Title</th><th>Stage</th><th>Delivery</th><th className="num">Gifts</th><th className="num">Total</th><th>Status</th></tr></thead>
        <tbody>
          {data?.map((o) => {
            const c = byOrder.get(o.id);
            return (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}`}>{o.ref}</Link></td>
                <td>{o.title}</td>
                <td>{humanise(o.current_milestone ?? "—")}{o.is_delayed && <span className="badge badge--danger" style={{ marginLeft: 6 }}>Delayed</span>}</td>
                <td className="small">
                  {c?.status === "committed" ? <>{formatDate(c.committed_date)} {c.is_guaranteed ? <span className="badge badge--success">Guaranteed</span> : <span className="badge badge--info">Committed</span>}</>
                    : c?.estimated_date ? <>{formatDate(c.estimated_date)} <span className="badge badge--muted">Estimate</span></>
                    : <span className="muted">Requested {formatDate(o.requested_by)}</span>}
                </td>
                <td className="num">{o.recipient_count ?? "—"}</td>
                <td className="num">{formatINR(o.total)}</td>
                <td><StatusBadge status={o.status} /></td>
              </tr>
            );
          })}
          {!data?.length && <tr><td colSpan={7} className="muted">No orders.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
