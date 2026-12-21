import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { env, isEmailConfigured, isWhatsAppConfigured } from "@/lib/env";

export type Channel = "email" | "whatsapp";

/**
 * Queue a customer notification and log it. Messages are only sent when the
 * channel's integration is configured; otherwise they are recorded as
 * 'not_configured' so the team can see what would have gone out.
 */
export async function queueNotification(opts: {
  channel: Channel;
  to: string;
  template: string;
  subject: string;
  body: string;
  orderId?: string;
  createdBy?: string;
}) {
  const db = createServiceClient();
  const configured = opts.channel === "email" ? isEmailConfigured() : isWhatsAppConfigured();
  const { data: row } = await db
    .from("notification_outbox")
    .insert({
      channel: opts.channel,
      to_address: opts.to,
      template: opts.template,
      payload: { subject: opts.subject, body: opts.body },
      order_id: opts.orderId ?? null,
      status: configured ? "queued" : "not_configured",
    })
    .select("id")
    .single();

  let status: "sent" | "failed" | "not_configured" = "not_configured";
  let externalId: string | null = null;
  let error: string | null = null;
  if (configured) {
    try {
      externalId = opts.channel === "email" ? await sendEmail(opts.to, opts.subject, opts.body) : await sendWhatsApp(opts.to, opts.body);
      status = "sent";
    } catch (e) {
      status = "failed";
      error = (e as Error).message.slice(0, 500);
    }
    await db
      .from("notification_outbox")
      .update({ status, attempts: 1, last_error: error, sent_at: status === "sent" ? new Date().toISOString() : null })
      .eq("id", row?.id);
  }
  await db.from("communications_log").insert({
    order_id: opts.orderId ?? null,
    channel: opts.channel,
    direction: "outbound",
    recipient: opts.to,
    subject: opts.subject,
    body: opts.body,
    status,
    external_id: externalId,
    created_by: opts.createdBy ?? null,
  });
  return { status, error };
}

async function sendEmail(to: string, subject: string, text: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.notifyFrom, to: [to], subject, text }),
  });
  if (!res.ok) throw new Error(`Email provider error ${res.status}`);
  const json = (await res.json()) as { id?: string };
  return json.id ?? null;
}

/** WhatsApp Cloud API. Free-form text only reaches users inside the 24-hour
 *  service window; for proactive updates configure an approved template. */
async function sendWhatsApp(to: string, body: string) {
  const res = await fetch(`https://graph.facebook.com/v21.0/${env.whatsappPhoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.whatsappToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: to.replace(/\D/g, ""), type: "text", text: { body } }),
  });
  if (!res.ok) throw new Error(`WhatsApp provider error ${res.status}`);
  const json = (await res.json()) as { messages?: { id: string }[] };
  return json.messages?.[0]?.id ?? null;
}

/** Notify everyone who can see an order, respecting their preferences. */
export async function notifyOrderCustomers(orderId: string, subject: string, body: string, createdBy?: string) {
  const db = createServiceClient();
  const { data: order } = await db.from("orders").select("id, ref, org_id, customer_user_id").eq("id", orderId).single();
  if (!order) return [];
  const userIds = new Set<string>();
  if (order.customer_user_id) userIds.add(order.customer_user_id);
  if (order.org_id) {
    const { data: members } = await db.from("organisation_members").select("user_id").eq("org_id", order.org_id);
    members?.forEach((m) => userIds.add(m.user_id));
  }
  if (!userIds.size) return [];
  const ids = [...userIds];
  const [{ data: profiles }, { data: prefs }] = await Promise.all([
    db.from("profiles").select("id, email").in("id", ids),
    db.from("notification_preferences").select("*").in("user_id", ids),
  ]);
  const results = [];
  for (const p of profiles ?? []) {
    const pref = prefs?.find((x) => x.user_id === p.id);
    const fullSubject = `${subject} · ${order.ref}`;
    if (p.email && (pref?.email_updates ?? true)) {
      results.push(await queueNotification({ channel: "email", to: p.email, template: "order_update", subject: fullSubject, body, orderId, createdBy }));
    }
    if (pref?.whatsapp_updates && pref.whatsapp_number && pref.whatsapp_opt_in_at) {
      results.push(await queueNotification({ channel: "whatsapp", to: pref.whatsapp_number, template: "order_update", subject: fullSubject, body: `${fullSubject}\n\n${body}`, orderId, createdBy }));
    }
  }
  return results;
}
