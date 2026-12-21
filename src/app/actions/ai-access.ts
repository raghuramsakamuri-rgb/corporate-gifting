"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import { getSession, requireStaff } from "@/lib/auth";
import { queueNotification } from "@/lib/notify";
import { env } from "@/lib/env";
import { site } from "@/lib/site";

export type AccessState = { ok?: boolean; error?: string };

/** A signed-in customer asks to use the AI consultant. The team is alerted. */
export async function requestAiAccess(_prev: AccessState, form: FormData): Promise<AccessState> {
  const { user, profile } = await getSession();
  if (!user) return { error: "Please sign in first." };
  const company = String(form.get("company") ?? "").trim().slice(0, 160);
  const purpose = String(form.get("purpose") ?? "").trim().slice(0, 1000);
  if (company.length < 2) return { error: "Please tell us your company or organisation." };
  if (purpose.length < 10) return { error: "Please tell us a little about what you're planning." };

  const db = createServiceClient();
  const { data: existing } = await db.from("ai_access").select("status").eq("user_id", user.id).maybeSingle();
  if (existing?.status === "approved") return { ok: true };
  const { error } = await db.from("ai_access").upsert({
    user_id: user.id, status: "pending", company, purpose, requested_at: new Date().toISOString(), decided_at: null, decided_by: null,
  });
  if (error) return { error: "We couldn't send your request just now. Please try again." };

  try {
    const { data: team } = await db.from("profiles").select("email").in("role", ["staff", "admin"]);
    for (const t of team ?? []) {
      if (!t.email) continue;
      await queueNotification({
        channel: "email", to: t.email, template: "staff_ai_access_request",
        subject: `AI consultant access request — ${profile?.full_name || profile?.email || "a customer"}`,
        body: `${profile?.full_name || "A customer"} <${profile?.email ?? ""}> asked to use the AI consultant.\n\nCompany: ${company}\nPlanning: ${purpose}\n\nApprove or decline: ${env.siteUrl}/admin/ai-access`,
      });
    }
  } catch {
    // The request is saved; alerts are best-effort.
  }
  revalidatePath("/consultant");
  return { ok: true };
}

const DECISIONS = { approve: "approved", deny: "denied", revoke: "revoked" } as const;

/** The team approves, declines or revokes access, and sets the daily limit. */
export async function decideAiAccess(form: FormData) {
  const { user } = await requireStaff();
  const userId = String(form.get("user_id"));
  const decision = String(form.get("decision")) as keyof typeof DECISIONS;
  const status = DECISIONS[decision];
  const limit = Math.max(1, Math.min(200, Math.round(Number(form.get("daily_limit")) || 10)));
  const note = String(form.get("admin_note") ?? "").trim().slice(0, 1000) || null;
  const db = createServiceClient();
  const { data: before } = await db.from("ai_access").select("status").eq("user_id", userId).maybeSingle();
  if (!before) redirect("/admin/ai-access?error=That+request+no+longer+exists.");

  const patch: Record<string, unknown> = { daily_limit: limit, admin_note: note };
  if (status) Object.assign(patch, { status, decided_at: new Date().toISOString(), decided_by: user.id });
  await db.from("ai_access").update(patch).eq("user_id", userId);

  if (status === "approved" && before.status !== "approved") {
    const { data: p } = await db.from("profiles").select("email, full_name").eq("id", userId).maybeSingle();
    if (p?.email) {
      await queueNotification({
        channel: "email", to: p.email, template: "ai_access_approved",
        subject: `You now have access to the ${site.brand} AI gifting consultant`,
        body: `Hello${p.full_name ? ` ${p.full_name}` : ""},\n\nYour access to our AI gifting consultant is approved. You can use it up to ${limit} times a day:\n${env.siteUrl}/consultant\n\nTeam ${site.brand}`,
      });
    }
  }
  revalidatePath("/admin/ai-access");
  revalidatePath("/admin");
  const msg = status ? `Access ${status}.` : "Saved.";
  redirect(`/admin/ai-access?ok=${encodeURIComponent(msg)}`);
}
