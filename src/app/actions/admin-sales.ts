"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { queueNotification } from "@/lib/notify";
import { env } from "@/lib/env";

const STATUSES = ["new", "in_review", "quoted", "won", "lost", "closed"];

export async function updateEnquiry(form: FormData) {
  const { user } = await requireStaff();
  const table = form.get("type") === "event" ? "event_enquiries" : "enquiries";
  const id = String(form.get("id"));
  const status = String(form.get("status"));
  const db = await createClient();
  const patch: Record<string, unknown> = {};
  if (STATUSES.includes(status)) patch.status = status;
  if (form.has("assign_to_me")) patch.assigned_to = user.id;
  if (Object.keys(patch).length) await db.from(table).update(patch).eq("id", id);
  const note = String(form.get("note") ?? "").trim();
  if (note) await db.from("enquiry_notes").insert({ [table === "enquiries" ? "enquiry_id" : "event_enquiry_id"]: id, body: note.slice(0, 5000), author: user.id });
  revalidatePath(`/admin/enquiries/${id}`);
  redirect(`/admin/enquiries/${id}${table === "event_enquiries" ? "?type=event" : ""}`);
}

/** Create a draft quotation, pre-filled from the enquiry's gift box or AI concept. */
export async function createQuotation(form: FormData) {
  const { user } = await requireStaff();
  const db = await createClient();
  const enquiryId = String(form.get("enquiry_id") ?? "") || null;
  const eventId = String(form.get("event_enquiry_id") ?? "") || null;
  let orgId: string | null = null;
  let customer: string | null = null;
  let recipients: number | null = null;
  let title = "Gifting proposal";
  const lines: { kind: string; product_id: string | null; description: string; qty: number; unit_price: number }[] = [];

  if (enquiryId) {
    const { data: e } = await db.from("enquiries").select("*").eq("id", enquiryId).single();
    if (e) {
      orgId = e.org_id; customer = e.user_id; recipients = e.recipient_count; title = `${e.occasion ?? "Gifting"} — ${e.company_name}`;
      const boxes = recipients ?? 1;
      if (e.gift_box_id) {
        const { data: items } = await db.from("gift_box_items").select("qty_per_box, include_story_card, products(id, name, price_inr, story_cards(addon_price_inr))").eq("gift_box_id", e.gift_box_id);
        for (const i of items ?? []) {
          const p = i.products as unknown as { id: string; name: string; price_inr: number | null; story_cards: { addon_price_inr: number | null } | null };
          lines.push({ kind: "product", product_id: p.id, description: p.name, qty: i.qty_per_box * boxes, unit_price: Number(p.price_inr ?? 0) });
          if (i.include_story_card) lines.push({ kind: "story_card", product_id: p.id, description: `Story card — ${p.name}`, qty: boxes, unit_price: Number(p.story_cards?.addon_price_inr ?? 0) });
        }
      } else if (e.ai_recommendation_id) {
        const { data: rec } = await db.from("ai_gifting_recommendations").select("items").eq("id", e.ai_recommendation_id).single();
        for (const i of (rec?.items ?? []) as { product_id: string; name: string; qty_per_box: number; unit_price_inr: number | null }[]) {
          lines.push({ kind: "product", product_id: i.product_id, description: i.name, qty: i.qty_per_box * boxes, unit_price: Number(i.unit_price_inr ?? 0) });
        }
      }
    }
  }
  if (eventId) {
    const { data: e } = await db.from("event_enquiries").select("*").eq("id", eventId).single();
    if (e) { orgId = e.org_id; customer = e.user_id; recipients = e.recipient_count; title = e.event_name; }
  }
  const { data: q, error } = await db
    .from("quotations")
    .insert({ enquiry_id: enquiryId, event_enquiry_id: eventId, org_id: orgId, customer_user_id: customer, prepared_by: user.id, title, recipient_count: recipients, valid_until: new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10) })
    .select("id")
    .single();
  if (error || !q) redirect(`/admin/quotations?error=${encodeURIComponent(error?.message ?? "failed")}`);
  if (lines.length) await db.from("quotation_items").insert(lines.map((l, i) => ({ ...l, quotation_id: q.id, sort_order: i })));
  if (enquiryId) await db.from("enquiries").update({ status: "in_review" }).eq("id", enquiryId).eq("status", "new");
  if (eventId) await db.from("event_enquiries").update({ status: "in_review" }).eq("id", eventId).eq("status", "new");
  redirect(`/admin/quotations/${q.id}`);
}

export async function updateQuotation(form: FormData) {
  await requireStaff();
  const id = String(form.get("id"));
  const db = await createClient();
  const num = (k: string, d = 0) => (form.get(k) === "" || form.get(k) === null ? d : Number(form.get(k)));
  await db.from("quotations").update({
    title: String(form.get("title") ?? "").slice(0, 200) || "Gifting proposal",
    valid_until: String(form.get("valid_until") ?? "") || null,
    estimated_delivery: String(form.get("estimated_delivery") ?? "") || null,
    discount: num("discount"),
    tax_rate: num("tax_rate", 18),
    customer_notes: String(form.get("customer_notes") ?? "") || null,
    terms: String(form.get("terms") ?? "") || null,
    org_id: String(form.get("org_id") ?? "") || null,
    customer_user_id: String(form.get("customer_user_id") ?? "") || null,
  }).eq("id", id);
  revalidatePath(`/admin/quotations/${id}`);
}

export async function addQuotationLine(form: FormData) {
  await requireStaff();
  const id = String(form.get("quotation_id"));
  const db = await createClient();
  const productId = String(form.get("product_id") ?? "") || null;
  let description = String(form.get("description") ?? "").trim();
  let unit = form.get("unit_price") === "" ? null : Number(form.get("unit_price"));
  if (productId) {
    const { data: p } = await db.from("products").select("name, price_inr").eq("id", productId).single();
    description ||= p?.name ?? "";
    if (unit === null) unit = Number(p?.price_inr ?? 0);
  }
  if (!description) return;
  await db.from("quotation_items").insert({
    quotation_id: id, product_id: productId, kind: String(form.get("kind") ?? "product"), description: description.slice(0, 300),
    qty: Math.max(0.01, Number(form.get("qty")) || 1), unit_price: Math.max(0, unit ?? 0), sort_order: 999,
  });
  revalidatePath(`/admin/quotations/${id}`);
}

export async function removeQuotationLine(form: FormData) {
  await requireStaff();
  const db = await createClient();
  await db.from("quotation_items").delete().eq("id", String(form.get("line_id")));
  revalidatePath(`/admin/quotations/${form.get("quotation_id")}`);
}

export async function sendQuotation(form: FormData) {
  const { user } = await requireStaff();
  const id = String(form.get("id"));
  const db = await createClient();
  const { data: q } = await db.from("quotations").select("*, enquiries(email, contact_name), event_enquiries(email, contact_name)").eq("id", id).single();
  if (!q) return;
  if (!q.customer_user_id && !q.org_id) redirect(`/admin/quotations/${id}?error=${encodeURIComponent("Link the quotation to a customer account or organisation first, so they can view and accept it.")}`);
  await db.from("quotations").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", id);
  await db.from("enquiries").update({ status: "quoted" }).eq("id", q.enquiry_id ?? "00000000-0000-0000-0000-000000000000");
  await db.from("event_enquiries").update({ status: "quoted" }).eq("id", q.event_enquiry_id ?? "00000000-0000-0000-0000-000000000000");
  const contact = (q.enquiries ?? q.event_enquiries) as { email: string; contact_name: string } | null;
  if (contact?.email) {
    await queueNotification({
      channel: "email", to: contact.email, template: "quotation_sent", subject: `Your ARV Gifting & Co quotation ${q.ref}`, createdBy: user.id,
      body: `Hello ${contact.contact_name},\n\nYour quotation ${q.ref} (${q.title}) is ready. View and accept it here: ${env.siteUrl}/account/quotes/${q.id}\n\nTeam ARV Gifting & Co`,
    });
  }
  revalidatePath(`/admin/quotations/${id}`);
}

/** Turn an accepted quotation into an order (milestones are created by the database). */
export async function createOrderFromQuotation(form: FormData) {
  const { user } = await requireStaff();
  const id = String(form.get("id"));
  const db = await createClient();
  const { data: q } = await db.from("quotations").select("*, quotation_items(*), enquiries(delivery_location, destination_count, required_by, company_name)").eq("id", id).single();
  if (!q || q.status !== "accepted") redirect(`/admin/quotations/${id}?error=${encodeURIComponent("Only accepted quotations can become orders.")}`);
  const e = q.enquiries as { delivery_location: string | null; destination_count: number | null; required_by: string | null } | null;
  const { data: order, error } = await db
    .from("orders")
    .insert({
      quotation_id: q.id, org_id: q.org_id, customer_user_id: q.customer_user_id, title: q.title, recipient_count: q.recipient_count,
      destination_count: e?.destination_count ?? 1, delivery_location: e?.delivery_location ?? null, requested_by: e?.required_by ?? null, total: q.total, created_by: user.id,
    })
    .select("id")
    .single();
  if (error || !order) redirect(`/admin/quotations/${id}?error=${encodeURIComponent(error?.message ?? "Could not create order")}`);
  const items = (q.quotation_items ?? []) as { product_id: string | null; description: string; qty: number; unit_price: number; sort_order: number }[];
  if (items.length) await db.from("order_items").insert(items.map((i) => ({ order_id: order.id, product_id: i.product_id, description: i.description, qty: i.qty, unit_price: i.unit_price, sort_order: i.sort_order })));
  if (q.enquiry_id) await db.from("enquiries").update({ status: "won" }).eq("id", q.enquiry_id);
  if (q.event_enquiry_id) await db.from("event_enquiries").update({ status: "won" }).eq("id", q.event_enquiry_id);
  redirect(`/admin/orders/${order.id}`);
}

/** Link a quotation to the customer by email (finds their account). */
export async function linkQuotationCustomer(form: FormData) {
  await requireStaff();
  const id = String(form.get("id"));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const svc = createServiceClient();
  const { data: profile } = await svc.from("profiles").select("id").ilike("email", email).maybeSingle();
  if (!profile) redirect(`/admin/quotations/${id}?error=${encodeURIComponent("No account with that email. Ask the customer to sign up first.")}`);
  const { data: member } = await svc.from("organisation_members").select("org_id").eq("user_id", profile.id).limit(1).maybeSingle();
  const db = await createClient();
  await db.from("quotations").update({ customer_user_id: profile.id, org_id: member?.org_id ?? null }).eq("id", id);
  revalidatePath(`/admin/quotations/${id}`);
}

export async function reviewConcept(form: FormData) {
  const { user } = await requireStaff();
  const db = await createClient();
  const status = String(form.get("review_status"));
  if (!["approved", "needs_changes", "rejected", "pending"].includes(status)) return;
  await db.from("ai_gifting_recommendations").update({
    review_status: status, review_notes: String(form.get("review_notes") ?? "") || null, reviewed_by: user.id, reviewed_at: new Date().toISOString(),
  }).eq("id", String(form.get("id")));
  revalidatePath("/admin/ai-concepts");
}
