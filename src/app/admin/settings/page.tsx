import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { PasswordCard } from "@/components/password-card";
import { createClient } from "@/lib/supabase/server";
import { env, isEmailConfigured, isEmailTestMode, isServiceRoleConfigured, isWhatsAppConfigured } from "@/lib/env";
import { loadEstimatorSettings } from "@/lib/fulfilment/load";
import { getProvider } from "@/lib/ai/provider";
import { purgeRecipientDataNow, saveEstimatorSettings, saveRetention } from "@/app/actions/admin-settings";
import { roleLabel } from "@/lib/team";
import { formatDateTime } from "@/lib/format";

type SP = Promise<Record<string, string | undefined>>;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const NUMERIC: [string, string, string?][] = [
  ["stock_pick_days", "Pick in-stock items (days)"],
  ["quality_inspection_days", "Incoming quality inspection (days)"],
  ["personalisation_units_per_day", "Personalisation capacity (units/day)"],
  ["personalisation_min_days", "Personalisation minimum (days)"],
  ["packing_boxes_per_day", "Packing capacity (boxes/day)"],
  ["final_qc_days", "Final quality approval (days)"],
  ["dispatch_buffer_days", "Dispatch buffer (days)"],
  ["extra_days_per_10_destinations", "Extra days per 10 destinations"],
];

export default async function AdminSettings({ searchParams }: { searchParams: SP }) {
  const { user: me } = await requireAdmin();
  const sp = await searchParams;
  const db = await createClient();
  const [settings, retention, roleChanges] = await Promise.all([
    loadEstimatorSettings(),
    db.from("app_settings").select("value").eq("key", "recipient_data").maybeSingle(),
    db.from("audit_log").select("created_at, detail, row_id").eq("action", "role_change").order("created_at", { ascending: false }).limit(10),
  ]);
  const ai = getProvider().status();
  const integrations: [string, boolean, string][] = [
    ["Supabase service role", isServiceRoleConfigured(), "Needed for enquiry references, delivery estimates, notifications and AI usage logging."],
    [`AI consultant (${env.aiProvider}, ${env.aiModel})`, ai.ready, ai.ready ? "Configured on the server." : `Not configured (${ai.reason}) — the consultant page tells customers and offers the enquiry form instead.`],
    ["Email (Resend)", isEmailConfigured() || isEmailTestMode(), isEmailConfigured()
      ? `Sending from ${env.notifyFrom}.`
      : isEmailTestMode()
        ? "Test mode: team alerts (new enquiries, AI access requests) go to the Resend account owner's inbox. Customer emails start once NOTIFY_FROM_EMAIL is set on a verified domain."
        : "Not configured — set RESEND_API_KEY to receive team alerts, and NOTIFY_FROM_EMAIL (on a verified domain) for customer emails."],
    ["WhatsApp Cloud API", isWhatsAppConfigured(), "Only customers who opt in receive WhatsApp updates."],
  ];
  const retentionDays = (retention.data?.value as { retention_days?: number } | null)?.retention_days ?? 180;
  const s = settings as unknown as Record<string, number | string | null | number[]>;

  return (
    <div className="stack" style={{ maxWidth: 980, "--gap": "2rem" } as React.CSSProperties}>
      <h1 className="mb-0">Settings</h1>
      {sp.error && <div className="notice notice--error" role="alert">{sp.error}</div>}
      {sp.ok && <div className="notice notice--success" role="status">{sp.ok}</div>}

      <section className="stack">
        <h2 className="mb-0">Your sign-in</h2>
        <PasswordCard email={me.email ?? ""} />
      </section>

      <section className="stack">
        <h2 className="mb-0">Integrations</h2>
        <p className="small muted mb-0">Keys live in server environment variables only. Nothing here displays or stores them.</p>
        <div className="table-wrap"><table className="table"><tbody>
          {integrations.map(([name, ok, note]) => (
            <tr key={name}><td>{name}</td><td>{ok ? <span className="badge badge--success">Configured</span> : <span className="badge badge--warning">Not configured</span>}</td><td className="small muted">{note}</td></tr>
          ))}
        </tbody></table></div>
      </section>

      <section className="stack">
        <h2 className="mb-0">Delivery estimator</h2>
        <p className="small muted mb-0">These operational inputs drive every estimate shown to customers and staff. Estimates are always labelled as estimates; only a committed date confirmed on an order is a commitment.</p>
        <form action={saveEstimatorSettings} className="card stack">
          <div className="field"><label htmlFor="ddc">Default dispatch city</label><input id="ddc" name="default_dispatch_city" defaultValue={String(s.default_dispatch_city ?? "")} /></div>
          <fieldset className="row"><legend className="small">Working days</legend>
            {DAYS.map((d, i) => <label key={d} className="check small"><input type="checkbox" name="working_days" value={i} defaultChecked={(settings.working_days ?? []).includes(i)} /> {d}</label>)}
          </fieldset>
          <div className="grid grid--2">
            {NUMERIC.map(([k, l]) => <div key={k} className="field"><label htmlFor={k}>{l}</label><input id={k} name={k} type="number" min="0" defaultValue={Number(s[k] ?? 0)} /></div>)}
          </div>
          <div><button className="btn btn--sm">Save estimator settings</button></div>
        </form>
        <p className="tiny muted mb-0">Transit times by route are managed under <Link href="/admin/manage/transit_lanes">Transit lanes</Link>; product lead times come from products and vendor sourcing.</p>
      </section>

      <section className="stack">
        <h2 className="mb-0">Recipient data</h2>
        <div className="two-col">
          <form action={saveRetention} className="card stack">
            <div className="field"><label htmlFor="rd">Keep recipient addresses for (days after upload)</label><input id="rd" name="retention_days" type="number" min="7" max="730" defaultValue={retentionDays} /></div>
            <div><button className="btn btn--outline btn--sm">Save</button></div>
          </form>
          <form action={purgeRecipientDataNow} className="card stack">
            <p className="small mb-0">Expired recipient lists are deleted by a scheduled job (see README). You can also run it now.</p>
            <div><button className="btn btn--ghost btn--sm">Purge expired recipient data now</button></div>
          </form>
        </div>
      </section>

      <section className="stack">
        <h2 className="mb-0">Team</h2>
        <p className="small muted mb-0">Add or remove people and change their roles on the <Link href="/admin/team">Team page</Link>.</p>
        {roleChanges.data?.length ? <ul className="tiny muted">{roleChanges.data.map((r, i) => { const d = r.detail as { email?: string; from: string; to: string }; return <li key={i}>{formatDateTime(r.created_at)} · {d.email ? `${d.email}: ` : ""}{roleLabel(d.from)} → {roleLabel(d.to)}</li>; })}</ul> : null}
      </section>
    </div>
  );
}
