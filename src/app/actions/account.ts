"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readSheet } from "read-excel-file/node";
import Papa from "papaparse";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { validateRecipientRows } from "@/lib/recipients";
import { formatDate } from "@/lib/format";

export type ActionState = { ok?: boolean; error?: string; message?: string };

export async function createOrganisation(_p: ActionState, form: FormData): Promise<ActionState> {
  const { user } = await requireUser();
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Please enter your company name." };
  const db = await createClient();
  const { data: orgId, error } = await db.rpc("create_organisation", { p_name: name.slice(0, 160), p_industry: String(form.get("industry") ?? "").slice(0, 80) || null });
  if (error || !orgId) return { error: "Could not create the organisation." };
  // Bring this person's earlier boxes, enquiries, quotations and orders into the
  // new organisation, so colleagues see them and recipient lists can be uploaded.
  const svc = createServiceClient();
  await Promise.all([
    svc.from("gift_boxes").update({ org_id: orgId }).eq("owner_id", user.id).is("org_id", null),
    svc.from("enquiries").update({ org_id: orgId }).eq("user_id", user.id).is("org_id", null),
    svc.from("event_enquiries").update({ org_id: orgId }).eq("user_id", user.id).is("org_id", null),
    svc.from("quotations").update({ org_id: orgId }).eq("customer_user_id", user.id).is("org_id", null),
    svc.from("orders").update({ org_id: orgId }).eq("customer_user_id", user.id).is("org_id", null),
  ]);
  revalidatePath("/account");
  return { ok: true, message: "Organisation created." };
}

export async function updateProfile(_p: ActionState, form: FormData): Promise<ActionState> {
  const { user } = await requireUser();
  const db = await createClient();
  const { error } = await db.from("profiles").update({ full_name: String(form.get("full_name") ?? "").slice(0, 120), phone: String(form.get("phone") ?? "").slice(0, 30) || null }).eq("id", user.id);
  const whatsapp = String(form.get("whatsapp_number") ?? "").replace(/[^\d+]/g, "").slice(0, 16);
  const wantsWhatsApp = form.get("whatsapp_updates") === "on" && whatsapp.length >= 10;
  const { data: existing } = await db.from("notification_preferences").select("whatsapp_opt_in_at").eq("user_id", user.id).maybeSingle();
  const { error: prefErr } = await db.from("notification_preferences").upsert({
    user_id: user.id,
    email_updates: form.get("email_updates") === "on",
    whatsapp_updates: wantsWhatsApp,
    whatsapp_number: whatsapp || null,
    whatsapp_opt_in_at: wantsWhatsApp ? existing?.whatsapp_opt_in_at ?? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  });
  if (error || prefErr) return { error: "Could not save your settings." };
  revalidatePath("/account/settings");
  return { ok: true, message: "Saved." };
}

export async function respondToQuotation(form: FormData) {
  await requireUser();
  const id = String(form.get("id"));
  const accept = form.get("decision") === "accept";
  const db = await createClient();
  const { error } = await db.rpc("respond_to_quotation", { p_id: id, p_accept: accept });
  revalidatePath(`/account/quotes/${id}`);
  redirect(`/account/quotes/${id}?${error ? `error=${encodeURIComponent(error.message)}` : `done=${accept ? "accepted" : "declined"}`}`);
}

export async function requestReorder(form: FormData) {
  await requireUser();
  const db = await createClient();
  const qty = Number(form.get("quantity")) || null;
  const by = String(form.get("required_by") ?? "") || null;
  const { data, error } = await db.rpc("request_reorder", { p_order: String(form.get("order_id")), p_quantity: qty, p_required_by: by });
  if (error) redirect(`/account/orders/${form.get("order_id")}?error=reorder`);
  revalidatePath("/account");
  redirect(`/account?reorder=${data}`);
}

const MAX_BYTES = 4 * 1024 * 1024; // stays under hosting request limits (~4.5 MB on Vercel)

/** Validate and store a recipient spreadsheet for an order (authorised members only). */
export async function uploadRecipients(_p: ActionState & { errors?: { row: number; field: string; message: string }[] }, form: FormData) {
  const { user } = await requireUser();
  const orderId = String(form.get("order_id"));
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a CSV or Excel file." };
  if (file.size > MAX_BYTES) return { error: "The file is larger than 4 MB. Split it into smaller files." };
  const db = await createClient();
  const { data: order } = await db.from("orders").select("id, org_id").eq("id", orderId).maybeSingle();
  if (!order?.org_id) return { error: "Order not found." };
  const { data: allowed } = await db.rpc("can_manage_recipients", { p_org: order.org_id });
  if (!allowed) return { error: "You don't have permission to manage recipient details for this organisation. Ask your organisation owner." };

  let table: unknown[][];
  try {
    if (/\.xlsx$/i.test(file.name)) {
      table = (await readSheet(Buffer.from(await file.arrayBuffer()))) as unknown as unknown[][];
    } else if (/\.csv$/i.test(file.name)) {
      table = Papa.parse<string[]>(await file.text(), { skipEmptyLines: true }).data;
    } else return { error: "Please upload a .csv or .xlsx file." };
  } catch {
    return { error: "We couldn't read that file. Please use the template." };
  }
  const svc = createServiceClient();
  const { data: settings } = await svc.from("app_settings").select("value").eq("key", "recipient_data").maybeSingle();
  const retentionDays = Number((settings?.value as { retention_days?: number })?.retention_days ?? 180);
  const { rows, errors, headerErrors } = validateRecipientRows(table);
  const retention = new Date(Date.now() + retentionDays * 86400_000).toISOString().slice(0, 10);

  if (headerErrors.length || errors.length) {
    await svc.from("recipient_uploads").insert({
      org_id: order.org_id, order_id: orderId, uploaded_by: user.id, file_name: file.name.slice(0, 200),
      row_count: rows.length, valid_count: 0, error_count: errors.length + headerErrors.length,
      errors: [...headerErrors.map((m) => ({ row: 1, field: "Header", message: m })), ...errors].slice(0, 500), status: "rejected", retention_until: retention,
    });
    return { error: headerErrors[0] ?? `${errors.length} problem${errors.length === 1 ? "" : "s"} found. Nothing was saved — please fix them and upload again.`, errors: [...headerErrors.map((m) => ({ row: 1, field: "Header", message: m })), ...errors].slice(0, 100) };
  }
  const { data: upload, error } = await svc
    .from("recipient_uploads")
    .insert({ org_id: order.org_id, order_id: orderId, uploaded_by: user.id, file_name: file.name.slice(0, 200), row_count: rows.length, valid_count: rows.length, error_count: 0, status: "accepted", retention_until: retention })
    .select("id")
    .single();
  if (error || !upload) return { error: "Could not save the upload." };
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500).map((r) => ({ ...r, upload_id: upload.id, org_id: order.org_id, order_id: orderId }));
    const { error: e } = await svc.from("recipient_personalisations").insert(chunk);
    if (e) {
      await svc.from("recipient_uploads").delete().eq("id", upload.id);
      return { error: "Could not save the recipients. Nothing was stored." };
    }
  }
  revalidatePath(`/account/orders/${orderId}`);
  return { ok: true, message: `${rows.length} recipients saved. They'll be kept until ${formatDate(retention)}, then deleted.` };
}

/** Set or change the signed-in person's password, so they can sign in without an email link. */
export async function setPassword(_p: ActionState, form: FormData): Promise<ActionState> {
  await requireUser();
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return { error: "Use a mix of letters and numbers." };
  if (password !== confirm) return { error: "The two passwords don’t match." };
  const db = await createClient();
  const { error } = await db.auth.updateUser({ password });
  if (error) {
    if (/same/i.test(error.message)) return { error: "That’s already your password." };
    if (/reauth|recent/i.test(error.message)) return { error: "For security, sign out and sign in again with an email link, then set your password." };
    if (/weak|pwned|compromised/i.test(error.message)) return { error: "That password is too easy to guess. Please choose another." };
    return { error: error.message };
  }
  return { ok: true, message: "Password saved. You can now sign in with your email and this password." };
}
