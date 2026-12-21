"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { notifyOrderCustomers } from "@/lib/notify";
import { checkFeasibility, parseLocation } from "@/lib/fulfilment/load";
import { formatDate } from "@/lib/format";

const MAX_FILE = 10 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const back = (orderId: string, msg?: string, isError = false): never =>
  redirect(`/admin/orders/${orderId}${msg ? `?${isError ? "error" : "ok"}=${encodeURIComponent(msg)}` : ""}`);

/** Upload files for an order to the private bucket, under <order_id>/<folder>/. */
async function uploadOrderFiles(orderId: string, folder: string, files: File[]) {
  const db = await createClient();
  const paths: { path: string; kind: "image" | "document"; name: string }[] = [];
  for (const file of files) {
    if (!file || file.size === 0) continue;
    if (file.size > MAX_FILE) throw new Error(`${file.name} is larger than 10 MB.`);
    if (!ALLOWED.includes(file.type)) throw new Error(`${file.name}: only JPG, PNG, WebP, HEIC or PDF files are accepted.`);
    const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-80);
    const path = `${orderId}/${folder}/${crypto.randomUUID()}-${safe}`;
    const { error } = await db.storage.from("order-files").upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    paths.push({ path, kind: file.type.startsWith("image/") ? "image" : "document", name: file.name });
  }
  return paths;
}

export async function updateOrderStatus(form: FormData) {
  await requireStaff();
  const id = str(form, "order_id");
  const status = str(form, "status");
  if (!["confirmed", "in_progress", "dispatched", "delivered", "on_hold", "cancelled"].includes(status)) return;
  const db = await createClient();
  await db.from("orders").update({ status, dispatch_city: str(form, "dispatch_city") || null, delivery_location: str(form, "delivery_location") || null }).eq("id", id);
  revalidatePath(`/admin/orders/${id}`);
}

export async function updateMilestone(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const status = str(form, "status");
  if (!["pending", "in_progress", "completed", "skipped"].includes(status)) return;
  const db = await createClient();
  const { data: before } = await db.from("order_fulfilment_milestones").select("status, started_at").eq("id", str(form, "id")).single();
  const now = new Date().toISOString();
  await db.from("order_fulfilment_milestones").update({
    status,
    planned_date: str(form, "planned_date") || null,
    is_delayed: form.has("is_delayed"),
    customer_note: str(form, "customer_note").slice(0, 500) || null,
    started_at: status !== "pending" ? before?.started_at ?? now : null,
    completed_at: status === "completed" ? now : null,
    updated_by: user.id,
  }).eq("id", str(form, "id"));

  // Tell customers when a stage is completed, if asked to.
  if (status === "completed" && before?.status !== "completed" && form.has("notify")) {
    const { data: def } = await db.from("milestone_definitions").select("customer_label").eq("code", str(form, "code")).single();
    const note = str(form, "customer_note");
    await notifyOrderCustomers(orderId, `Update: ${def?.customer_label ?? "progress"}`, `${def?.customer_label ?? "A stage"} is complete for your order.${note ? `\n\n${note}` : ""}`, user.id);
  }
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function recordDelay(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const reason = str(form, "reason");
  if (!reason) back(orderId, "A delay needs a reason.", true);
  const db = await createClient();
  const code = str(form, "milestone_code") || null;
  const significant = form.has("is_significant");
  const newDate = str(form, "new_expected_date") || null;
  const { data: live } = await db.from("current_delivery_commitments").select("committed_date, estimated_date").eq("order_id", orderId).maybeSingle();
  const { data: ev, error } = await db.from("order_delay_events").insert({
    order_id: orderId, milestone_code: code, reason: reason.slice(0, 2000), is_significant: significant,
    previous_date: live?.committed_date ?? live?.estimated_date ?? null, new_expected_date: newDate, recorded_by: user.id,
  }).select("id").single();
  if (error || !ev) back(orderId, error?.message ?? "Could not record the delay.", true);
  if (code) await db.from("order_fulfilment_milestones").update({ is_delayed: true, updated_by: user.id }).eq("order_id", orderId).eq("code", code);

  if (significant && form.has("notify")) {
    const message = str(form, "customer_message") || `We're sorry — part of your order is taking longer than planned.${newDate ? ` We now expect delivery by ${formatDate(newDate)}.` : ""} Our team will keep you updated.`;
    await db.from("order_updates").insert({ order_id: orderId, milestone_code: code, title: "Revised timeline", body: message, visibility: "customer", author: user.id });
    const sent = await notifyOrderCustomers(orderId, "Revised delivery timeline", message, user.id);
    await db.from("order_delay_events").update({ customer_notified: sent.length > 0 }).eq("id", ev!.id);
  }
  back(orderId, significant ? "Delay recorded." : "Delay recorded (internal).");
}

export async function resolveDelay(form: FormData) {
  await requireStaff();
  const db = await createClient();
  const orderId = str(form, "order_id");
  const { data: ev } = await db.from("order_delay_events").update({ resolved_at: new Date().toISOString() }).eq("id", str(form, "id")).select("milestone_code").single();
  if (ev?.milestone_code) {
    const { count } = await db.from("order_delay_events").select("id", { count: "exact", head: true }).eq("order_id", orderId).eq("milestone_code", ev.milestone_code).is("resolved_at", null);
    if (!count) await db.from("order_fulfilment_milestones").update({ is_delayed: false }).eq("order_id", orderId).eq("code", ev.milestone_code);
  }
  revalidatePath(`/admin/orders/${orderId}`);
}

/** Run the estimator against the order's items and record the result as an estimate (never a promise). */
export async function runOrderEstimate(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const db = await createClient();
  const { data: o } = await db.from("orders").select("recipient_count, delivery_location, dispatch_city, requested_by, order_items(product_id, qty)").eq("id", orderId).single();
  if (!o) back(orderId, "Order not found.", true);
  const boxes = Math.max(1, o!.recipient_count ?? 1);
  const items = ((o!.order_items ?? []) as { product_id: string | null; qty: number }[])
    .filter((i) => i.product_id)
    .map((i) => ({ productId: i.product_id!, qtyPerBox: Math.max(1, Math.ceil(Number(i.qty) / boxes)) }));
  const result = await checkFeasibility({ items, boxes, destinations: parseLocation(o!.delivery_location), dispatchCity: o!.dispatch_city, requiredBy: o!.requested_by });
  await db.from("delivery_commitments").insert({
    order_id: orderId, status: "estimate", estimated_date: result.latestDelivery ?? result.earliestDelivery, estimate_breakdown: result, created_by: user.id,
  });
  back(orderId, result.status === "estimable" ? `Estimate recorded: ${formatDate(result.earliestDelivery)} – ${formatDate(result.latestDelivery)}.` : `Could not estimate: ${[...result.missing, ...result.blockers].join("; ")}`, result.status !== "estimable");
}

const CHECKS = ["stock_confirmed", "vendor_confirmed", "personalisation_capacity", "packaging_capacity", "courier_confirmed"] as const;

/**
 * Commit a delivery date to the customer. A commitment is only marked
 * "guaranteed" when every feasibility check is confirmed and a staff
 * member explicitly accepts it; the database enforces the same rule.
 */
export async function commitDelivery(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const date = str(form, "committed_date");
  if (!date) back(orderId, "Choose the committed date.", true);
  const checks = Object.fromEntries(CHECKS.map((c) => [c, form.has(c)]));
  const guarantee = form.has("guarantee");
  if (guarantee && !CHECKS.every((c) => checks[c])) back(orderId, "A guaranteed date needs every feasibility check confirmed.", true);
  if (guarantee && !form.has("accept_guarantee")) back(orderId, "Tick the acceptance box to guarantee this date.", true);
  const db = await createClient();
  const { data: prev } = await db.from("delivery_commitments").select("id, estimate_breakdown, estimated_date").eq("order_id", orderId).order("created_at", { ascending: false });
  const latestEstimate = prev?.find((p) => p.estimate_breakdown);
  await db.from("delivery_commitments").update({ status: "superseded" }).eq("order_id", orderId).eq("status", "committed");
  const message = str(form, "customer_message") || `Your delivery date is confirmed for ${formatDate(date)}${guarantee ? " (guaranteed)" : ""}.`;
  const { error } = await db.from("delivery_commitments").insert({
    order_id: orderId, status: "committed", committed_date: date, estimated_date: latestEstimate?.estimated_date ?? null,
    estimate_breakdown: latestEstimate?.estimate_breakdown ?? null, feasibility_checks: checks, is_guaranteed: guarantee,
    accepted_by: guarantee ? user.id : null, accepted_at: guarantee ? new Date().toISOString() : null,
    revision_reason: str(form, "revision_reason") || null, customer_message: message, created_by: user.id,
  });
  if (error) back(orderId, error.message, true);
  if (form.has("notify")) await notifyOrderCustomers(orderId, "Delivery date confirmed", message, user.id);
  back(orderId, "Delivery date committed.");
}

export async function closeCommitment(form: FormData) {
  await requireStaff();
  const outcome = str(form, "outcome");
  if (!["met", "missed"].includes(outcome)) return;
  const db = await createClient();
  await db.from("delivery_commitments").update({ status: outcome }).eq("id", str(form, "id"));
  revalidatePath(`/admin/orders/${str(form, "order_id")}`);
}

export async function saveShipment(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const id = str(form, "id");
  const tracking = str(form, "tracking_url");
  if (tracking && !/^https?:\/\//i.test(tracking)) back(orderId, "Tracking link must start with http:// or https://", true);
  const db = await createClient();
  let pod: string | undefined;
  try {
    const files = form.getAll("pod").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length) pod = (await uploadOrderFiles(orderId, "proof-of-delivery", files.slice(0, 1)))[0]?.path;
  } catch (e) {
    back(orderId, (e as Error).message, true);
  }
  const status = str(form, "status") || "pending";
  const row = {
    order_id: orderId, destination_label: str(form, "destination_label") || null, shipment_ref: str(form, "shipment_ref") || null,
    courier: str(form, "courier") || null, tracking_url: tracking || null, parcel_count: Number(str(form, "parcel_count")) || null,
    dispatch_date: str(form, "dispatch_date") || null, expected_delivery_date: str(form, "expected_delivery_date") || null,
    actual_delivery_date: str(form, "actual_delivery_date") || null, status, ...(pod ? { proof_of_delivery_path: pod } : {}),
  };
  const { data: prev } = id ? await db.from("shipments").select("status").eq("id", id).single() : { data: null };
  const { data: saved, error } = id
    ? await db.from("shipments").update(row).eq("id", id).select("id").single()
    : await db.from("shipments").insert(row).select("id").single();
  if (error || !saved) back(orderId, error?.message ?? "Could not save shipment.", true);
  if (prev?.status !== status) {
    await db.from("shipment_updates").insert({ shipment_id: saved!.id, status, location: str(form, "location") || null, note: str(form, "note") || null });
    if (form.has("notify") && ["dispatched", "out_for_delivery", "delivered"].includes(status)) {
      const label = row.destination_label ? ` (${row.destination_label})` : "";
      await notifyOrderCustomers(orderId, `Shipment ${status.replace(/_/g, " ")}`, `Your shipment${label} is ${status.replace(/_/g, " ")}.${row.courier ? ` Courier: ${row.courier}.` : ""}${row.shipment_ref ? ` Reference: ${row.shipment_ref}.` : ""}${tracking ? ` Track: ${tracking}` : ""}`, user.id);
    }
  }
  back(orderId, "Shipment saved.");
}

export async function addShipmentUpdate(form: FormData) {
  await requireStaff();
  const orderId = str(form, "order_id");
  const db = await createClient();
  const status = str(form, "status");
  if (!status) return;
  await db.from("shipment_updates").insert({ shipment_id: str(form, "shipment_id"), status, location: str(form, "location") || null, note: str(form, "note") || null });
  revalidatePath(`/admin/orders/${orderId}`);
}

/** Post a progress update; customer-visible updates can carry evidence photos. */
export async function postOrderUpdate(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const title = str(form, "title");
  if (!title) back(orderId, "Give the update a title.", true);
  let media: { path: string; kind: string; caption?: string }[] = [];
  try {
    const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 12);
    media = (await uploadOrderFiles(orderId, "updates", files)).map((m) => ({ path: m.path, kind: m.kind, caption: str(form, "caption") || undefined }));
  } catch (e) {
    back(orderId, (e as Error).message, true);
  }
  const visibility = str(form, "visibility") === "internal" ? "internal" : "customer";
  const db = await createClient();
  const { error } = await db.from("order_updates").insert({
    order_id: orderId, milestone_code: str(form, "milestone_code") || null, title: title.slice(0, 200), body: str(form, "body").slice(0, 5000) || null, visibility, media, author: user.id,
  });
  if (error) back(orderId, error.message, true);
  if (visibility === "customer" && form.has("notify")) await notifyOrderCustomers(orderId, title, str(form, "body") || "There is a new update on your order.", user.id);
  back(orderId, "Update posted.");
}

export async function uploadOrderDocument(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const kind = str(form, "kind");
  try {
    const files = form.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) back(orderId, "Choose a file.", true);
    const [up] = await uploadOrderFiles(orderId, "documents", files.slice(0, 1));
    const db = await createClient();
    const { error } = await db.from("order_documents").insert({
      order_id: orderId, kind, title: str(form, "title") || up.name, storage_path: up.path, visible_to_customer: form.has("visible_to_customer"), uploaded_by: user.id,
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
    back(orderId, (e as Error).message, true);
  }
  back(orderId, "Document uploaded.");
}

export async function recordQualityCheck(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  let photos: string[] = [];
  try {
    photos = (await uploadOrderFiles(orderId, "qc", form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 8))).map((p) => p.path);
  } catch (e) {
    back(orderId, (e as Error).message, true);
  }
  const db = await createClient();
  const { error } = await db.from("quality_checks").insert({
    order_id: orderId, vendor_id: str(form, "vendor_id") || null, product_id: str(form, "product_id") || null,
    stage: str(form, "stage"), result: str(form, "result"), sample_size: Number(str(form, "sample_size")) || null,
    defects_found: Number(str(form, "defects_found")) || 0, notes: str(form, "notes") || null, photo_paths: photos, checked_by: user.id,
  });
  if (error) back(orderId, error.message, true);
  back(orderId, "Quality check recorded.");
}

export async function logCommunication(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id") || null;
  const vendorId = str(form, "vendor_id") || null;
  const channel = str(form, "channel");
  if (!["email", "whatsapp", "phone", "portal", "meeting", "other"].includes(channel)) return;
  const db = await createClient();
  await db.from("communications_log").insert({
    order_id: orderId, vendor_id: vendorId, channel, direction: str(form, "direction") === "inbound" ? "inbound" : "outbound",
    recipient: str(form, "recipient") || null, subject: str(form, "subject") || null, body: str(form, "body").slice(0, 5000) || null, status: "logged", created_by: user.id,
  });
  revalidatePath(orderId ? `/admin/orders/${orderId}` : `/admin/vendors/${vendorId}`);
}
