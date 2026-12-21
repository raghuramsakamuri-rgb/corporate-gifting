import { requireUser, getPrimaryOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "@/components/action-form";
import { updateProfile } from "@/app/actions/account";
import { PasswordCard } from "@/components/password-card";

export const metadata = { title: "Profile & notifications" };

export default async function SettingsPage() {
  const { user, profile } = await requireUser();
  const org = await getPrimaryOrg(user.id);
  const db = await createClient();
  const { data: prefs } = await db.from("notification_preferences").select("*").eq("user_id", user.id).maybeSingle();
  return (
    <div className="stack" style={{ "--gap": "1.5rem", maxWidth: 760 } as React.CSSProperties}>
      <h1>Profile & notifications</h1>
      <div className="card">
        <ActionForm action={updateProfile} submit="Save settings">
          <div className="form-grid">
            <div className="field"><label htmlFor="n">Name</label><input id="n" name="full_name" defaultValue={profile?.full_name ?? ""} /></div>
            <div className="field"><label htmlFor="p">Phone</label><input id="p" name="phone" defaultValue={profile?.phone ?? ""} /></div>
          </div>
          <p className="card__title mt-1">Order updates</p>
          <label className="check"><input type="checkbox" name="email_updates" defaultChecked={prefs?.email_updates ?? true} /> Email me when my orders progress or dates change</label>
          <label className="check"><input type="checkbox" name="whatsapp_updates" defaultChecked={prefs?.whatsapp_updates ?? false} /> Send updates on WhatsApp (I agree to receive order messages on this number)</label>
          <div className="field"><label htmlFor="w">WhatsApp number</label><input id="w" name="whatsapp_number" defaultValue={prefs?.whatsapp_number ?? ""} placeholder="+91 98765 43210" /></div>
        </ActionForm>
      </div>
      <PasswordCard email={user.email ?? ""} />
      {org && <div className="card small"><p className="card__title">Organisation</p>{org.organisations?.name} · your role: {org.member_role}{org.can_manage_recipients ? " · can manage recipient data" : ""}</div>}
    </div>
  );
}
