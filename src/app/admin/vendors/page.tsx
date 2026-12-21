import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/status-badge";

const fmt = (v: number | null | undefined, suffix = "") => (v === null || v === undefined ? "—" : `${v}${suffix}`);

export default async function AdminVendors() {
  const db = await createClient();
  const [{ data: vendors }, { data: cards }] = await Promise.all([
    db.from("vendors").select("id, name, company, city, state, status, avg_lead_days, production_capacity_per_week, product_categories").order("name"),
    db.from("vendor_scorecards").select("*"),
  ]);
  const card = new Map((cards ?? []).map((c) => [c.vendor_id, c]));
  return (
    <div className="stack">
      <div className="row row--between">
        <div><h1 className="mb-0">Vendors</h1><p className="small muted mb-0">Private supplier records. Nothing here is shown to customers.</p></div>
        <div className="row"><Link className="btn btn--outline btn--sm" href="/admin/sourcing">Sourcing comparison</Link><Link className="btn btn--sm" href="/admin/manage/vendors/new">Add vendor</Link></div>
      </div>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>Vendor</th><th>Location</th><th className="num">Lead days</th><th className="num">Capacity/wk</th><th className="num">Score</th><th className="num">On time</th><th className="num">QC pass</th><th className="num">Open issues</th><th>Status</th></tr></thead>
        <tbody>
          {vendors?.map((v) => {
            const c = card.get(v.id);
            return (
              <tr key={v.id}>
                <td><Link href={`/admin/vendors/${v.id}`}>{v.name}</Link>{v.company && <div className="tiny muted">{v.company}</div>}</td>
                <td className="small">{[v.city, v.state].filter(Boolean).join(", ") || "—"}</td>
                <td className="num">{fmt(v.avg_lead_days)}</td>
                <td className="num">{fmt(v.production_capacity_per_week)}</td>
                <td className="num">{c?.reviews ? `${c.overall}/5` : "—"}<div className="tiny muted">{c?.reviews ?? 0} reviews</div></td>
                <td className="num">{fmt(c?.on_time_pct, "%")}</td>
                <td className="num">{fmt(c?.qc_pass_pct, "%")}</td>
                <td className="num">{c?.open_issues ? <span className="badge badge--danger">{c.open_issues}</span> : 0}</td>
                <td><StatusBadge status={v.status} /></td>
              </tr>
            );
          })}
          {!vendors?.length && <tr><td colSpan={9} className="muted">No vendors yet. <Link href="/admin/manage/vendors/new">Add the first one</Link>.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
