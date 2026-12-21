"use client";
import { sendSignInLink } from "@/app/actions/sign-in";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"password" | "signup" | "magic">("password");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password") ?? "");
    const supabase = createClient();
    const redirect = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "password") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(next);
        router.refresh();
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirect, data: { full_name: String(f.get("full_name") ?? "") } } });
        if (error) throw error;
        setMsg({ kind: "success", text: "Check your inbox to confirm your email, then sign in." });
      } else {
        // Our own email first (unique subject, so it never hides in an old thread);
        // Supabase's standard email if we can't send it ourselves.
        const own = await sendSignInLink(email, next);
        if (own.error) throw new Error(own.error);
        if (own.ok) {
          setMsg({ kind: "success", text: own.message! });
        } else {
          const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect } });
          if (error) throw error;
          setMsg({ kind: "success", text: "We've emailed you a sign-in link. It works once, for one hour. If your inbox groups several of these emails together, use the newest one." });
        }
      }
    } catch (err) {
      const m = (err as Error).message;
      const text = /rate limit|only request this after|too many/i.test(m)
        ? "Too many sign-in emails were requested. Please wait a few minutes and try again, or sign in with your password."
        : /invalid login credentials/i.test(m)
          ? "That email and password don’t match. If you haven’t set a password yet, use an email link, then set one under Account → Password."
          : m;
      setMsg({ kind: "error", text });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-card stack" onSubmit={onSubmit}>
      <div className="chips" role="tablist">
        <button type="button" className="chip" aria-pressed={mode === "password"} onClick={() => setMode("password")}>Password</button>
        <button type="button" className="chip" aria-pressed={mode === "magic"} onClick={() => setMode("magic")}>Email link</button>
        <button type="button" className="chip" aria-pressed={mode === "signup"} onClick={() => setMode("signup")}>Create account</button>
      </div>
      {mode === "signup" && (
        <div className="field"><label htmlFor="full_name">Your name</label><input id="full_name" name="full_name" required autoComplete="name" /></div>
      )}
      <div className="field"><label htmlFor="email">Work email</label><input id="email" name="email" type="email" required autoComplete="email" /></div>
      {mode !== "magic" && (
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} /></div>
      )}
      <button className="btn btn--block" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "magic" ? "Email me a link" : "Sign in"}</button>
      {msg && <div className={`notice notice--${msg.kind}`} role="status">{msg.text}</div>}
    </form>
  );
}
