import Link from "next/link";
import { requireUser, getPrimaryOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatINR } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { ActionForm } from "@/components/action-form";
import { createOrganisation } from "@/app/actions/account";

export const metadata = { title: "My account" };
type SP = Promise<Record<string, string | undefined>>;

export default async function AccountHome({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { user, profile } = await requireUser();
  const org = await getPrimaryOrg(user.id);
  const db = await createClient();
  const [orders, quotes, enquiries, events, concepts, plans] = await Promise.all([
    db.from("orders").select("id, ref, title, status, current_milestone, is_delayed, created_at").order("created_at", { ascending: false }).limit(6),
    db.from("quotations").select("id, ref, title, status, total, valid_until").in("status", ["sent", "accepted"]).order("created_at", { ascending: false }).limit(6),
    db.from("enquiries").select("id, ref, kind, occasion, status, created_at").order("created_at", { ascending: false }).limit(6),
    db.from("event_enquiries").select("id, ref, kind, event_name, status, created_at").order("created_at", { ascending: false }).limit(4),
    db.from("ai_gifting_recommendations").select("id", { count: "exact", head: true }).eq("is_saved", true),
    db.from("yearly_plans").select("id, ref, plan_year, status, yearly_plan_festivals(id, name, festival_date, gift, status)").neq("status", "cancelled").order("created_at", { ascending: false }).limit(3),
  ]);
  const commitments = orders.data?.length
    ? (await db.from("current_delivery_commitments").select("order_id, committed_date, estimated_date, status, is_guaranteed").in("order_id", orders.data.map((o) => o.id))).data ?? []
    : [];

  return (
    <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
      <div>
        <p className="eyebrow mb-0">{org?.organisations?.name ?? "Welcome"}</p>
        <h1>Hello{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}</h1>
      </div>
      {sp.reorder && <div className="notice notice--success">Your reorder request has been sent to our team. We&apos;ll be in touch with a quotation.</div>}
      {sp.denied && <div className="notice notice--error">You don&apos;t have access to that area.</div>}

      {!org && (
        <div className="card">
          <p className="card__title">Set up your organisation</p>
          <p className="small muted">Add your company so colleagues can see the same orders, quotations and tracking.</p>
          <ActionForm action={createOrganisation} submit="Create organisation" className="form-grid">
            <div className="field"><label htmlFor="o-name">Company name</label><input id="o-name" name="name" required /></div>
            <div className="field"><label htmlFor="o-ind">Industry</label><input id="o-ind" name="industry" /></div>
          </ActionForm>
        </div>
      )}

      <div className="kpis">
        <div className="kpi"><strong>{orders.data?.filter((o) => !["delivered", "cancelled"].includes(o.status)).length ?? 0}</strong><span>Active orders</span></div>
        <div className="kpi"><strong>{quotes.data?.filter((q) => q.status === "sent").length ?? 0}</strong><span>Quotations awaiting you</span></div>
        <div className="kpi"><strong>{concepts.count ?? 0}</strong><span>Saved AI concepts</span></div>
      </div>

      <section>
        <div className="row row--between"><h2 style={{ fontSize: "1.5rem" }}>Orders</h2><Link href="/account/orders" className="small">All orders</Link></div>
        {orders.data?.length ? (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Order</th><th>Status</th><th>Delivery</th><th /></tr></thead>
            <tbody>{orders.data.map((o) => {
              const c = commitments.find((x) => x.order_id === o.id);
              return (
                <tr key={o.id}>
                  <td><Link href={`/account/orders/${o.id}`}>{o.ref}</Link><div className="small muted">{o.title}</div></td>
                  <td><StatusBadge status={o.status} /> {o.is_delayed && <span className="badge badge--warning">Running late</span>}</td>
                  <td>{c?.status === "committed" ? <><strong>{formatDate(c.committed_date)}</strong>{c.is_guaranteed && <span className="badge badge--dark" style={{ marginLeft: 6 }}>Guaranteed</span>}</> : <span className="muted small">Being confirmed</span>}</td>
                  <td><Link href={`/account/orders/${o.id}`} className="small">Track →</Link></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <div className="empty-state">No orders yet.</div>}
      </section>

      {(plans.data ?? []).map((p) => (
        <section key={p.id}>
          <div className="row row--between"><h2 style={{ fontSize: "1.5rem" }}>Yearly plan {p.plan_year}</h2><span className="small muted">{p.ref}</span></div>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Festival</th><th>Date</th><th>Gift</th><th>Status</th></tr></thead>
            <tbody>{[...p.yearly_plan_festivals].sort((a, b) => a.festival_date.localeCompare(b.festival_date)).map((f) => (
              <tr key={f.id}><td>{f.name}</td><td>{formatDate(f.festival_date)}</td><td>{f.gift ?? <span className="muted">Being planned</span>}</td><td><StatusBadge status={f.status} /></td></tr>
            ))}</tbody>
          </table></div>
          <p className="small muted mt-1 mb-0">To change your plan, <Link href="/contact">contact us</Link>.</p>
        </section>
      ))}

      <div className="grid grid--2">
        <section className="card">
          <p className="card__title">Quotations</p>
          {quotes.data?.length ? quotes.data.map((q) => (
            <div key={q.id} className="row row--between box-line">
              <span><Link href={`/account/quotes/${q.id}`}>{q.ref}</Link> <span className="small muted">{q.title}</span></span>
              <span className="row"><span className="small">{formatINR(q.total)}</span><StatusBadge status={q.status} /></span>
            </div>
          )) : <p className="small muted mb-0">No quotations yet.</p>}
        </section>
        <section className="card">
          <p className="card__title">Enquiries</p>
          {[...(enquiries.data ?? []).map((e) => ({ ...e, label: e.occasion ?? e.kind })), ...(events.data ?? []).map((e) => ({ ...e, label: e.event_name }))].map((e) => (
            <div key={e.id} className="row row--between box-line">
              <span><strong className="small">{e.ref}</strong> <span className="small muted">{e.label}</span></span>
              <span className="row"><span className="tiny muted">{formatDate(e.created_at)}</span><StatusBadge status={e.status} /></span>
            </div>
          ))}
          {!enquiries.data?.length && !events.data?.length && <p className="small muted mb-0">No enquiries yet. <Link href="/enquire">Start one</Link>.</p>}
        </section>
      </div>
    </div>
  );
}
