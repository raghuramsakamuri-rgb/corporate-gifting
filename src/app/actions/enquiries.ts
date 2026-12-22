"use server";
import { z } from "zod";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getSession, getPrimaryOrg } from "@/lib/auth";
import { isServiceRoleConfigured } from "@/lib/env";
import { notifyNewEnquiry } from "@/lib/notify";

export type FormState = { ok?: boolean; ref?: string; error?: string; fieldErrors?: Record<string, string> };

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));
const optNum = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : Number(v)), z.number().nonnegative().nullable());
const optInt = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : Number(v)), z.number().int().positive().nullable());
const optDate = z.preprocess((v) => (v ? v : null), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable());

const EnquirySchema = z.object({
  kind: z.enum(["corporate", "bulk", "gift_box", "region_themed", "ai_concept"]).default("corporate"),
  company_name: z.string().trim().min(2, "Please enter your company").max(160),
  contact_name: z.string().trim().min(2, "Please enter your name").max(120),
  // Phone or email: whichever the customer prefers. The column is not nullable, so no email is stored as "".
  email: z.string().trim().email("Please enter a valid email").or(z.literal("")).default(""),
  phone: opt(30),
  industry: opt(80),
  occasion: opt(120),
  recipient_type: opt(120),
  recipient_count: optInt,
  budget_per_gift: optNum,
  total_budget: optNum,
  delivery_location: opt(300),
  destination_count: optInt,
  required_by: optDate,
  region_preference: opt(80),
  personalisation_notes: opt(1000),
  message: opt(3000),
  gift_box_id: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
  ai_recommendation_id: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
});

function zodErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of err.issues) out[String(i.path[0])] ??= i.message;
  return out;
}

async function insertWithRef(table: "enquiries" | "event_enquiries", row: Record<string, unknown>) {
  // Validated server-side; the service client returns the generated reference.
  // RLS insert policies still protect direct client access.
  if (isServiceRoleConfigured()) {
    const { data, error } = await createServiceClient().from(table).insert(row).select("id, ref").single();
    if (error) throw error;
    return data as { id: string; ref: string };
  }
  const { error } = await (await createClient()).from(table).insert(row);
  if (error) throw error;
  return { id: "", ref: "" };
}

export async function submitEnquiry(_prev: FormState, form: FormData): Promise<FormState> {
  if (form.get("website")) return { ok: true }; // honeypot
  const parsed = EnquirySchema.safeParse(Object.fromEntries(form));
  const phone = String(form.get("phone") ?? "").trim();
  const contactErrors: Record<string, string> = phone
    ? phone.replace(/\D/g, "").length < 8 ? { phone: "Please enter a full phone number" } : {}
    : String(form.get("email") ?? "").trim() ? {} : { phone: "Please add a phone number or an email" };
  if (!parsed.success || Object.keys(contactErrors).length)
    return { error: "Please check the highlighted fields.", fieldErrors: { ...(parsed.success ? {} : zodErrors(parsed.error)), ...contactErrors } };
  const { user } = await getSession();
  const org = user ? await getPrimaryOrg(user.id) : null;

  // A gift box or AI concept may only be attached by its owner.
  if (parsed.data.gift_box_id || parsed.data.ai_recommendation_id) {
    if (!user) return { error: "Please sign in to send a saved box or concept." };
    const db = await createClient();
    if (parsed.data.gift_box_id) {
      const { data } = await db.from("gift_boxes").select("id").eq("id", parsed.data.gift_box_id).eq("owner_id", user.id).maybeSingle();
      if (!data) return { error: "That gift box could not be found." };
    }
    if (parsed.data.ai_recommendation_id) {
      const { data } = await db.from("ai_gifting_recommendations").select("id").eq("id", parsed.data.ai_recommendation_id).maybeSingle();
      if (!data) return { error: "That concept could not be found." };
    }
  }
  try {
    const row = await insertWithRef("enquiries", { ...parsed.data, user_id: user?.id ?? null, org_id: org?.org_id ?? null });
    if (parsed.data.gift_box_id) await createServiceClient().from("gift_boxes").update({ status: "submitted" }).eq("id", parsed.data.gift_box_id);
    if (parsed.data.ai_recommendation_id) await createServiceClient().from("ai_gifting_recommendations").update({ enquiry_id: row.id, is_saved: true }).eq("id", parsed.data.ai_recommendation_id);
    const d = parsed.data;
    await notifyNewEnquiry({
      ref: row.ref, kind: d.kind.replace(/_/g, " "), name: `${d.contact_name} (${d.company_name})`, email: d.email,
      summary: [d.phone && `Phone: ${d.phone}`, d.occasion && `Occasion: ${d.occasion}`, d.recipient_count && `Gifts: ${d.recipient_count}`, d.budget_per_gift && `Budget per gift: ₹${d.budget_per_gift}`, d.personalisation_notes && `Personalisation: ${d.personalisation_notes}`, d.delivery_location && `Deliver to: ${d.delivery_location}`, d.required_by && `Needed by: ${d.required_by}`, d.message && `Message: ${d.message}`].filter((x): x is string => Boolean(x)),
    });
    return { ok: true, ref: row.ref };
  } catch {
    return { error: "We couldn't send your enquiry just now. Please try again." };
  }
}

const EventSchema = z.object({
  kind: z.enum(["event", "wedding"]),
  gifting_type: opt(80),
  event_name: z.string().trim().min(2, "Please name the event").max(160),
  event_date: optDate,
  location: opt(200),
  recipient_count: optInt,
  budget_per_gift: optNum,
  theme: opt(300),
  personalisation_requirements: opt(1500),
  delivery_deadline: optDate,
  additional_requirements: opt(3000),
  contact_name: z.string().trim().min(2, "Please enter your name").max(120),
  email: z.string().trim().email("Please enter a valid email"),
  phone: opt(30),
});

export async function submitEventEnquiry(_prev: FormState, form: FormData): Promise<FormState> {
  if (form.get("website")) return { ok: true };
  const parsed = EventSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Please check the highlighted fields.", fieldErrors: zodErrors(parsed.error) };
  // Multiple delivery locations come in as parallel arrays.
  const labels = form.getAll("loc_label").map(String);
  const cities = form.getAll("loc_city").map(String);
  const counts = form.getAll("loc_recipients").map(String);
  const delivery_locations = cities
    .map((city, i) => ({ label: labels[i]?.trim() || null, city: city.trim(), recipients: counts[i] ? Number(counts[i]) || null : null }))
    .filter((l) => l.city)
    .slice(0, 50);
  const { user } = await getSession();
  try {
    const row = await insertWithRef("event_enquiries", { ...parsed.data, delivery_locations, user_id: user?.id ?? null });
    const d = parsed.data;
    await notifyNewEnquiry({
      ref: row.ref, kind: d.kind, name: `${d.contact_name} — ${d.event_name}`, email: d.email,
      summary: [d.phone && `Phone: ${d.phone}`, d.event_date && `Event date: ${d.event_date}`, d.recipient_count && `Guests/recipients: ${d.recipient_count}`, d.budget_per_gift && `Budget per gift: ₹${d.budget_per_gift}`, delivery_locations.length ? `Locations: ${delivery_locations.map((l) => `${l.label ? l.label + " — " : ""}${l.city}${l.recipients ? ` (${l.recipients})` : ""}`).join("; ")}` : null, d.delivery_deadline && `Needed by: ${d.delivery_deadline}`].filter((x): x is string => Boolean(x)),
    });
    return { ok: true, ref: row.ref };
  } catch {
    return { error: "We couldn't send your enquiry just now. Please try again." };
  }
}
