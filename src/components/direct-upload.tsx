"use client";
import { useEffect, useId, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

export type UploadedFile = { path: string; name: string; type: string; size: number };

const MB = 1024 * 1024;

/**
 * Uploads files from the browser straight to Supabase Storage (so large
 * photos never pass through the app server, which has a small request
 * limit on most hosts) and puts the stored paths in a hidden field named
 * `name` as JSON. The form cannot be submitted while uploads are running.
 * Storage policies decide who may write; the bucket enforces size and type.
 */
export function DirectUpload({ bucket, folder, name, label, accept, multiple = false, maxFiles = 1, maxMB = 10, required = false }: {
  bucket: "order-files" | "vendor-files" | "catalogue";
  folder: string;
  name: string;
  label: string;
  accept: string;
  multiple?: boolean;
  maxFiles?: number;
  maxMB?: number;
  required?: boolean;
}) {
  const id = useId();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const guard = useRef<HTMLInputElement>(null);

  // Clear the list once the form is submitted (the page re-renders in place).
  useEffect(() => {
    const form = guard.current?.form;
    if (!form) return;
    const clear = () => setTimeout(() => setFiles([]), 0);
    form.addEventListener("submit", clear);
    return () => form.removeEventListener("submit", clear);
  }, []);

  useEffect(() => {
    guard.current?.setCustomValidity(busy ? "Please wait for the upload to finish." : required && !files.length ? "Please add a file." : "");
  }, [busy, files.length, required]);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    setError(null);
    if (!picked.length) return;
    const room = maxFiles - files.length;
    if (picked.length > room) { setError(`You can add up to ${maxFiles} file${maxFiles === 1 ? "" : "s"}.`); return; }
    const tooBig = picked.find((f) => f.size > maxMB * MB);
    if (tooBig) { setError(`${tooBig.name} is larger than ${maxMB} MB.`); return; }

    const supabase = createClient();
    setBusy((n) => n + picked.length);
    for (const file of picked) {
      const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-80);
      const path = `${folder}/${crypto.randomUUID()}-${safe}`;
      const { error: upErr } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) setError(`${file.name}: ${upErr.message}`);
      else setFiles((prev) => [...prev, { path, name: file.name, type: file.type, size: file.size }]);
      setBusy((n) => n - 1);
    }
  }

  async function remove(path: string) {
    setFiles((prev) => prev.filter((f) => f.path !== path));
    await createClient().storage.from(bucket).remove([path]);
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {files.length < maxFiles && <input id={id} type="file" accept={accept} multiple={multiple} onChange={onChange} disabled={busy > 0} />}
      <input type="hidden" name={name} value={JSON.stringify(files)} />
      <input ref={guard} tabIndex={-1} aria-hidden="true" className="visually-hidden" value={busy ? "" : "ok"} onChange={() => {}} required />
      {busy > 0 && <span className="hint" role="status">Uploading {busy} file{busy === 1 ? "" : "s"}…</span>}
      {files.length > 0 && (
        <ul className="hint" style={{ margin: 0, paddingLeft: "1rem" }}>
          {files.map((f) => <li key={f.path}>{f.name} <button type="button" className="link-btn tiny" onClick={() => remove(f.path)}>remove</button></li>)}
        </ul>
      )}
      {error && <span className="hint" style={{ color: "var(--danger)" }} role="alert">{error}</span>}
    </div>
  );
}
