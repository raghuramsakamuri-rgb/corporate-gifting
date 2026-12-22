import { requireAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { cancelInvite, setTeamRole } from "@/app/actions/team";
import { NewInviteLink, TeamInviteForm } from "@/components/admin/team-invite";
import { ConfirmButton } from "@/components/confirm-button";
import { formatDate } from "@/lib/format";
import { inviteState, roleLabel } from "@/lib/team";
import { isEmailConfigured } from "@/lib/env";

export const metadata = { title: "Team" };
type SP = Promise<Record<string, string | undefined>>;

export default async function TeamPage({ searchParams }: { searchParams: SP }) {
  const { user: me } = await requireAdmin();
  const sp = await searchParams;
  const db = createServiceClient();
  const [team, inviteRows] = await Promise.all([
    db.from("profiles").select("id, full_name, email, role, created_at").in("role", ["staff", "admin"]).order("role").order("created_at"),
    db.from("team_invites").select("id, email, role, created_at, expires_at, accepted_at, accepted_by, invited_by").order("created_at", { ascending: false }),
  ]);
  const invites = inviteRows.data ?? [];
  const waiting = invites.filter((i) => !i.accepted_at);
  const joined = new Map(invites.filter((i) => i.accepted_by).map((i) => [i.accepted_by as string, i]));
  const adders = [...new Set(invites.map((i) => i.invited_by).filter(Boolean))] as string[];
  const { data: adderRows } = adders.length ? await db.from("profiles").select("id, email").in("id", adders) : { data: [] };
  const emailOf = new Map((adderRows ?? []).map((p) => [p.id, p.email]));
  const by = (id: string | null | undefined) => (id && emailOf.get(id) ? ` by ${emailOf.get(id)}` : "");
  const failed = team.error || inviteRows.error;

  return (
    <div className="stack" style={{ maxWidth: 980, "--gap": "1.5rem" } as React.CSSProperties}>
      <div>
        <h1 className="mb-0">Team</h1>
        <p className="muted mb-0">Add someone&apos;s email, then send them the private link you get. They join by opening it, and create their own password if they&apos;re new.</p>
      </div>
      {sp.error && <div className="notice notice--error" role="alert">{sp.error}</div>}
      {sp.ok && <div className="notice notice--success" role="status">{sp.ok}</div>}
      {failed && <div className="notice notice--error" role="alert">The team list couldn&apos;t be loaded. Please refresh the page.</div>}

      <div className="grid grid--2">
        <div className="card"><p className="card__title">Owner</p><p className="small muted mb-0">Everything, including settings and adding or removing people.</p></div>
        <div className="card"><p className="card__title">Staff</p><p className="small muted mb-0">Enquiries, yearly plans, quotations, orders, vendors and the catalogue. Can&apos;t open settings or change the team.</p></div>
      </div>

      <TeamInviteForm live={Object.fromEntries(waiting.map((i) => [i.email, Date.parse(i.expires_at)]))} />

      {waiting.length > 0 && (
        <section className="stack">
          <h2 className="mb-0" style={{ fontSize: "1.4rem" }}>Waiting to join</h2>
          <ul className="team-list">
            {waiting.map((i) => (
              <li key={i.id} className="team-row">
                <div className="team-row__who">
                  <strong>{i.email}</strong>
                  <span className="small muted">{roleLabel(i.role)} · added {formatDate(i.created_at)}{by(i.invited_by)} · {inviteState(i) === "expired" ? "link expired" : `link works until ${formatDate(i.expires_at)}`}</span>
                </div>
                <NewInviteLink email={i.email} role={i.role} live={Date.parse(i.expires_at)} />
                <form action={cancelInvite}><input type="hidden" name="id" value={i.id} /><ConfirmButton className="btn btn--outline btn--sm btn--remove" message={`Cancel the invitation for ${i.email}? Their link will stop working.`}>Cancel</ConfirmButton></form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="stack">
        <h2 className="mb-0" style={{ fontSize: "1.4rem" }}>On the team</h2>
        <ul className="team-list">
          {team.data?.map((m) => {
            const inv = joined.get(m.id);
            const other = m.role === "admin" ? "staff" : "admin";
            return (
              <li key={m.id} className="team-row">
                <div className="team-row__who">
                  <strong>{m.email}{m.id === me.id ? " (you)" : ""}</strong>
                  <span className="small muted">{m.full_name ? `${m.full_name} · ` : ""}{roleLabel(m.role)} · {inv ? `added ${formatDate(inv.created_at)}${by(inv.invited_by)}` : `account created ${formatDate(m.created_at)}`}</span>
                </div>
                {m.id !== me.id && (
                  <>
                    <form action={setTeamRole}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="role" value={other} /><ConfirmButton className="btn btn--outline btn--sm" message={other === "admin" ? `Make ${m.email} an owner? They'll be able to change settings and add or remove people, including you.` : `Make ${m.email} staff? They'll lose access to settings and the team page.`}>Make {roleLabel(other).toLowerCase()}</ConfirmButton></form>
                    <form action={setTeamRole}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="role" value="customer" /><ConfirmButton className="btn btn--outline btn--sm btn--remove" message={`Remove ${m.email} from the team? They'll lose the dashboard straight away.`}>Remove</ConfirmButton></form>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <p className="tiny muted mb-0">{isEmailConfigured()
          ? "Everyone on the team gets an email for each new enquiry."
          : "New enquiry emails reach only the main inbox for now. Once the website sends from your own domain, everyone on the team will get them."}</p>
      </section>
    </div>
  );
}
