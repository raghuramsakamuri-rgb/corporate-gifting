"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { readStoredFiles } from "@/lib/uploads";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => (str(f, k) === "" ? null : Number(str(f, k)));
const done = (vendorId: string, msg: string, isError = false): never =>
  redirect(`/admin/vendors/${vendorId}?${isError ? "error" : "ok"}=${encodeURIComponent(msg)}`);
export async function uploadVendorDocument(form: FormData) {
  const { user } = await requireStaff();
  const vendorId = str(form, "vendor_id");
  const [up] = readStoredFiles(form, "file", `${vendorId}/documents`, { documents: true, max: 1 });
  if (!up) done(vendorId, "Upload a file first.", true);
  const db = await createClient();
  const { error } = await db.from("vendor_documents").insert({
    vendor_id: vendorId, kind: str(form, "kind") || "other", title: str(form, "title") || up.name, storage_path: up.path, expires_on: str(form, "expires_on") || null, uploaded_by: user.id,
  });
  if (error) done(vendorId, error.message, true);
  done(vendorId, "Document uploaded.");
}

export async function saveVendorProduct(form: FormData) {
  await requireStaff();
  const vendorId = str(form, "vendor_id");
  const db = await createClient();
  const row = {
    vendor_id: vendorId, product_id: str(form, "product_id"), vendor_sku: str(form, "vendor_sku") || null,
    unit_cost_inr: num(form, "unit_cost_inr"), min_order_qty: num(form, "min_order_qty"), lead_days: num(form, "lead_days"),
    capacity_per_week: num(form, "capacity_per_week"), is_preferred: form.has("is_preferred"), is_active: !form.has("inactive"),
    notes: str(form, "notes") || null, updated_at: new Date().toISOString(),
  };
  if (!row.product_id) done(vendorId, "Choose a product.", true);
  if (row.is_preferred) await db.from("vendor_products").update({ is_preferred: false }).eq("product_id", row.product_id).neq("vendor_id", vendorId);
  const { error } = await db.from("vendor_products").upsert(row, { onConflict: "vendor_id,product_id" });
  if (error) done(vendorId, error.message, true);
  revalidatePath(`/admin/vendors/${vendorId}`);
  revalidatePath("/admin/sourcing");
  done(vendorId, "Sourcing saved.");
}

export async function removeVendorProduct(form: FormData) {
  await requireStaff();
  const db = await createClient();
  await db.from("vendor_products").delete().eq("id", str(form, "id"));
  revalidatePath(`/admin/vendors/${str(form, "vendor_id")}`);
  done(str(form, "vendor_id"), "Product removed.");
}

export async function recordVendorQuote(form: FormData) {
  const { user } = await requireStaff();
  const vendorId = str(form, "vendor_id");
  const docPath = readStoredFiles(form, "file", `${vendorId}/quotes`, { documents: true, max: 1 })[0]?.path ?? null;
  const db = await createClient();
  const { error } = await db.from("vendor_quotes").insert({
    vendor_id: vendorId, product_id: str(form, "product_id") || null, order_id: str(form, "order_id") || null, quote_ref: str(form, "quote_ref") || null,
    qty: num(form, "qty"), unit_cost_inr: num(form, "unit_cost_inr"), lead_days: num(form, "lead_days"), valid_until: str(form, "valid_until") || null,
    document_path: docPath, status: str(form, "status") || "received", notes: str(form, "notes") || null, recorded_by: user.id,
  });
  if (error) done(vendorId, error.message, true);
  done(vendorId, "Quote recorded.");
}

export async function setVendorQuoteStatus(form: FormData) {
  await requireStaff();
  const db = await createClient();
  const { error } = await db.from("vendor_quotes").update({ status: str(form, "status") }).eq("id", str(form, "id"));
  revalidatePath(`/admin/vendors/${str(form, "vendor_id")}`);
  done(str(form, "vendor_id"), error ? "Could not update the quote." : "Quote updated.", Boolean(error));
}

export async function recordVendorPerformance(form: FormData) {
  const { user } = await requireStaff();
  const vendorId = str(form, "vendor_id");
  const score = (k: string) => { const v = num(form, k); return v && v >= 1 && v <= 5 ? v : null; };
  const onTime = str(form, "delivered_on_time");
  const db = await createClient();
  const { error } = await db.from("vendor_performance").insert({
    vendor_id: vendorId, order_id: str(form, "order_id") || null, quality: score("quality"), pricing: score("pricing"), reliability: score("reliability"),
    communication: score("communication"), customisation: score("customisation"), capacity: score("capacity"),
    delivered_on_time: onTime === "" ? null : onTime === "yes", notes: str(form, "notes") || null, recorded_by: user.id,
  });
  if (error) done(vendorId, error.message, true);
  done(vendorId, "Review recorded.");
}

export async function recordSupplierIssue(form: FormData) {
  const { user } = await requireStaff();
  const vendorId = str(form, "vendor_id");
  const description = str(form, "description");
  if (!description) done(vendorId, "Describe the issue.", true);
  const db = await createClient();
  const { error } = await db.from("supplier_issues").insert({
    vendor_id: vendorId, order_id: str(form, "order_id") || null, product_id: str(form, "product_id") || null,
    severity: str(form, "severity") || "medium", category: str(form, "category") || "quality", description, recorded_by: user.id,
  });
  if (error) done(vendorId, error.message, true);
  done(vendorId, "Issue recorded.");
}

export async function resolveSupplierIssue(form: FormData) {
  await requireStaff();
  const db = await createClient();
  await db.from("supplier_issues").update({ status: "resolved", resolution: str(form, "resolution") || null, resolved_at: new Date().toISOString() }).eq("id", str(form, "id"));
  revalidatePath(`/admin/vendors/${str(form, "vendor_id")}`);
  done(str(form, "vendor_id"), "Issue resolved.");
}

export async function addVendorNote(form: FormData) {
  const { user } = await requireStaff();
  const vendorId = str(form, "vendor_id");
  const body = str(form, "body");
  if (!body) done(vendorId, "Write a note first.", true);
  const db = await createClient();
  const { error } = await db.from("vendor_notes").insert({ vendor_id: vendorId, body: body.slice(0, 5000), author: user.id });
  revalidatePath(`/admin/vendors/${vendorId}`);
  done(vendorId, error ? "Could not save the note." : "Note added.", Boolean(error));
}
