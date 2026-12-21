"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";

const back = (msg: string, isError = false): never => redirect(`/admin/settings?${isError ? "error" : "ok"}=${encodeURIComponent(msg)}`);
const int = (f: FormData, k: string, min: number, max: number) => {
  const n = Math.round(Number(f.get(k)));
  if (!Number.isFinite(n) || n < min || n > max) back(`${k.replace(/_/g, " ")} must be between ${min} and ${max}.`, true);
  return n;
};

export async function saveEstimatorSettings(form: FormData) {
  await requireAdmin();
  const days = form.getAll("working_days").map(Number).filter((d) => d >= 0 && d <= 6);
  if (!days.length) back("Choose at least one working day.", true);
  const value = {
    default_dispatch_city: String(form.get("default_dispatch_city") ?? "").trim() || null,
    working_days: [...new Set(days)].sort(),
    stock_pick_days: int(form, "stock_pick_days", 0, 30),
    quality_inspection_days: int(form, "quality_inspection_days", 0, 30),
    personalisation_units_per_day: int(form, "personalisation_units_per_day", 1, 100000),
    personalisation_min_days: int(form, "personalisation_min_days", 0, 60),
    packing_boxes_per_day: int(form, "packing_boxes_per_day", 1, 100000),
    final_qc_days: int(form, "final_qc_days", 0, 30),
    dispatch_buffer_days: int(form, "dispatch_buffer_days", 0, 30),
    extra_days_per_10_destinations: int(form, "extra_days_per_10_destinations", 0, 30),
  };
  const db = await createClient();
  const { error } = await db.from("app_settings").upsert({ key: "estimator", value });
  if (error) back(error.message, true);
  revalidatePath("/admin/settings");
  back("Estimator settings saved.");
}

export async function saveRetention(form: FormData) {
  await requireAdmin();
  const db = await createClient();
  const { error } = await db.from("app_settings").upsert({ key: "recipient_data", value: { retention_days: int(form, "retention_days", 7, 730) } });
  if (error) back(error.message, true);
  back("Retention period saved. It applies to new uploads.");
}

export async function purgeRecipientDataNow() {
  await requireAdmin();
  const { data, error } = await createServiceClient().rpc("purge_expired_recipient_data");
  if (error) back(error.message, true);
  back(`Purged ${data ?? 0} expired recipient list(s).`);
}

/** Change a team member's role. Only admins; the service role is needed because customers can't edit roles. */
export async function setUserRole(form: FormData) {
  const { user } = await requireAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = String(form.get("role"));
  if (!["customer", "staff", "admin"].includes(role)) back("Unknown role.", true);
  const svc = createServiceClient();
  const { data: profile } = await svc.from("profiles").select("id, role").ilike("email", email).maybeSingle();
  if (!profile) back("No account with that email. They need to sign in once first.", true);
  if (profile!.id === user.id && role !== "admin") back("You can’t remove your own admin access.", true);
  const { error } = await svc.from("profiles").update({ role }).eq("id", profile!.id);
  if (error) back(error.message, true);
  await svc.from("audit_log").insert({ actor: user.id, action: "role_change", table_name: "profiles", row_id: profile!.id, detail: { from: profile!.role, to: role } });
  back(`${email} is now ${role}.`);
}
