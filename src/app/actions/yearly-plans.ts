"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { getPrimaryOrg, getSession, requireStaff } from "@/lib/auth";
import { addDays, PLAN_YEAR, pickedDates } from "@/lib/festivals";
import { formatDate } from "@/lib/format";
import { notifyNewEnquiry } from "@/lib/notify";
import type { FormState } from "./enquiries";

const text = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);
const number = (n: z.ZodNumber) => z.preprocess((v) => (v === "" || v === undefined ? null : Number(v)), n.nullable());

const PlanSchema = z.object({
  company_name: z.string().trim().min(2, "Please enter your company").max(160),
  contact_name: z.string().trim().min(2, "Please enter your name").max(120),
  email: z.string().trim().email("Please enter a valid email").or(z.literal("")).default(""),
  phone: text(30),
  recipient_count: number(z.number("Please enter a number").int("Please enter a whole number").positive("Please enter 1 or more").max(1_000_000)),
  budget_per_gift: number(z.number("Please enter an amount").nonnegative("Please enter an amount").max(10_000_000)),
  delivery_location: text(300),
  message: text(3000),
});

/** A customer picks their festivals for the year. Nothing is charged here. */
export async function submitYearlyPlan(_prev: FormState, form: FormData): Promise<FormState> {
  if (form.get("website")) return { ok: true }; // honeypot
  const get = (k: string) => String(form.get(k) ?? "");
  const parsed = PlanSchema.safeParse(Object.fromEntries(form));
  const picked = pickedDates(get, form.getAll("festival").map(String));
  const errors: Record<string, string> = {};
  if (!parsed.success) for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
  const phone = get("phone").trim();
  if (phone && phone.replace(/\D/g, "").length < 8) errors.phone = "Please enter a full phone number";
  if (!phone && !get("email").trim()) errors.phone = "Please add a phone number or an email";
  if (picked.error) errors.festivals = picked.error;
  if (!parsed.success || Object.keys(errors).length) return { error: "Please check the highlighted fields.", fieldErrors: errors };

  const { user } = await getSession();
  const org = user ? await getPrimaryOrg(user.id) : null;
  const db = createServiceClient();
  const d = parsed.data;
  const { data: plan, error } = await db.from("yearly_plans")
    .insert({ ...d, plan_year: PLAN_YEAR, user_id: user?.id ?? null, org_id: org?.org_id ?? null }).select("id, ref").single();
  if (error || !plan) return { error: "We couldn't send your plan just now. Please try again." };
  const { error: rowsError } = await db.from("yearly_plan_festivals").insert(picked.rows.map((r) => ({ ...r, plan_id: plan.id })));
  if (rowsError) {
    await db.from("yearly_plans").delete().eq("id", plan.id); // never leave a plan without its festivals
    return { error: "We couldn't send your plan just now. Please try again." };
  }
  await notifyNewEnquiry({
    ref: plan.ref, kind: "yearly plan", name: `${d.contact_name} (${d.company_name})`, email: d.email, link: `/admin/yearly-plans/${plan.id}`,
    summary: [
      `Festivals:\n${picked.rows.map((r) => `- ${r.name}, ${formatDate(r.festival_date)}`).join("\n")}`,
      d.phone && `Phone: ${d.phone}`, d.recipient_count && `Gifts each time: ${d.recipient_count}`, d.budget_per_gift && `Budget per gift: ₹${d.budget_per_gift}`,
      d.delivery_location && `Deliver to: ${d.delivery_location}`, d.message && `Message: ${d.message}`,
    ].filter((x): x is string => Boolean(x)),
  });
  return { ok: true, ref: plan.ref };
}

const PLAN_STATUSES = ["new", "in_review", "active", "on_hold", "completed", "cancelled"];
const FESTIVAL_STATUSES = ["pending", "confirmed", "in_progress", "delivered", "skipped"];
const dateOrNull = (v: FormDataEntryValue | null) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : null);
const countOrNull = (v: FormDataEntryValue | null) => { const n = Math.floor(Number(v)); return n > 0 ? n : null; };

function done(planId: string, error?: string): never {
  revalidatePath("/admin/yearly-plans");
  revalidatePath(`/admin/yearly-plans/${planId}`);
  redirect(`/admin/yearly-plans/${planId}?${error ? `error=${encodeURIComponent(error)}` : "saved=1"}`);
}

export async function updateYearlyPlan(form: FormData) {
  await requireStaff();
  const id = String(form.get("plan_id"));
  const status = String(form.get("status"));
  const { error } = await createServiceClient().from("yearly_plans")
    .update({ ...(PLAN_STATUSES.includes(status) ? { status } : {}), staff_notes: String(form.get("staff_notes") ?? "").trim().slice(0, 5000) || null }).eq("id", id);
  done(id, error ? "Couldn't save the plan. Please try again." : undefined);
}

export async function updatePlanFestival(form: FormData) {
  await requireStaff();
  const planId = String(form.get("plan_id"));
  const date = dateOrNull(form.get("festival_date"));
  const status = String(form.get("status"));
  if (!date || !FESTIVAL_STATUSES.includes(status)) done(planId, "Please check the festival date.");
  const { error } = await createServiceClient().from("yearly_plan_festivals").update({
    festival_date: date, order_by: dateOrNull(form.get("order_by")), recipient_count: countOrNull(form.get("recipient_count")),
    gift: String(form.get("gift") ?? "").trim().slice(0, 300) || null, status,
  }).eq("id", String(form.get("id"))).eq("plan_id", planId);
  done(planId, error ? "Couldn't save that festival. Please try again." : undefined);
}

export async function addPlanFestival(form: FormData) {
  await requireStaff();
  const planId = String(form.get("plan_id"));
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const date = dateOrNull(form.get("festival_date"));
  if (!name || !date) done(planId, "Please give the festival a name and a date.");
  const { error } = await createServiceClient().from("yearly_plan_festivals").insert({ plan_id: planId, name, festival_date: date, order_by: addDays(date, -28) });
  done(planId, error ? (error.code === "23505" ? `${name} is already in this plan.` : "Couldn't add that festival. Please try again.") : undefined);
}

/** Opens a normal enquiry for one festival, so it can be quoted, ordered and tracked like any other. */
export async function startFestivalEnquiry(form: FormData) {
  await requireStaff();
  const planId = String(form.get("plan_id"));
  const db = createServiceClient();
  const { data: f } = await db.from("yearly_plan_festivals").select("*, yearly_plans(*)").eq("id", String(form.get("id"))).eq("plan_id", planId).maybeSingle();
  if (!f) done(planId, "That festival could not be found.");
  if (f.enquiry_id) redirect(`/admin/enquiries/${f.enquiry_id}`);
  const p = f.yearly_plans as { ref: string; user_id: string | null; org_id: string | null; company_name: string; contact_name: string; email: string; phone: string | null; recipient_count: number | null; budget_per_gift: number | null; delivery_location: string | null };
  const { data: e, error } = await db.from("enquiries").insert({
    kind: "corporate", user_id: p.user_id, org_id: p.org_id, company_name: p.company_name, contact_name: p.contact_name, email: p.email, phone: p.phone,
    occasion: f.name, recipient_count: f.recipient_count ?? p.recipient_count, budget_per_gift: p.budget_per_gift, delivery_location: p.delivery_location,
    required_by: f.festival_date, message: `From yearly plan ${p.ref}.${f.gift ? ` Gift: ${f.gift}` : ""}`,
  }).select("id").single();
  if (error || !e) done(planId, "Couldn't start the order. Please try again.");
  await db.from("yearly_plan_festivals").update({ enquiry_id: e.id, ...(f.status === "pending" || f.status === "confirmed" ? { status: "in_progress" } : {}) }).eq("id", f.id);
  revalidatePath(`/admin/yearly-plans/${planId}`);
  redirect(`/admin/enquiries/${e.id}`);
}
