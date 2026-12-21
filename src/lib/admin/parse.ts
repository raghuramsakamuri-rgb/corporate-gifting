import { slugify } from "@/lib/format";
import type { EntityDef } from "./entities";

/** Turn submitted form data into a row, using only whitelisted fields. */
export function parseEntityForm(def: Pick<EntityDef, "fields" | "slugFrom">, form: FormData): { row: Record<string, unknown>; errors: string[] } {
  const row: Record<string, unknown> = {};
  const errors: string[] = [];
  for (const f of def.fields) {
    const raw = form.get(f.name);
    const str = typeof raw === "string" ? raw.trim() : "";
    switch (f.type) {
      case "boolean":
        row[f.name] = raw === "on" || raw === "true";
        break;
      case "number":
        if (str === "") row[f.name] = null;
        else if (Number.isFinite(Number(str))) row[f.name] = Number(str);
        else errors.push(`${f.label} must be a number`);
        break;
      case "tags":
        row[f.name] = str ? str.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 50) : [];
        break;
      case "datetime":
      case "date":
        row[f.name] = str ? (f.type === "datetime" ? new Date(str).toISOString() : str) : null;
        break;
      case "url":
        if (str && !/^https?:\/\//i.test(str)) errors.push(`${f.label} must start with http(s)://`);
        row[f.name] = str || null;
        break;
      default:
        if (f.options && str && !f.options.includes(str)) errors.push(`${f.label} has an invalid value`);
        row[f.name] = str ? str.slice(0, f.type === "textarea" ? 10000 : 500) : null;
    }
    if (f.required && (row[f.name] === null || row[f.name] === "")) errors.push(`${f.label} is required`);
  }
  if (def.slugFrom && "slug" in row && !row.slug) row.slug = slugify(String(row[def.slugFrom] ?? "")) || null;
  return { row, errors };
}
