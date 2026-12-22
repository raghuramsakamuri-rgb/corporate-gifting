/** Festivals offered in the yearly gifting plan. Dates checked against published
 *  2027 calendars. For the next year, add its dates and raise PLAN_YEAR. */
export const PLAN_YEAR = 2027;

export interface Festival {
  slug: string;
  name: string;
  /** YYYY-MM-DD */
  date: string;
  /** Days before the festival we recommend confirming the order. */
  leadDays: number;
  /** The date depends on the moon being sighted. */
  approx?: boolean;
}

export const festivals: Festival[] = [
  { slug: "sankranti-pongal", name: "Makar Sankranti & Pongal", date: "2027-01-14", leadDays: 21 },
  { slug: "republic-day", name: "Republic Day", date: "2027-01-26", leadDays: 21 },
  { slug: "womens-day", name: "International Women's Day", date: "2027-03-08", leadDays: 28 },
  { slug: "eid-ul-fitr", name: "Eid ul-Fitr", date: "2027-03-10", leadDays: 28, approx: true },
  { slug: "holi", name: "Holi", date: "2027-03-22", leadDays: 28 },
  { slug: "ugadi", name: "Ugadi & Gudi Padwa", date: "2027-04-07", leadDays: 28 },
  { slug: "eid-al-adha", name: "Eid al-Adha", date: "2027-05-17", leadDays: 28, approx: true },
  { slug: "independence-day", name: "Independence Day", date: "2027-08-15", leadDays: 28 },
  { slug: "raksha-bandhan", name: "Raksha Bandhan", date: "2027-08-17", leadDays: 28 },
  { slug: "ganesh-chaturthi", name: "Ganesh Chaturthi", date: "2027-09-04", leadDays: 28 },
  { slug: "onam", name: "Onam", date: "2027-09-12", leadDays: 28 },
  { slug: "dussehra", name: "Dussehra", date: "2027-10-09", leadDays: 45 },
  { slug: "diwali", name: "Diwali", date: "2027-10-29", leadDays: 60 },
  { slug: "rajyotsava", name: "Kannada Rajyotsava", date: "2027-11-01", leadDays: 28 },
  { slug: "christmas", name: "Christmas", date: "2027-12-25", leadDays: 28 },
  { slug: "new-year", name: "New Year 2028", date: "2028-01-01", leadDays: 28 },
];

/** Today's date in India, YYYY-MM-DD. */
export const todayIST = (now = new Date()) => new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);

/** YYYY-MM-DD plus or minus whole days. */
export const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86400_000).toISOString().slice(0, 10);

/** Festivals still far enough away to plan for. */
export const openFestivals = (now = new Date()) => festivals.filter((f) => f.date >= addDays(todayIST(now), 7));

export const CUSTOM_DATES = [1, 2];
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

/** The festivals and own dates picked on the form, soonest first, or an error to show. */
export function pickedDates(get: (name: string) => string, slugs: string[], now = new Date()) {
  const rows = openFestivals(now).filter((f) => slugs.includes(f.slug)).map((f) => ({ name: f.name, festival_date: f.date, order_by: addDays(f.date, -f.leadDays) }));
  for (const n of CUSTOM_DATES) {
    const name = get(`own_name_${n}`).trim().slice(0, 120);
    const date = get(`own_date_${n}`).trim();
    if (!name && !date) continue;
    if (!name || !isDate(date)) return { rows: [], error: "Please give your own occasion both a name and a date." };
    if (date <= todayIST(now)) return { rows: [], error: "Please choose a date in the future for your own occasion." };
    if (rows.some((r) => r.name.toLowerCase() === name.toLowerCase())) return { rows: [], error: `${name} is already in your plan. Please use a different name.` };
    rows.push({ name, festival_date: date, order_by: addDays(date, -28) });
  }
  if (!rows.length) return { rows, error: "Please pick at least one festival." };
  return { rows: rows.sort((a, b) => a.festival_date.localeCompare(b.festival_date)), error: null };
}
