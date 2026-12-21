import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["email", "magiclink", "signup", "invite", "recovery", "email_change"];

/** Where to go after sign-in: a same-site path, or the `next` of our own callback URL. */
function safeNext(raw: string | null, origin: string) {
  if (!raw) return "/account";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const u = new URL(raw);
    if (u.origin !== origin) return "/account";
    const inner = u.searchParams.get("next");
    if (inner && inner.startsWith("/") && !inner.startsWith("//")) return inner;
    return u.pathname.startsWith("/auth/") ? "/account" : u.pathname;
  } catch {
    return "/account";
  }
}

/**
 * Email links (magic link, sign-up confirmation) land here with a token hash
 * that the server verifies directly, so the link works in any browser — not
 * only the one that requested it (which the PKCE ?code flow requires).
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(url.searchParams.get("next"), url.origin);
  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
    console.error("[auth/confirm] verifyOtp failed:", error.code ?? error.name, error.message);
    const reason = error.code === "otp_expired" ? "expired" : "invalid";
    return NextResponse.redirect(new URL(`/login?error=${reason}`, url.origin));
  }
  return NextResponse.redirect(new URL("/login?error=invalid", url.origin));
}
