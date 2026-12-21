import "server-only";

export type StoredFile = { path: string; name: string; type: string; kind: "image" | "document" };

const IMAGE = ["image/jpeg", "image/png", "image/webp", "image/heic"];
const DOCS = ["application/pdf"];

/**
 * Read files uploaded directly to storage by <DirectUpload>. Only paths in
 * the expected folder (e.g. "<order_id>/updates") with an allowed type are
 * accepted, so a crafted form can't attach someone else's files.
 */
export function readStoredFiles(form: FormData, field: string, folder: string, opts: { images?: boolean; documents?: boolean; max?: number } = {}): StoredFile[] {
  const allowed = [...(opts.images !== false ? IMAGE : []), ...(opts.documents ? DOCS : [])];
  let raw: unknown;
  try { raw = JSON.parse(String(form.get(field) ?? "[]")); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  const prefix = `${folder.replace(/\/+$/, "")}/`;
  return raw
    .filter((f): f is { path: string; name: string; type: string } =>
      typeof f?.path === "string" && typeof f?.name === "string" && typeof f?.type === "string")
    .filter((f) => f.path.startsWith(prefix) && !f.path.includes("..") && /^[a-z0-9./-]+$/i.test(f.path) && allowed.includes(f.type))
    .slice(0, opts.max ?? 12)
    .map((f) => ({ path: f.path, name: f.name.slice(0, 200), type: f.type, kind: f.type.startsWith("image/") ? "image" : "document" }));
}
