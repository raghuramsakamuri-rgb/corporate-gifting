"use client";
import { useActionState } from "react";
import { joinTeam, type JoinResult } from "@/app/actions/team";

export function JoinForm({ token, email, needsPassword }: { token: string; email: string; needsPassword: boolean }) {
  const [state, action, pending] = useActionState<JoinResult, FormData>(joinTeam, {});
  return (
    <form action={action} className="form-card stack">
      <input type="hidden" name="token" value={token} />
      <div className="field"><label htmlFor="join-email">Email</label><input id="join-email" type="email" autoComplete="username" value={email} readOnly /></div>
      {needsPassword && (
        <>
          <div className="field"><label htmlFor="join-name">Your name</label><input id="join-name" name="full_name" required maxLength={120} autoComplete="name" defaultValue={state.full_name} /></div>
          <div className="field"><label htmlFor="join-pw">Choose a password</label><input id="join-pw" name="password" type="password" required minLength={8} autoComplete="new-password" /><small>At least 8 characters, with letters and numbers.</small></div>
          <div className="field"><label htmlFor="join-pw2">Repeat password</label><input id="join-pw2" name="confirm" type="password" required minLength={8} autoComplete="new-password" /></div>
        </>
      )}
      {state.error && <div className="notice notice--error" role="alert">{state.error}</div>}
      <button className="btn btn--block" disabled={pending}>{pending ? "Please wait…" : "Join the team"}</button>
    </form>
  );
}
