import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatINR, humanise } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

type SP = Promise<Record<string, string | undefined>>;

export default async function AdminEnquiries({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const events = sp.type === "events";
  const db = await createClient();
  let q = events
    ? db.from("event_enquiries").select("id, ref, kind, event_name, event_date, recipient_count, budget_per_gift, delivery_deadline, status, created_at")
    : db.from("enquiries").select("id, ref, kind, company_name, occasion, recipient_count, budget_per_gift, required_by, status, created_at");
  if (sp.status) q = q.eq("status", sp.status);
  const { data } = await q.order("created_at", { ascending: false }).limit(300);
  const rows = (data ?? []) as Record<string, string | number | null>[];
  const base = events ? "/admin/enquiries?type=events" : "/admin/enquiries?";
  return (
    <div className="stack">
      <div className="tabs">
        <Link href="/admin/enquiries" aria-current={!events ? "page" : undefined}>Corporate & bulk</Link>
        <Link href="/admin/enquiries?type=events" aria-current={events ? "page" : undefined}>Events & weddings</Link>
      </div>
      <h1 className="mb-0">{events ? "Event & wedding enquiries" : "Corporate enquiries"}</h1>
      <div className="chips">
        {["", "new", "in_review", "quoted", "won", "lost", "closed"].map((s) => (
          <Link key={s} className="chip" aria-pressed={(sp.status ?? "") === s} href={`${base}${s ? `&status=${s}` : ""}`}>{s ? humanise(s) : "All"}</Link>
        ))}
      </div>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>Ref</th><th>{events ? "Event" : "Company"}</th><th>Type</th><th className="num">Gifts</th><th className="num">Per gift</th><th>Needed by</th><th>Status</th><th>Received</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={String(r.id)}>
              <td><Link href={`/admin/enquiries/${r.id}${events ? "?type=event" : ""}`}>{r.ref}</Link></td>
              <td>{events ? r.event_name : r.company_name}<div className="small muted">{events ? formatDate(r.event_date as string) : r.occasion}</div></td>
              <td><span className="badge badge--muted">{humanise(String(r.kind))}</span></td>
              <td className="num">{r.recipient_count ?? "—"}</td>
              <td className="num">{r.budget_per_gift ? formatINR(r.budget_per_gift) : "—"}</td>
              <td>{formatDate((events ? r.delivery_deadline : r.required_by) as string)}</td>
              <td><StatusBadge status={String(r.status)} /></td>
              <td className="small muted">{formatDate(r.created_at as string)}</td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={8} className="muted">No enquiries.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
