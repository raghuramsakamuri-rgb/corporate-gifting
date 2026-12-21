"use client";
import { useActionState } from "react";

type State = { ok?: boolean; error?: string; message?: string; errors?: { row: number; field: string; message: string }[] };

/** Small wrapper for server actions with inline status. */
export function ActionForm({ action, children, className, submit = "Save" }: {
  action: (prev: State, form: FormData) => Promise<State>;
  children: React.ReactNode;
  className?: string;
  submit?: string | null;
}) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, {});
  return (
    <form action={formAction} className={className ?? "stack"}>
      {children}
      {submit && <div><button className="btn btn--sm" disabled={pending}>{pending ? "Working…" : submit}</button></div>}
      {state.error && <div className="notice notice--error" role="alert">{state.error}</div>}
      {state.message && <div className="notice notice--success" role="status">{state.message}</div>}
      {state.errors && state.errors.length > 0 && (
        <div className="table-wrap"><table className="table"><thead><tr><th>Row</th><th>Field</th><th>Problem</th></tr></thead>
          <tbody>{state.errors.map((e, i) => <tr key={i}><td>{e.row}</td><td>{e.field}</td><td>{e.message}</td></tr>)}</tbody></table></div>
      )}
    </form>
  );
}
