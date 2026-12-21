import Link from "next/link";
import { requireUser, getPrimaryOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ConceptCard, type ConceptRow } from "@/components/concept-card";

export const metadata = { title: "Saved concepts" };

export default async function ConceptsPage() {
  const { user, profile } = await requireUser();
  const org = await getPrimaryOrg(user.id);
  const db = await createClient();
  const [{ data: recs }, { data: sessions }] = await Promise.all([
    db.from("ai_gifting_recommendations").select("*").eq("is_saved", true).order("created_at", { ascending: false }),
    db.from("ai_gifting_sessions").select("id, title, created_at").order("created_at", { ascending: false }).limit(20),
  ]);
  return (
    <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <h1>Saved AI concepts</h1>
      {recs?.length ? (
        <div className="grid grid--2">{(recs as ConceptRow[]).map((c) => <ConceptCard key={c.id} c={c} enquiryDefaults={{ contact_name: profile?.full_name ?? "", email: profile?.email ?? "", company_name: org?.organisations?.name ?? "" }} />)}</div>
      ) : <div className="empty-state">You haven&apos;t saved any concepts yet. <Link href="/consultant">Start a brief</Link>.</div>}
      {sessions?.length ? (
        <div className="card"><p className="card__title">Your consultations</p><ul className="small mb-0">{sessions.map((s) => <li key={s.id}><Link href={`/consultant?session=${s.id}`}>{s.title ?? "Untitled brief"}</Link></li>)}</ul></div>
      ) : null}
    </div>
  );
}
