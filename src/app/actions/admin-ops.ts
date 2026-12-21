"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { notifyOrderCustomers } from "@/lib/notify";
import { checkFeasibility, parseLocation } from "@/lib/fulfilment/load";
import { formatDate } from "@/lib/format";
import { readStoredFiles } from "@/lib/uploads";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const back = (orderId: string, msg?: string, isError = false): never =>
  redirect(`/admin/orders/${orderId}${msg ? `?${isError ? "error" : "ok"}=${encodeURIComponent(msg)}` : ""}`);

export async function updateOrderStatus(form: FormData) {
  await requireStaff();
  const id = str(form, "order_id");
  const status = str(form, "status");
  if (!["confirmed", "in_progress", "dispatched", "delivered", "on_hold", "cancelled"].includes(status)) back(id, "Choose a valid status.", true);
  const db = await createClient();
  const { error } = await db.from("orders").update({ status, dispatch_city: str(form, "dispatch_city") || null, delivery_location: str(form, "delivery_location") || null }).eq("id", id);
  revalidatePath(`/admin/orders/${id}`);
  back(id, error ? "Could not save the order." : "Order saved.", Boolean(error));
}

export async function updateMilestone(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const status = str(form, "status");
  if (!["pending", "in_progress", "completed", "skipped"].includes(status)) back(orderId, "Choose a valid stage status.", true);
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
  back(orderId, "Stage updated.");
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
  back(orderId, "Delay resolved.");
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
  if (!items.length) back(orderId, "Could not estimate: none of this order's lines is linked to a catalogue product. Pick products on the quotation lines so lead times and stock can be checked.", true);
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
  back(str(form, "order_id"), "Commitment closed.");
}

export async function saveShipment(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const id = str(form, "id");
  const tracking = str(form, "tracking_url");
  if (tracking && !/^https?:\/\//i.test(tracking)) back(orderId, "Tracking link must start with http:// or https://", true);
  const db = await createClient();
  const pod = readStoredFiles(form, "pod", `${orderId}/proof-of-delivery`, { documents: true, max: 1 })[0]?.path;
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
  if (!status) back(orderId, "Choose a tracking status.", true);
  const shipmentId = str(form, "shipment_id");
  await db.from("shipment_updates").insert({ shipment_id: shipmentId, status, location: str(form, "location") || null, note: str(form, "note") || null });
  // Keep the shipment's headline status in step with its latest tracking event.
  if (["dispatched", "in_transit", "out_for_delivery", "delivered", "exception", "returned"].includes(status)) {
    await db.from("shipments").update(status === "delivered" ? { status, actual_delivery_date: new Date().toISOString().slice(0, 10) } : { status }).eq("id", shipmentId);
  }
  revalidatePath(`/admin/orders/${orderId}`);
  back(orderId, "Tracking update added.");
}

/** Post a progress update; customer-visible updates can carry evidence photos. */
export async function postOrderUpdate(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const title = str(form, "title");
  if (!title) back(orderId, "Give the update a title.", true);
  const media = readStoredFiles(form, "photos", `${orderId}/updates`, { documents: true, max: 12 })
    .map((m) => ({ path: m.path, kind: m.kind, caption: str(form, "caption") || undefined }));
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
  const [up] = readStoredFiles(form, "file", `${orderId}/documents`, { documents: true, max: 1 });
  if (!up) back(orderId, "Upload a file first.", true);
  const db = await createClient();
  const { error } = await db.from("order_documents").insert({
    order_id: orderId, kind: str(form, "kind"), title: str(form, "title") || up.name, storage_path: up.path, visible_to_customer: form.has("visible_to_customer"), uploaded_by: user.id,
  });
  if (error) back(orderId, error.message, true);
  back(orderId, "Document uploaded.");
}

export async function recordQualityCheck(form: FormData) {
  const { user } = await requireStaff();
  const orderId = str(form, "order_id");
  const photos = readStoredFiles(form, "photos", `${orderId}/qc`, { max: 8 }).map((p) => p.path);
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
  const target = orderId ? `/admin/orders/${orderId}` : `/admin/vendors/${vendorId}`;
  const finish = (msg: string, isError = false): never => redirect(`${target}?${isError ? "error" : "ok"}=${encodeURIComponent(msg)}`);
  if (!["email", "whatsapp", "phone", "portal", "meeting", "other"].includes(channel)) finish("Choose a channel.", true);
  const db = await createClient();
  const { error } = await db.from("communications_log").insert({
    order_id: orderId, vendor_id: vendorId, channel, direction: str(form, "direction") === "inbound" ? "inbound" : "outbound",
    recipient: str(form, "recipient") || null, subject: str(form, "subject") || null, body: str(form, "body").slice(0, 5000) || null, status: "logged", created_by: user.id,
  });
  revalidatePath(target);
  finish(error ? "Could not log that." : "Logged.", Boolean(error));
}
