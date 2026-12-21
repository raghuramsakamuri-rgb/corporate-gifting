import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { decideAiAccess } from "@/app/actions/ai-access";
import { startOfTodayIST } from "@/lib/ai/access";
import { formatDateTime, humanise } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

export const metadata = { title: "AI consultant access" };
type SP = Promise<Record<string, string | undefined>>;
const FILTERS = ["pending", "approved", "denied", "revoked", "all"] as const;

export default async function AiAccessPage({ searchParams }: { searchParams: SP }) {
  await requireStaff();
  const sp = await searchParams;
  const filter = (FILTERS as readonly string[]).includes(sp.status ?? "") ? sp.status! : "pending";
  const db = createServiceClient();
  let q = db.from("ai_access").select("*").order("requested_at", { ascending: false }).limit(200);
  if (filter !== "all") q = q.eq("status", filter);
  const { data: rows } = await q;
  const ids = (rows ?? []).map((r) => r.user_id);

  // Who asked, and how much they have used today and in total.
  const [{ data: profiles }, { data: usage }] = await Promise.all([
    ids.length ? db.from("profiles").select("id, full_name, email, phone").in("id", ids) : Promise.resolve({ data: [] as { id: string; full_name: string | null; email: string | null; phone: string | null }[] }),
    ids.length
      ? db.from("ai_gifting_messages").select("created_at, ai_gifting_sessions!inner(user_id)").eq("role", "user").in("ai_gifting_sessions.user_id", ids)
      : Promise.resolve({ data: [] as { created_at: string; ai_gifting_sessions: { user_id: string } }[] }),
  ]);
  const today = startOfTodayIST();
  const used = (uid: string) => {
    const mine = (usage ?? []).filter((u) => (u.ai_gifting_sessions as unknown as { user_id: string }).user_id === uid);
    return { total: mine.length, today: mine.filter((u) => u.created_at >= today).length };
  };

  return (
    <div className="stack">
      <h1 className="mb-0">AI consultant access</h1>
      <p className="small muted mb-0">
        Customers must ask for access before they can use the AI consultant, so API usage goes to real prospects. Each approved customer gets a daily limit
        of requests (a new brief or a refinement each count as one). Staff accounts always have access.
      </p>
      {sp.ok && <div className="notice notice--success" role="status">{sp.ok}</div>}
      {sp.error && <div className="notice notice--error" role="alert">{sp.error}</div>}
      <div className="chips">
        {FILTERS.map((s) => <Link key={s} className="chip" aria-pressed={filter === s} href={`/admin/ai-access?status=${s}`}>{humanise(s)}</Link>)}
      </div>

      {(rows ?? []).map((r) => {
        const p = profiles?.find((x) => x.id === r.user_id);
        const u = used(r.user_id);
        return (
          <article key={r.user_id} className="card stack">
            <div className="row row--between">
              <div>
                <p className="card__title mb-0">{p?.full_name || p?.email || "Unknown user"}</p>
                <p className="tiny muted mb-0">{[p?.email, p?.phone, r.company].filter(Boolean).join(" · ")}</p>
              </div>
              <StatusBadge status={r.status} />
            </div>
            {r.purpose && <p className="small mb-0"><strong>Planning:</strong> {r.purpose}</p>}
            <p className="tiny muted mb-0">
              Requested {formatDateTime(r.requested_at)}
              {r.decided_at ? ` · decided ${formatDateTime(r.decided_at)}` : ""} · used today {u.today}/{r.daily_limit} · {u.total} requests in total
            </p>
            <form action={decideAiAccess} className="filters">
              <input type="hidden" name="user_id" value={r.user_id} />
              <div className="field"><label htmlFor={`l${r.user_id}`}>Daily limit</label><input id={`l${r.user_id}`} name="daily_limit" type="number" min={1} max={200} defaultValue={r.daily_limit} style={{ width: 90 }} /></div>
              <div className="field" style={{ flex: 2 }}><label htmlFor={`n${r.user_id}`}>Note (shown to the customer if declined)</label><input id={`n${r.user_id}`} name="admin_note" maxLength={1000} defaultValue={r.admin_note ?? ""} /></div>
              <div className="btn-row">
                {r.status !== "approved" && <button className="btn btn--sm" name="decision" value="approve">Approve</button>}
                {r.status === "pending" && <button className="btn btn--sm btn--outline" name="decision" value="deny">Decline</button>}
                {r.status === "approved" && <button className="btn btn--sm btn--outline" name="decision" value="revoke">Revoke</button>}
                <button className="btn btn--sm btn--outline" name="decision" value="save">Save limit & note</button>
              </div>
            </form>
          </article>
        );
      })}
      {!rows?.length && <p className="muted">{filter === "pending" ? "No requests waiting." : "Nothing here."}</p>}
    </div>
  );
}
