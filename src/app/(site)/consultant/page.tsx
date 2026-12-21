import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { BriefForm, RefineForm } from "@/components/consult-forms";
import { ConceptCard, type ConceptRow } from "@/components/concept-card";
import { EnquiryForm } from "@/components/enquiry-form";
import { getProvider } from "@/lib/ai/provider";
import { getCategories, getCollections } from "@/lib/catalogue";
import { getSession, getPrimaryOrg, isStaffRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Brief } from "@/lib/ai/schema";

export const metadata = { title: "AI gifting consultant" };
type SP = Promise<Record<string, string | undefined>>;

export default async function ConsultantPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const status = getProvider().status();
  const { user, profile } = await getSession();
  const org = user ? await getPrimaryOrg(user.id) : null;
  const enquiryDefaults = { contact_name: profile?.full_name ?? "", email: profile?.email ?? "", company_name: org?.organisations?.name ?? "" };

  type SessionRow = { id: string; brief: Brief; title: string | null };
  let session = null as SessionRow | null;
  let messages: { id: string; role: string; content: string }[] = [];
  let concepts: (ConceptRow & { round: number })[] = [];
  if (user && sp.session) {
    const db = await createClient();
    const [{ data: s }, { data: m }, { data: r }] = await Promise.all([
      db.from("ai_gifting_sessions").select("id, brief, title").eq("id", sp.session).maybeSingle(),
      db.from("ai_gifting_messages").select("id, role, content").eq("session_id", sp.session).order("created_at"),
      db.from("ai_gifting_recommendations").select("*").eq("session_id", sp.session).order("round", { ascending: false }).order("created_at"),
    ]);
    session = s as SessionRow | null;
    messages = m ?? [];
    concepts = (r ?? []) as typeof concepts;
  }

  const [categories, regions] = await Promise.all([getCategories(), getCollections("regional")]);
  const rounds = [...new Set(concepts.map((c) => c.round))];

  return (
    <>
      <PageHero eyebrow="Intelligence meets imagination" title={<>Your ideas. Our creativity. <em>AI-powered gifting.</em></>} lead="Describe your occasion, people and budget. Our consultant proposes concepts using only products we actually have, with live prices and a delivery feasibility check — then refines them with you." />
      <section className="section section--tight">
        <div className="container">
          {!status.ready ? (
            <div className="two-col">
              <div className="stack">
                <div className="notice">
                  <strong>The AI consultant isn&apos;t connected yet.</strong> Share your brief below and our gifting team will put concepts together for you instead.
                </div>
                <EnquiryForm defaults={{ ...enquiryDefaults, kind: "corporate" }} />
              </div>
              {isStaffRole(profile) && (
                <aside className="card card--paper small">
                  <p className="card__title">For administrators</p>
                  <p className="mb-0">Set <code className="inline">AI_PROVIDER</code> and the provider&apos;s API key on the server to enable the consultant. Current status: {status.reason}.</p>
                </aside>
              )}
            </div>
          ) : !user ? (
            <div className="cta-band">
              <div><h2>Sign in to start a brief</h2><p>Your concepts are saved to your account so you can revisit, refine and send them for a quotation.</p></div>
              <Link className="btn btn--gold" href="/login?next=/consultant">Sign in</Link>
            </div>
          ) : !session ? (
            <div className="consult">
              <aside className="stack">
                <div className="card card--paper">
                  <p className="card__title">How it works</p>
                  <ol className="small mb-0">
                    <li>Fill in what you know — even a few fields is enough.</li>
                    <li>You get up to three concepts at different budgets, built from our live catalogue.</li>
                    <li>Ask for changes in plain words.</li>
                    <li>Save the ones you like, customise them, or request a quotation. Our team reviews every concept.</li>
                  </ol>
                </div>
                <p className="tiny muted">Prices and delivery estimates are calculated from our catalogue and fulfilment data, not by the AI. Delivery dates are confirmed by our team.</p>
              </aside>
              <BriefForm categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} regions={regions.map((r) => ({ slug: r.slug, name: r.name }))} defaults={{ company_name: org?.organisations?.name ?? "", industry: org?.organisations?.industry ?? "" }} />
            </div>
          ) : (
            <div className="consult">
              <aside className="stack builder__summary">
                <div className="card">
                  <p className="card__title">Brief</p>
                  <p className="small mb-0">
                    {[session.brief.company_name, session.brief.occasion, session.brief.recipient_count && `${session.brief.recipient_count} recipients`, session.brief.budget_per_gift && `₹${session.brief.budget_per_gift}/gift`]
                      .filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="card stack">
                  <div className="chat">
                    {messages.map((m) => {
                      if (m.role === "assistant") {
                        let reply = m.content;
                        try { reply = JSON.parse(m.content).reply ?? m.content; } catch {}
                        return <div key={m.id} className="bubble bubble--assistant">{reply}</div>;
                      }
                      return <div key={m.id} className={`bubble bubble--${m.role}`}>{m.content}</div>;
                    })}
                  </div>
                  <RefineForm sessionId={session.id} />
                </div>
                <Link href="/consultant" className="small">Start a new brief</Link>
              </aside>
              <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
                {rounds.length === 0 && <div className="empty-state">No concepts yet. Try refining your brief, or <Link href="/enquire">send it to our team</Link>.</div>}
                {rounds.map((round, idx) => (
                  <div key={round} className="stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
                    <p className="eyebrow mb-0">{idx === 0 ? "Latest concepts" : `Earlier · round ${round}`}</p>
                    {concepts.filter((c) => c.round === round).map((c) => <ConceptCard key={c.id} c={c} enquiryDefaults={{ ...enquiryDefaults, occasion: session!.brief.occasion ?? "", recipient_count: String(session!.brief.recipient_count ?? ""), budget_per_gift: String(session!.brief.budget_per_gift ?? ""), delivery_location: session!.brief.delivery_location ?? "", required_by: session!.brief.required_by ?? "" }} />)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
