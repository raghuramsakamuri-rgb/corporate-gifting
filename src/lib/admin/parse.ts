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

/** For inserts: leave blank fields out so the database's column defaults apply. */
export function withoutNulls(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null));
}

/** Turn a Postgres error into a sentence an admin can act on. */
export function friendlyDbError(err: { code?: string; message: string }, fields: { name: string; label: string }[] = []): string {
  const label = (col: string) => fields.find((f) => f.name === col)?.label ?? col.replace(/_/g, " ");
  const col = err.message.match(/column "([^"]+)"/)?.[1];
  const RULES: Record<string, string> = {
    makers_publish_needs_consent: "A maker can only be published once they have consented to a public profile. Tick the consent box, or leave the profile unpublished.",
    commitment_requires_date: "A committed delivery needs a date.",
    guarantee_requires_acceptance: "A guaranteed date needs every feasibility check ticked and the responsibility box accepted.",
    tracking_url_is_http: "The tracking link must start with http:// or https://.",
  };
  const rule = Object.keys(RULES).find((k) => err.message.includes(k));
  if (rule) return RULES[rule];
  switch (err.code) {
    case "23502": return `${col ? label(col) : "A required field"} is required.`;
    case "23505": return err.message.includes("slug") ? "That URL slug is already used. Choose a different one." : "A record with these details already exists.";
    case "23503": return "This record is linked to other records, so it can’t be changed or removed this way.";
    case "23514": return `One of the values isn’t allowed${col ? ` (${label(col)})` : ""}. Please check the form.`;
    case "42501": return "You don’t have permission to do that.";
    default: return err.message;
  }
}
