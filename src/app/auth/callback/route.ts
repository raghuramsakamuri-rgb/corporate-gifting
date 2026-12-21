import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/account";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/account";
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
    // Most often: the link was opened in a different browser from the one that asked for it.
    console.error("[auth/callback] exchangeCodeForSession failed:", error.code ?? error.name, error.message);
    return NextResponse.redirect(new URL("/login?error=other_browser", url.origin));
  }
  const reason = url.searchParams.get("error_code") === "otp_expired" ? "expired" : "invalid";
  return NextResponse.redirect(new URL(`/login?error=${reason}`, url.origin));
}
