"use client";
import { useActionState } from "react";
import { saveEntity } from "@/app/actions/admin-entities";
import type { EntityDef } from "@/lib/admin/entities";

export function EntityForm({ entity, def, row, refOptions, action: customAction, hidden, submitLabel = "Save" }: {
  entity: string;
  def: Pick<EntityDef, "fields">;
  row: Record<string, unknown> | null;
  refOptions: Record<string, { id: string; label: string }[]>;
  /** Optional alternative server action (defaults to the generic entity save). */
  action?: (prev: { error?: string }, form: FormData) => Promise<{ error?: string }>;
  hidden?: Record<string, string>;
  submitLabel?: string;
}) {
  const save = customAction ?? saveEntity;
  // React resets a form after its action runs. On an error, keep what was typed
  // and remount the form (new key) so the fields show it again.
  type FormState = { error?: string; values?: FormData; attempt?: number };
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev, form) => {
      const res = await save(prev, form);
      return res?.error ? { error: res.error, values: form, attempt: (prev.attempt ?? 0) + 1 } : { attempt: prev.attempt };
    },
    {},
  );
  const typed = state.error ? state.values : undefined;
  const val = (n: string, type?: string): unknown => {
    if (typed) {
      if (type === "boolean") return typed.get(n) === "on";
      const t = typed.get(n);
      if (type === "tags") return typeof t === "string" && t ? t.split(",").map((x) => x.trim()) : [];
      return typeof t === "string" ? t : undefined;
    }
    return row ? row[n] : undefined;
  };
  return (
    <form key={state.attempt ?? 0} action={action} className="card stack">
      <input type="hidden" name="__entity" value={entity} />
      <input type="hidden" name="__id" value={String(row?.id ?? "new")} />
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="form-grid">
        {def.fields.map((f) => {
          const v = val(f.name, f.type);
          const id = `e-${f.name}`;
          const common = { id, name: f.name, required: f.required };
          let input: React.ReactNode;
          switch (f.type) {
            case "textarea": input = <textarea {...common} defaultValue={(v as string) ?? ""} />; break;
            case "boolean": input = <label className="check"><input type="checkbox" name={f.name} id={id} defaultChecked={Boolean(v ?? (f.name === "is_active" || f.name === "is_published" ? row === null && f.name === "is_active" : false))} /> Yes</label>; break;
            case "number": input = <input {...common} type="number" step="any" min={f.min} max={f.max} defaultValue={v === null || v === undefined ? "" : String(v)} />; break;
            case "date": input = <input {...common} type="date" defaultValue={(v as string) ?? ""} />; break;
            case "datetime": input = <input {...common} type="datetime-local" defaultValue={v ? String(v).slice(0, 16) : ""} />; break;
            case "tags": input = <input {...common} defaultValue={Array.isArray(v) ? v.join(", ") : ""} placeholder="Comma-separated" />; break;
            case "select": input = (
              <select {...common} defaultValue={(v as string) ?? ""}>
                <option value="">—</option>
                {f.options!.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
              </select>
            ); break;
            case "ref": input = (
              <select {...common} defaultValue={(v as string) ?? ""}>
                <option value="">—</option>
                {(refOptions[f.name] ?? []).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            ); break;
            default: input = <input {...common} type={f.type === "email" ? "email" : f.type === "url" ? "url" : "text"} defaultValue={(v as string) ?? ""} />;
          }
          return (
            <div key={f.name} className={`field${f.full || f.type === "textarea" ? " field--full" : ""}`}>
              <label htmlFor={id}>{f.label}{f.required && <span className="req"> *</span>}</label>
              {input}
              {f.help && <small>{f.help}</small>}
            </div>
          );
        })}
      </div>
      <div><button className="btn btn--sm" disabled={pending}>{pending ? "Saving…" : submitLabel}</button></div>
      {state.error && <div className="notice notice--error">{state.error}</div>}
    </form>
  );
}
