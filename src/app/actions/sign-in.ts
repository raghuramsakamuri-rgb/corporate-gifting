"use server";
import { createServiceClient } from "@/lib/supabase/server";
import { env, isEmailConfigured, isEmailTestMode, RESEND_TEST_SENDER } from "@/lib/env";
import { site } from "@/lib/site";

export type LinkResult = { ok?: boolean; message?: string; error?: string; fallback?: boolean };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * Email a sign-in link from our own sender, with the time in the subject so
 * every email is its own conversation (Supabase's emails all share one subject,
 * so Gmail stacks them and shows an old, expired link first).
 *
 * Returns { fallback: true } when we can't send it ourselves; the browser then
 * asks Supabase to send its standard email instead. Until a sending domain is
 * verified, Resend only delivers to the account owner, so this covers team
 * accounts only; with a domain it covers everyone with an account.
 */
export async function sendSignInLink(rawEmail: string, rawNext: string): Promise<LinkResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL.test(email)) return { error: "Please enter a valid email address." };
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/account";
  if (!env.resendKey) return { fallback: true };

  const db = createServiceClient();
  if (!isEmailConfigured()) {
    if (!isEmailTestMode()) return { fallback: true };
    const { data: team } = await db.from("profiles").select("id").ilike("email", email).in("role", ["staff", "admin"]).limit(1);
    if (!team?.length) return { fallback: true };
  }

  // At most one link a minute and eight an hour for one address.
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { data: recent } = await db.from("sign_in_link_log").select("sent_at").eq("email", email).gte("sent_at", hourAgo).order("sent_at", { ascending: false });
  if (recent?.length && Date.now() - new Date(recent[0].sent_at).getTime() < 60_000) {
    return { error: "We've just sent you a link. Please wait a minute before asking for another." };
  }
  if ((recent?.length ?? 0) >= 8) return { error: "Too many sign-in links were requested. Please try again in an hour, or sign in with your password." };

  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
  const hash = data?.properties?.hashed_token;
  if (error || !hash) return { fallback: true }; // e.g. no account yet: Supabase's email creates one

  const link = `${env.siteUrl}/auth/confirm?token_hash=${encodeURIComponent(hash)}&type=magiclink&next=${encodeURIComponent(next)}`;
  const when = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true }).format(new Date());
  const subject = `Your ${site.brand} sign-in link · ${when}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;color:#12262a">
<h2 style="color:#0a5c69;margin:0 0 12px">Sign in to ${esc(site.brand)}</h2>
<p>Click the button to sign in. This link works once and expires in 1 hour. Asking for a new link cancels this one.</p>
<p style="margin:24px 0"><a href="${esc(link)}" style="background:#0a5c69;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;display:inline-block">Sign in</a></p>
<p style="font-size:12px;color:#4a5f63">Requested ${esc(when)} IST. If you didn't ask for this, you can ignore this email.</p></div>`;
  const text = `Sign in to ${site.brand}:\n${link}\n\nThis link works once and expires in 1 hour. Requested ${when} IST.`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.notifyFrom || `${site.brand} <${RESEND_TEST_SENDER}>`,
      to: [email],
      subject,
      html,
      text,
      // A unique id stops mail apps from threading these emails together.
      headers: { "X-Entity-Ref-ID": crypto.randomUUID() },
    }),
  });
  if (!res.ok) {
    console.error("[sign-in] email provider error", res.status);
    return { fallback: true };
  }
  await db.from("sign_in_link_log").insert({ email });
  return { ok: true, message: `We've emailed you a sign-in link (subject ends “${when}”). It works once, for 1 hour.` };
}
