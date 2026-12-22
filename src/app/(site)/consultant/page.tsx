import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { BriefForm, RefineForm, AccessRequestForm } from "@/components/consult-forms";
import { ConceptCard, type ConceptRow } from "@/components/concept-card";
import { EnquiryForm } from "@/components/enquiry-form";
import { getProvider } from "@/lib/ai/provider";
import { getCategories, getCollections } from "@/lib/catalogue";
import { getSession, getPrimaryOrg, isStaffRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Brief } from "@/lib/ai/schema";
import { getAiAccess } from "@/lib/ai/access";

export const metadata = {
  title: "AI Gifting Consultant",
  description: "Describe your occasion, people and budget, and our AI gifting consultant suggests three gift concepts from our catalogue.",
};
type SP = Promise<Record<string, string | undefined>>;

export default async function ConsultantPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const status = getProvider().status();
  const { user, profile } = await getSession();
  const org = user ? await getPrimaryOrg(user.id) : null;
  const staff = isStaffRole(profile);
  const access = user && !staff ? await getAiAccess(user.id) : null;
  const canUse = staff || access?.status === "approved";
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
          {!user ? (
            <div className="stack">
              <div className="cta-band">
                <div><h2>Sign in to use the AI consultant</h2><p>The consultant is available to approved business customers. Sign in to request access — or send your brief to our team now, no account needed.</p></div>
                <div className="btn-row">
                  <Link className="btn btn--gold" href="/login?next=/consultant">Sign in</Link>
                  <Link className="btn btn--ghost-light" href="/enquire">Send a brief instead</Link>
                </div>
              </div>
            </div>
          ) : !canUse ? (
            <div className="two-col">
              <div className="stack">
                {access?.status === "pending" ? (
                  <div className="notice">
                    <strong>Your request is with our team.</strong> We review every request personally and will email you once it&apos;s approved, usually within one working day.
                  </div>
                ) : access?.status === "denied" || access?.status === "revoked" ? (
                  <div className="notice notice--warn">
                    <strong>We can&apos;t offer AI consultant access to this account right now.</strong>{access.adminNote ? <> {access.adminNote}</> : null} Our team is happy to put concepts together for you — just send your brief below.
                  </div>
                ) : (
                  <>
                    <div className="notice">
                      <strong>The AI consultant is available by approval.</strong> Tell us a little about your gifting plans and we&apos;ll switch it on for your account.
                    </div>
                    <AccessRequestForm defaults={{ company: org?.organisations?.name ?? "" }} />
                  </>
                )}
                {access?.status !== "none" && <EnquiryForm defaults={{ ...enquiryDefaults, kind: "corporate" }} />}
              </div>
              <aside className="card card--paper small">
                <p className="card__title">Prefer to talk to a person?</p>
                <p className="mb-0">Our gifting team can propose concepts by hand. <Link href="/enquire">Send us your brief</Link> or <Link href="/contact">contact us</Link>.</p>
              </aside>
            </div>
          ) : !status.ready ? (
            <div className="two-col">
              <div className="stack">
                <div className="notice">
                  <strong>The AI consultant isn&apos;t connected yet.</strong> Share your brief below and our gifting team will put concepts together for you instead.
                </div>
                <EnquiryForm defaults={{ ...enquiryDefaults, kind: "corporate" }} />
              </div>
              {staff && (
                <aside className="card card--paper small">
                  <p className="card__title">For administrators</p>
                  <p className="mb-0">Set <code className="inline">AI_PROVIDER</code> and the provider&apos;s API key on the server to enable the consultant. Current status: {status.reason}.</p>
                </aside>
              )}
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
                {access && <p className="tiny muted mb-0">{Math.max(0, access.dailyLimit - access.usedToday)} of {access.dailyLimit} AI requests left today.</p>}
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
