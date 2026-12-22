"use client";
import { useActionState, useState } from "react";
import { inviteTeammate, type InviteResult } from "@/app/actions/team";

function InviteLink({ link, email }: { link: string; email: string }) {
  const [copied, setCopied] = useState(false);
  const text = `You've been added to the ARV Gifting & Co team. Open this private link to join (it works once, for 7 days): ${link}`;
  return (
    <div className="notice notice--success stack" role="status" style={{ "--gap": "0.7rem" } as React.CSSProperties}>
      <strong>Send this link to {email}</strong>
      <span className="small">They get access when they open it and press “Join the team”. It works once, for 7 days, and is shown only now. Send it only to them.</span>
      <input className="invite-link" readOnly value={link} aria-label={`Join link for ${email}`} onFocus={(e) => e.currentTarget.select()} />
      <div className="row">
        <button type="button" className="btn btn--sm" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => setCopied(false))}>{copied ? "Copied" : "Copy link"}</button>
        <a className="btn btn--outline btn--sm" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
      </div>
    </div>
  );
}

/** `live` holds each waiting email's current link expiry, so a replaced or cancelled link is never left on screen. */
export function TeamInviteForm({ live }: { live: Record<string, number> }) {
  const [state, action, pending] = useActionState<InviteResult, FormData>(inviteTeammate, {});
  return (
    <div className="card stack">
      <form action={action} className="team-add">
        <div className="field"><label htmlFor="team-email">Email</label><input id="team-email" name="email" type="email" required maxLength={254} placeholder="teammate@gmail.com" autoComplete="off" defaultValue={state.error ? state.email : ""} /></div>
        <div className="field"><label htmlFor="team-role">Role</label>
          <select id="team-role" name="role" key={state.error ? state.role : "staff"} defaultValue={(state.error && state.role) || "staff"}><option value="staff">Staff</option><option value="admin">Owner</option></select>
        </div>
        <button className="btn" disabled={pending}>{pending ? "Adding…" : "Add to team"}</button>
      </form>
      {state.error && <div className="notice notice--error" role="alert">{state.error}</div>}
      {state.link && live[state.email!] === state.expires && <InviteLink key={state.link} link={state.link} email={state.email!} />}
    </div>
  );
}

/** Replaces a waiting person's link; the old one stops working. */
export function NewInviteLink({ email, role, live }: { email: string; role: string; live: number }) {
  const [state, action, pending] = useActionState<InviteResult, FormData>(inviteTeammate, {});
  return (
    <>
      <form action={action}>
        <input type="hidden" name="email" value={email} /><input type="hidden" name="role" value={role} />
        <button className="btn btn--outline btn--sm" disabled={pending}>{pending ? "Working…" : "New link"}</button>
      </form>
      {state.error && <div className="notice notice--error team-row__wide" role="alert">{state.error}</div>}
      {state.link && live === state.expires && <div className="team-row__wide"><InviteLink key={state.link} link={state.link} email={email} /></div>}
    </>
  );
}
