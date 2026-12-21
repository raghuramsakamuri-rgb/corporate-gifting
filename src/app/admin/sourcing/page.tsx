import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatINR } from "@/lib/format";

type Row = {
  product_id: string; product_name: string; sell_price_inr: number | null; vendor_id: string; vendor_name: string; vendor_status: string;
  unit_cost_inr: number | null; min_order_qty: number | null; lead_days: number | null; capacity_per_week: number | null;
  is_preferred: boolean; is_active: boolean; gross_margin_pct: number | null; vendor_score: number | null;
};

export default async function Sourcing({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const db = await createClient();
  let q = db.from("sourcing_options").select("*").order("product_name");
  if (sp.q) q = q.ilike("product_name", `%${sp.q.replace(/[%_]/g, "")}%`);
  const { data } = await q;
  const groups = new Map<string, Row[]>();
  for (const r of (data ?? []) as Row[]) groups.set(r.product_id, [...(groups.get(r.product_id) ?? []), r]);
  return (
    <div className="stack">
      <h1 className="mb-0">Sourcing comparison</h1>
      <p className="small muted mb-0">Compare vendors for each product on cost, margin, lead time, capacity and score. Add sourcing from a vendor’s page.</p>
      <form className="filters"><div className="field"><label htmlFor="q">Product</label><input id="q" name="q" defaultValue={sp.q ?? ""} /></div><button className="btn btn--outline btn--sm">Filter</button></form>
      {[...groups.values()].map((rows) => {
        const cheapest = Math.min(...rows.filter((r) => r.is_active && r.unit_cost_inr !== null).map((r) => Number(r.unit_cost_inr)));
        const fastest = Math.min(...rows.filter((r) => r.is_active && r.lead_days !== null).map((r) => Number(r.lead_days)));
        return (
          <div key={rows[0].product_id} className="card stack" style={{ "--gap": ".5rem" } as React.CSSProperties}>
            <div className="row row--between"><strong>{rows[0].product_name}</strong><span className="small">Sells at {formatINR(rows[0].sell_price_inr)}</span></div>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Vendor</th><th className="num">Unit cost</th><th className="num">Margin</th><th className="num">Lead days</th><th className="num">MOQ</th><th className="num">Capacity/wk</th><th className="num">Score</th><th /></tr></thead>
              <tbody>
                {rows.sort((a, b) => Number(a.unit_cost_inr ?? 1e12) - Number(b.unit_cost_inr ?? 1e12)).map((r) => (
                  <tr key={r.vendor_id} style={r.is_active ? undefined : { opacity: 0.5 }}>
                    <td><Link href={`/admin/vendors/${r.vendor_id}`}>{r.vendor_name}</Link>{r.vendor_status !== "active" && <span className="badge badge--muted" style={{ marginLeft: 6 }}>{r.vendor_status}</span>}</td>
                    <td className="num">{formatINR(r.unit_cost_inr, true)}{r.is_active && Number(r.unit_cost_inr) === cheapest && <span className="badge badge--success" style={{ marginLeft: 6 }}>Lowest</span>}</td>
                    <td className="num">{r.gross_margin_pct === null ? "—" : `${r.gross_margin_pct}%`}</td>
                    <td className="num">{r.lead_days ?? "—"}{r.is_active && r.lead_days !== null && Number(r.lead_days) === fastest && <span className="badge badge--info" style={{ marginLeft: 6 }}>Fastest</span>}</td>
                    <td className="num">{r.min_order_qty ?? "—"}</td>
                    <td className="num">{r.capacity_per_week ?? "—"}</td>
                    <td className="num">{r.vendor_score ?? "—"}</td>
                    <td>{r.is_preferred && <span className="badge badge--dark">Preferred</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        );
      })}
      {!groups.size && <p className="muted">No sourcing recorded yet.</p>}
    </div>
  );
}
