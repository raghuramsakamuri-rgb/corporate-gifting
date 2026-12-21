import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

export const metadata = { title: "Orders" };

export default async function OrdersPage() {
  await requireUser();
  const db = await createClient();
  const { data: orders } = await db.from("orders").select("id, ref, title, status, is_delayed, recipient_count, created_at").order("created_at", { ascending: false });
  return (
    <div className="stack">
      <h1>Orders & tracking</h1>
      {orders?.length ? (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Order</th><th>Placed</th><th className="num">Gifts</th><th>Status</th></tr></thead>
          <tbody>{orders.map((o) => (
            <tr key={o.id}>
              <td><Link href={`/account/orders/${o.id}`}>{o.ref}</Link><div className="small muted">{o.title}</div></td>
              <td>{formatDate(o.created_at)}</td>
              <td className="num">{o.recipient_count ?? "—"}</td>
              <td><StatusBadge status={o.status} /> {o.is_delayed && <span className="badge badge--warning">Running late</span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <div className="empty-state">You don&apos;t have any orders yet.</div>}
    </div>
  );
}
