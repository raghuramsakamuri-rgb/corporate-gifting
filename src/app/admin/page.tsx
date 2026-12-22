import { addDays, todayIST } from "@/lib/festivals";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatINR } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

export const metadata = { title: "Admin" };
type SP = Promise<Record<string, string | undefined>>;

/** ISO date n days ago (request time; pages here are rendered per request). */
function isoDaysAgo(n: number) {
  return new Date(Date.now() - n * 86400_000).toISOString().slice(0, 10);
}

export default async function AdminDashboard({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const db = await createClient();
  const since = isoDaysAgo(180);
  const [newEnq, newEvt, openOrders, delayed, pendingAI, openIssues, pipeline, quotes, delivery, recent, aiRequests, newPlans, dueFestivals] = await Promise.all([
    db.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
    db.from("event_enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
    db.from("orders").select("id", { count: "exact", head: true }).not("status", "in", "(delivered,cancelled)"),
    db.from("orders").select("id, ref, title, current_milestone").eq("is_delayed", true).not("status", "in", "(delivered,cancelled)").limit(10),
    db.from("ai_gifting_recommendations").select("id", { count: "exact", head: true }).eq("review_status", "pending").not("enquiry_id", "is", null),
    db.from("supplier_issues").select("id", { count: "exact", head: true }).eq("status", "open"),
    db.from("analytics_pipeline").select("*").gte("month", since),
    db.from("analytics_quotes").select("*").gte("month", since),
    db.from("analytics_delivery").select("on_time, committed_date, is_guaranteed"),
    db.from("enquiries").select("id, ref, company_name, occasion, recipient_count, status, created_at").order("created_at", { ascending: false }).limit(8),
    db.from("ai_access").select("user_id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("yearly_plans").select("id", { count: "exact", head: true }).eq("status", "new"),
    db.from("yearly_plan_festivals").select("id, yearly_plans!inner(status)", { count: "exact", head: true }).in("status", ["pending", "confirmed"])
      .gte("festival_date", todayIST()).lte("order_by", addDays(todayIST(), 30)).not("yearly_plans.status", "in", "(cancelled,completed,on_hold)"),
  ]);
  const delivered = (delivery.data ?? []).filter((d) => d.on_time !== null);
  const onTime = delivered.length ? Math.round((100 * delivered.filter((d) => d.on_time).length) / delivered.length) : null;
  const sum = (rows: { value_inr?: number | null }[] | null, f: (r: Record<string, unknown>) => boolean) => (rows ?? []).filter(f as never).reduce((a, r) => a + Number(r.value_inr ?? 0), 0);
  const quoted = sum(quotes.data, () => true);
  const won = sum(quotes.data, (r) => r.status === "accepted");
  const months = [...new Set((pipeline.data ?? []).map((r) => r.month as string))].sort();
  const byMonth = months.map((m) => ({ m, n: (pipeline.data ?? []).filter((r) => r.month === m).reduce((a, r) => a + Number(r.enquiries), 0) }));
  const maxN = Math.max(1, ...byMonth.map((x) => x.n));

  return (
    <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
      <h1 className="mb-0">Dashboard</h1>
      {sp.denied && <div className="notice notice--error">That area is for administrators only.</div>}
      <div className="kpis">
        <Link href="/admin/enquiries" className="kpi card-link"><strong>{newEnq.count ?? 0}</strong><span>New corporate enquiries</span></Link>
        <Link href="/admin/enquiries?type=events" className="kpi card-link"><strong>{newEvt.count ?? 0}</strong><span>New event & wedding enquiries</span></Link>
        <Link href="/admin/yearly-plans" className="kpi card-link"><strong>{newPlans.count ?? 0}</strong><span>New yearly plans</span></Link>
        <Link href="/admin/yearly-plans" className={`kpi card-link ${dueFestivals.count ? "kpi--alert" : ""}`}><strong>{dueFestivals.count ?? 0}</strong><span>Yearly plan festivals to order in the next 30 days</span></Link>
        <Link href="/admin/orders" className="kpi card-link"><strong>{openOrders.count ?? 0}</strong><span>Orders in progress</span></Link>
        <Link href="/admin/orders?filter=delayed" className={`kpi card-link ${delayed.data?.length ? "kpi--alert" : ""}`}><strong>{delayed.data?.length ?? 0}</strong><span>Delayed orders</span></Link>
        <Link href="/admin/ai-concepts" className="kpi card-link"><strong>{pendingAI.count ?? 0}</strong><span>AI concepts awaiting review</span></Link>
        <Link href="/admin/ai-access" className={`kpi card-link ${aiRequests.count ? "kpi--alert" : ""}`}><strong>{aiRequests.count ?? 0}</strong><span>AI access requests waiting</span></Link>
        <Link href="/admin/vendors" className={`kpi card-link ${openIssues.count ? "kpi--alert" : ""}`}><strong>{openIssues.count ?? 0}</strong><span>Open supplier issues</span></Link>
        <div className="kpi"><strong>{onTime === null ? "—" : `${onTime}%`}</strong><span>On-time vs committed date ({delivered.length} delivered)</span></div>
        <div className="kpi"><strong>{quoted ? `${Math.round((100 * won) / quoted)}%` : "—"}</strong><span>Quote value won, last 6 months ({formatINR(won)} of {formatINR(quoted)})</span></div>
      </div>

      {delayed.data?.length ? (
        <div className="card">
          <p className="card__title">Needs attention: delayed orders</p>
          <ul className="mb-0">{delayed.data.map((o) => <li key={o.id}><Link href={`/admin/orders/${o.id}`}>{o.ref}</Link> · {o.title} · at {o.current_milestone?.replace(/_/g, " ")}</li>)}</ul>
        </div>
      ) : null}

      <div className="two-col">
        <div className="card">
          <p className="card__title">Recent enquiries</p>
          <div className="table-wrap"><table className="table">
            <tbody>{(recent.data ?? []).map((e) => (
              <tr key={e.id}><td><Link href={`/admin/enquiries/${e.id}`}>{e.ref}</Link></td><td>{e.company_name}<div className="small muted">{e.occasion}</div></td><td className="num">{e.recipient_count ?? "—"}</td><td><StatusBadge status={e.status} /></td><td className="small muted">{formatDate(e.created_at)}</td></tr>
            ))}</tbody>
          </table></div>
        </div>
        <div className="card">
          <p className="card__title">Enquiries per month</p>
          {byMonth.length ? (
            <div className="stack" style={{ "--gap": "0.4rem" } as React.CSSProperties}>
              {byMonth.map((x) => (
                <div key={x.m} className="row small" style={{ flexWrap: "nowrap" }}>
                  <span style={{ width: 70 }}>{formatDate(x.m, { month: "short", year: "2-digit" })}</span>
                  <span className="progress" style={{ flex: 1 }}><span style={{ width: `${(100 * x.n) / maxN}%` }} /></span>
                  <span className="num" style={{ width: 30 }}>{x.n}</span>
                </div>
              ))}
            </div>
          ) : <p className="small muted mb-0">No enquiries yet.</p>}
        </div>
      </div>
    </div>
  );
}
