"use client";
import { SentNotice } from "./sent-notice";

export function Field({ label, name, type = "text", required, error, hint, note = "optional", full, children, ...rest }: {
  label: string; name: string; type?: string; required?: boolean; error?: string; hint?: string; note?: string; full?: boolean; children?: React.ReactNode;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name" | "type">) {
  const id = `f-${name}`;
  return (
    <div className={`field${full ? " field--full" : ""}${error ? " has-error" : ""}`}>
      <label htmlFor={id}>{label} {required ? <span className="req">*</span> : <span className="opt">({note})</span>}</label>
      {children ?? (type === "textarea"
        ? <textarea id={id} name={name} required={required} defaultValue={rest.defaultValue as string} placeholder={rest.placeholder} maxLength={rest.maxLength} />
        : <input id={id} name={name} type={type} required={required} aria-invalid={!!error} {...rest} />)}
      {hint && <small>{hint}</small>}
      {error && <span className="field__error">{error}</span>}
    </div>
  );
}

export function FormStatus({ state }: { state: { ok?: boolean; ref?: string; error?: string } }) {
  if (state.ok)
    return (
      <SentNotice>
        Thank you — your enquiry has been received{state.ref ? <> (reference <strong>{state.ref}</strong>)</> : null}. Our team will be in touch shortly.
      </SentNotice>
    );
  if (state.error) return <div className="notice notice--error" role="alert">{state.error}</div>;
  return null;
}
