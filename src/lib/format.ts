const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

export const formatINR = (v: number | string | null | undefined, exact = false) =>
  v === null || v === undefined || v === "" ? "Price on request" : (exact ? inrPaise : inr).format(Number(v));

export const formatDate = (v: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  v ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...opts }).format(new Date(v)) : "—";

export const formatDateTime = (v: string | null | undefined) =>
  formatDate(v, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

const ACRONYMS = /\b(gst|pan|msme|qc|ai|sku|moq|upi|inr)\b/gi;
export const humanise = (s: string | null | undefined) =>
  (s ?? "").replace(/[_-]+/g, " ").replace(ACRONYMS, (m) => m.toUpperCase()).replace(/^\w/, (c) => c.toUpperCase());

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);
