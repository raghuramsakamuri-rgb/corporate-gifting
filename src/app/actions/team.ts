"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getSession, requireAdmin } from "@/lib/auth";
import { env } from "@/lib/env";
import { hashInviteToken, inviteExpiry, isTeamRole, newInviteToken, roleLabel, type TeamRole } from "@/lib/team";

export type InviteResult = { error?: string; link?: string; email?: string; role?: string; expires?: number };
export type JoinResult = { error?: string; full_name?: string };

const EMAIL = /^[^\s@,%*]+@[^\s@,%*]+\.[^\s@,%*]+$/;
const back = (msg: string, isError = false): never => redirect(`/admin/team?${isError ? "error" : "ok"}=${encodeURIComponent(msg)}`);
/** Exact, case-insensitive match: "_" and "\" have special meaning in ilike. */
const exact = (email: string) => email.replace(/[\\_%]/g, (c) => `\\${c}`);

/** Add someone (or replace their unused link). Returns the link once; only its hash is stored. */
export async function inviteTeammate(_prev: InviteResult, form: FormData): Promise<InviteResult> {
  const { user } = await requireAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = String(form.get("role"));
  if (!EMAIL.test(email) || email.length > 254) return { error: "Please enter a valid email address.", email, role };
  if (!isTeamRole(role)) return { error: "Please choose Staff or Owner.", email };

  const db = createServiceClient();
  const { data: member } = await db.from("profiles").select("role").ilike("email", exact(email)).in("role", ["staff", "admin"]).limit(1);
  if (member?.length) return { error: `${email} is already on the team as ${roleLabel(member[0].role)}. You can change their role in the list below.`, email, role };

  const token = newInviteToken();
  const expires_at = inviteExpiry();
  const { error } = await db.from("team_invites").upsert(
    { email, role, token_hash: hashInviteToken(token), invited_by: user.id, created_at: new Date().toISOString(), expires_at, accepted_at: null, accepted_by: null },
    { onConflict: "email" },
  );
  if (error) {
    console.error("[team] invite failed", error.message);
    return { error: "Couldn't add them just now. Please try again.", email, role };
  }
  await db.from("audit_log").insert({ actor: user.id, action: "team_invite", table_name: "team_invites", detail: { email, role } });
  revalidatePath("/admin/team");
  return { link: `${env.siteUrl}/join/${token}`, email, role, expires: Date.parse(expires_at) };
}

export async function cancelInvite(form: FormData) {
  const { user } = await requireAdmin();
  const db = createServiceClient();
  const { data } = await db.from("team_invites").delete().eq("id", String(form.get("id"))).is("accepted_at", null).select("email").maybeSingle();
  if (!data) back("That invitation has already been used or cancelled.", true);
  await db.from("audit_log").insert({ actor: user.id, action: "team_invite_cancelled", table_name: "team_invites", detail: { email: data!.email } });
  revalidatePath("/admin/team");
  back(`Invitation for ${data!.email} cancelled. Their link no longer works.`);
}

/** Change a team member's role, or remove them (role "customer"). Takes effect on their next click. */
export async function setTeamRole(form: FormData) {
  const { user } = await requireAdmin();
  const id = String(form.get("id"));
  const role = String(form.get("role"));
  if (role !== "customer" && !isTeamRole(role)) back("Unknown role.", true);
  if (id === user.id) back("You can't change or remove your own access. Ask another owner.", true);
  const db = createServiceClient();
  const { data: p } = await db.from("profiles").select("email, role").eq("id", id).in("role", ["staff", "admin"]).maybeSingle();
  if (!p) back("That person is no longer on the team.", true);
  const { error } = await db.from("profiles").update({ role }).eq("id", id);
  if (error) back("Couldn't save that change. Please try again.", true);
  if (role === "customer") await db.from("team_invites").delete().eq("accepted_by", id);
  await db.from("audit_log").insert({ actor: user.id, action: "role_change", table_name: "profiles", row_id: id, detail: { email: p!.email, from: p!.role, to: role } });
  revalidatePath("/admin/team");
  back(role === "customer" ? `${p!.email} removed from the team.` : `${p!.email} is now ${roleLabel(role)}.`);
}

/**
 * Use a join link. The link is what grants access; the email must match too.
 * New people choose a password here. People with an account must be signed in,
 * so a link can never be used to take over an existing account.
 */
export async function joinTeam(_prev: JoinResult, form: FormData): Promise<JoinResult> {
  const full_name = String(form.get("full_name") ?? "").trim().slice(0, 120);
  const bad = (error: string): JoinResult => ({ error, full_name });
  const token_hash = hashInviteToken(String(form.get("token") ?? ""));
  const db = createServiceClient();
  const { data: invite } = await db.from("team_invites").select("id, email").eq("token_hash", token_hash).is("accepted_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!invite) return bad("This link has expired or was already used. Ask for a new one.");

  const { user } = await getSession();
  const password = String(form.get("password") ?? "");
  if (user) {
    if (user.email?.toLowerCase() !== invite.email) return bad(`This link is for ${invite.email}. Sign out, then open it again.`);
  } else {
    if (!full_name) return bad("Please enter your name.");
    if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) return bad("Use at least 8 characters, with letters and numbers.");
    if (password !== String(form.get("confirm") ?? "")) return bad("The two passwords don't match.");
  }

  // Claim the link first, so two clicks can't both use it.
  const { data: claimed } = await db.from("team_invites").update({ accepted_at: new Date().toISOString() }).eq("id", invite.id).eq("token_hash", token_hash).is("accepted_at", null).select("role").maybeSingle();
  if (!claimed) return bad("This link was already used. Ask for a new one.");
  const release = () => db.from("team_invites").update({ accepted_at: null }).eq("id", invite.id).eq("token_hash", token_hash);

  let id = user?.id;
  if (!id) {
    const { data, error } = await db.auth.admin.createUser({ email: invite.email, password, email_confirm: true, user_metadata: { full_name } });
    if (error || !data.user) {
      await release();
      if (error?.code === "email_exists") return bad(`${invite.email} already has an account. Sign in, then open this link again.`);
      return bad(error?.code === "weak_password" ? "Please choose a stronger password." : "Couldn't create your account. Please try again.");
    }
    id = data.user.id;
  }

  const { data: before } = await db.from("profiles").select("role").eq("id", id).maybeSingle();
  // Never lower someone who is already an owner.
  const role: TeamRole = before?.role === "admin" ? "admin" : (claimed.role as TeamRole);
  const { data: saved, error } = await db.from("profiles").update({ role }).eq("id", id).select("id");
  if (error || !saved?.length) {
    await release();
    return bad("Couldn't add you to the team. Please open the link again.");
  }
  await db.from("team_invites").update({ accepted_by: id }).eq("id", invite.id);
  await db.from("audit_log").insert({ actor: id, action: "role_change", table_name: "profiles", row_id: id, detail: { email: invite.email, from: before?.role ?? "customer", to: role, via: "invite" } });

  if (!user) {
    const { error: signInError } = await (await createClient()).auth.signInWithPassword({ email: invite.email, password });
    if (signInError) redirect("/login?next=/admin");
  }
  redirect("/admin");
}
