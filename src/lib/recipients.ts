/**
 * Recipient spreadsheet parsing & validation (pure; unit-tested).
 * Accepts CSV text or rows from an .xlsx sheet. Header names are matched
 * case-insensitively with common aliases.
 */
export interface RecipientRow {
  row_number: number;
  recipient_name: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  postcode: string;
  phone: string | null;
  personal_message: string | null;
  product_variant: string | null;
  extra: Record<string, string>;
}
export interface RowError {
  row: number;
  field: string;
  message: string;
}

const ALIASES: Record<keyof Omit<RecipientRow, "row_number" | "extra">, string[]> = {
  recipient_name: ["recipient name", "name", "full name", "recipient"],
  address_line1: ["address", "address line 1", "address1", "street"],
  address_line2: ["address line 2", "address2", "landmark"],
  city: ["city", "town"],
  state: ["state", "province"],
  postcode: ["pincode", "pin code", "postcode", "postal code", "zip"],
  phone: ["phone", "mobile", "phone number", "contact"],
  personal_message: ["message", "personal message", "personalised message", "note"],
  product_variant: ["variant", "product variant", "size", "colour", "color"],
};

export const TEMPLATE_HEADERS = ["Recipient name", "Address line 1", "Address line 2", "City", "State", "Pincode", "Phone", "Personal message", "Product variant"];
export const MAX_ROWS = 5000;
export const MAX_MESSAGE = 240;

const clean = (v: unknown) => (v === null || v === undefined ? "" : String(v).replace(/\s+/g, " ").trim());

export function validateRecipientRows(
  table: unknown[][],
  opts: { allowedVariants?: string[]; approvedExtraFields?: string[] } = {},
): { rows: RecipientRow[]; errors: RowError[]; headerErrors: string[] } {
  const headerErrors: string[] = [];
  if (!table.length) return { rows: [], errors: [], headerErrors: ["The file is empty."] };
  const header = table[0].map((h) => clean(h).toLowerCase());
  const col: Partial<Record<keyof typeof ALIASES, number>> = {};
  (Object.keys(ALIASES) as (keyof typeof ALIASES)[]).forEach((key) => {
    const idx = header.findIndex((h) => ALIASES[key].includes(h));
    if (idx >= 0) col[key] = idx;
  });
  for (const required of ["recipient_name", "address_line1", "city", "state", "postcode"] as const) {
    if (col[required] === undefined) headerErrors.push(`Missing column: ${ALIASES[required][0]}`);
  }
  const approved = (opts.approvedExtraFields ?? []).map((x) => x.toLowerCase());
  const extraCols = header.map((h, i) => ({ h, i })).filter(({ h, i }) => h && approved.includes(h) && !Object.values(col).includes(i));
  if (headerErrors.length) return { rows: [], errors: [], headerErrors };

  const body = table.slice(1).filter((r) => r.some((c) => clean(c) !== ""));
  if (body.length > MAX_ROWS) return { rows: [], errors: [], headerErrors: [`Too many rows (${body.length}). The limit is ${MAX_ROWS} per upload.`] };

  const rows: RecipientRow[] = [];
  const errors: RowError[] = [];
  const seen = new Map<string, number>();
  const variants = (opts.allowedVariants ?? []).map((v) => v.toLowerCase());

  body.forEach((r, i) => {
    const rowNumber = i + 2; // 1-based with header
    const get = (k: keyof typeof ALIASES) => (col[k] === undefined ? "" : clean(r[col[k]!]));
    const rec: RecipientRow = {
      row_number: rowNumber,
      recipient_name: get("recipient_name"),
      address_line1: get("address_line1"),
      address_line2: get("address_line2") || null,
      city: get("city"),
      state: get("state"),
      postcode: get("postcode").replace(/\s/g, ""),
      phone: get("phone") || null,
      personal_message: get("personal_message") || null,
      product_variant: get("product_variant") || null,
      extra: Object.fromEntries(extraCols.map(({ h, i: idx }) => [h, clean(r[idx])])),
    };
    const err = (field: string, message: string) => errors.push({ row: rowNumber, field, message });
    if (!rec.recipient_name) err("Recipient name", "Required");
    else if (rec.recipient_name.length > 80) err("Recipient name", "Must be 80 characters or fewer");
    if (!rec.address_line1) err("Address", "Required");
    if (!rec.city) err("City", "Required");
    if (!rec.state) err("State", "Required");
    if (!/^[1-9]\d{5}$/.test(rec.postcode)) err("Pincode", "Must be a 6-digit Indian pincode");
    if (rec.phone && !/^(\+?91[\s-]?)?[6-9]\d{9}$/.test(rec.phone.replace(/[\s-]/g, ""))) err("Phone", "Must be a valid Indian mobile number");
    if (rec.personal_message && rec.personal_message.length > MAX_MESSAGE) err("Personal message", `Must be ${MAX_MESSAGE} characters or fewer`);
    if (rec.product_variant && variants.length && !variants.includes(rec.product_variant.toLowerCase()))
      err("Product variant", `Must be one of: ${opts.allowedVariants!.join(", ")}`);
    if (/[<>]/.test(Object.values(rec).join(""))) err("Row", "Contains characters that aren't allowed (< or >)");
    const key = `${rec.recipient_name}|${rec.address_line1}|${rec.postcode}`.toLowerCase();
    if (seen.has(key)) err("Row", `Duplicate of row ${seen.get(key)}`);
    else seen.set(key, rowNumber);
    rows.push(rec);
  });
  return { rows, errors, headerErrors };
}
