import { ActionForm } from "@/components/action-form";
import { setPassword } from "@/app/actions/account";

/** Set or change the signed-in person's password. */
export function PasswordCard({ email }: { email: string }) {
  return (
    <div className="card" id="password">
      <p className="card__title">Password</p>
      <p className="small muted">Set a password to sign in straight away, without waiting for an email link. You can still use email links any time.</p>
      <ActionForm action={setPassword} submit="Save password">
        <input type="email" name="username" autoComplete="username" defaultValue={email} hidden readOnly />
        <div className="form-grid">
          <div className="field"><label htmlFor="pw">New password</label><input id="pw" name="password" type="password" required minLength={8} autoComplete="new-password" /></div>
          <div className="field"><label htmlFor="pw2">Repeat password</label><input id="pw2" name="confirm" type="password" required minLength={8} autoComplete="new-password" /></div>
        </div>
        <p className="tiny muted mb-0">At least 8 characters, with letters and numbers. Longer is safer.</p>
      </ActionForm>
    </div>
  );
}
