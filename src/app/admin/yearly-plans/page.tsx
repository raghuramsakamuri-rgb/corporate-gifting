import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { requireStaff } from "@/lib/auth";
import { addDays, todayIST } from "@/lib/festivals";
import { formatDate } from "@/lib/format";
import { createServiceClient } from "@/lib/supabase/server";

export const metadata = { title: "Yearly plans" };

export default async function YearlyPlans() {
  await requireStaff();
  const db = createServiceClient();
  const today = todayIST();
  const [plans, next] = await Promise.all([
    db.from("yearly_plans").select("id, ref, plan_year, company_name, contact_name, recipient_count, status, created_at, yearly_plan_festivals(count)").order("created_at", { ascending: false }).limit(300),
    db.from("yearly_plan_festivals").select("id, name, festival_date, order_by, gift, status, recipient_count, yearly_plans!inner(id, company_name, recipient_count, status)")
      .gte("festival_date", today).in("status", ["pending", "confirmed", "in_progress"]).not("yearly_plans.status", "in", "(cancelled,completed,on_hold)").order("festival_date").limit(100),
  ]);
  type Next = { id: string; name: string; festival_date: string; order_by: string | null; gift: string | null; status: string; recipient_count: number | null; yearly_plans: { id: string; company_name: string; recipient_count: number | null } };
  const upcoming = (next.data ?? []) as unknown as Next[];
  return (
    <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
      <div><h1 className="mb-0">Yearly plans</h1><p className="muted mb-0">Customers who chose their festivals for the year.</p></div>
      {(plans.error || next.error) && <div className="notice notice--error">Couldn&apos;t load the yearly plans. Please refresh the page.</div>}
      <section>
        <h2 style={{ fontSize: "1.4rem" }}>Coming up</h2>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Festival</th><th>Company</th><th>Order by</th><th>Gift</th><th className="num">Gifts</th><th>Status</th></tr></thead>
          <tbody>
            {upcoming.map((f) => {
              const late = f.status !== "in_progress" && f.order_by !== null && f.order_by <= addDays(today, 7);
              return (
                <tr key={f.id}>
                  <td><strong>{f.name}</strong><div className="small muted">{formatDate(f.festival_date)}</div></td>
                  <td><Link href={`/admin/yearly-plans/${f.yearly_plans.id}`}>{f.yearly_plans.company_name}</Link></td>
                  <td>{formatDate(f.order_by)} {late && <span className="badge badge--danger">{f.order_by! < today ? "Overdue" : "This week"}</span>}</td>
                  <td>{f.gift ?? <span className="muted">Not chosen</span>}</td>
                  <td className="num">{f.recipient_count ?? f.yearly_plans.recipient_count ?? "—"}</td>
                  <td><StatusBadge status={f.status} /></td>
                </tr>
              );
            })}
            {!upcoming.length && <tr><td colSpan={6} className="muted">Nothing coming up.</td></tr>}
          </tbody>
        </table></div>
      </section>
      <section>
        <h2 style={{ fontSize: "1.4rem" }}>All plans</h2>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Ref</th><th>Company</th><th>Year</th><th className="num">Festivals</th><th className="num">Gifts each</th><th>Status</th><th>Received</th></tr></thead>
          <tbody>
            {(plans.data ?? []).map((p) => (
              <tr key={p.id}>
                <td><Link href={`/admin/yearly-plans/${p.id}`}>{p.ref}</Link></td>
                <td>{p.company_name}<div className="small muted">{p.contact_name}</div></td>
                <td>{p.plan_year}</td>
                <td className="num">{(p.yearly_plan_festivals as { count: number }[])[0]?.count ?? 0}</td>
                <td className="num">{p.recipient_count ?? "—"}</td>
                <td><StatusBadge status={p.status} /></td>
                <td className="small muted">{formatDate(p.created_at)}</td>
              </tr>
            ))}
            {!plans.data?.length && <tr><td colSpan={7} className="muted">No yearly plans yet. Customers sign up at <Link href="/yearly-plan">the yearly plan page</Link>.</td></tr>}
          </tbody>
        </table></div>
      </section>
    </div>
  );
}
