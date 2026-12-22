import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { hashInviteToken, inviteState, roleLabel } from "@/lib/team";
import { JoinForm } from "@/components/join-form";

export const metadata: Metadata = { title: "Join the team", robots: { index: false, follow: false }, referrer: "same-origin" };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = createServiceClient();
  const [{ data: invite }, { user }] = await Promise.all([
    db.from("team_invites").select("email, role, accepted_at, expires_at").eq("token_hash", hashInviteToken(token)).maybeSingle(),
    getSession(),
  ]);
  const open = invite && inviteState(invite) === "open";
  let body: React.ReactNode;
  if (!open) {
    body = <div className="notice notice--error" role="alert">This link has expired, was cancelled or has already been used. Ask the person who sent it for a new one. Already joined? <Link href="/login?next=/admin">Sign in</Link>.</div>;
  } else if (user && user.email?.toLowerCase() !== invite.email) {
    body = (
      <div className="form-card stack">
        <p className="mb-0">This link is for <strong>{invite.email}</strong>, but you&apos;re signed in as {user.email}. Sign out, then open the link again.</p>
        <form action="/auth/signout" method="post"><button className="btn">Sign out</button></form>
      </div>
    );
  } else {
    const hasAccount = !user && Boolean((await db.from("profiles").select("id").eq("email", invite.email).limit(1)).data?.length);
    body = hasAccount ? (
      <div className="form-card stack">
        <p className="mb-0"><strong>{invite.email}</strong> already has an account here. Sign in and you&apos;ll come straight back to join.</p>
        <div><Link className="btn" href={`/login?next=${encodeURIComponent(`/join/${token}`)}`}>Sign in</Link></div>
      </div>
    ) : <JoinForm token={token} email={invite.email} needsPassword={!user} />;
  }
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 520 }}>
        <p className="eyebrow">ARV Gifting & Co team</p>
        <h1 style={{ fontSize: "2.4rem" }}>Join the team</h1>
        {open && <p className="muted">You&apos;ve been added as {roleLabel(invite.role)}. Joining gives you the team dashboard.</p>}
        {body}
      </div>
    </section>
  );
}
