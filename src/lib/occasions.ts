/** Upcoming gifting occasions, shown on /occasions and on the home page.
 *  Occasions disappear automatically once their date has passed — add next
 *  year's dates here as the calendar moves on. */
export interface Occasion {
  slug: string;
  name: string;
  /** The day itself (or the end of a gifting season), YYYY-MM-DD. */
  date: string;
  /** How the date is shown, e.g. "14–15 January 2027". */
  when: string;
  /** Days before `date` we recommend confirming an order. */
  leadDays: number;
  blurb: string;
  ideas: string[];
  /** Catalogue products that suit the occasion. */
  productSlugs: string[];
  /** Pre-selects the occasion on the enquiry form. */
  enquiryOccasion: string;
  /** Gift guide with more detail, at /gifts/[guide]. */
  guide?: string;
}

export const occasions: Occasion[] = [
  {
    slug: "sankranti-pongal",
    name: "Makar Sankranti & Pongal",
    date: "2027-01-14",
    when: "14–15 January 2027",
    leadDays: 21,
    blurb: "The harvest festival — a warm way to thank teams and clients at the start of the year, especially across South India.",
    ideas: ["Til-gud, chikki and sweets boxes", "Dry fruit hampers", "Festive packaging with a harvest theme"],
    productSlugs: ["motichoor-laddoo-box", "mithai-treats", "royal-dry-fruit"],
    enquiryOccasion: "Festive gifting",
    guide: "sankranti-corporate-gifts",
  },
  {
    slug: "republic-day",
    name: "Republic Day",
    date: "2027-01-26",
    when: "26 January 2027",
    leadDays: 21,
    blurb: "Celebrate with gifts inspired by India's regions — a natural fit for Stories from India boxes with story cards.",
    ideas: ["Region-themed boxes from Stories from India", "Sweets and dry-fruit hampers", "Tricolour packaging and inserts"],
    productSlugs: ["signature-corporate", "employee-appreciation", "personalised-brand-box"],
    enquiryOccasion: "Corporate events",
  },
  {
    slug: "womens-day",
    name: "International Women's Day",
    date: "2027-03-08",
    when: "8 March 2027",
    leadDays: 28,
    blurb: "Recognise the women on your team with thoughtful gifts that carry their name and a message that means something.",
    ideas: ["Rose and pistachio sweets", "Gift boxes personalised with her name", "Personal message cards for each recipient"],
    productSlugs: ["rose-pistachio-roll-box", "tea-time-treats-box", "employee-appreciation"],
    enquiryOccasion: "Team celebrations",
    guide: "womens-day-corporate-gifts",
  },
  {
    slug: "year-end",
    name: "Financial year-end thank-yous",
    date: "2027-03-31",
    when: "January – 31 March 2027",
    leadDays: 28,
    blurb: "Close the year by thanking the clients, partners and teams who made it — before budgets reset on 1 April.",
    ideas: ["Premium client hampers", "Leadership and partner gifts", "Team milestone boxes"],
    productSlugs: ["signature-corporate", "royal-barfi-box", "royal-dry-fruit"],
    enquiryOccasion: "Client appreciation",
    guide: "client-gifts-bengaluru",
  },
  {
    slug: "onboarding-season",
    name: "New-joiner season",
    date: "2027-07-31",
    when: "April – July 2027",
    leadDays: 30,
    blurb: "Campus hires and new teams join through spring and summer. A welcome kit in your brand colours makes day one memorable.",
    ideas: ["Welcome kits in brand colours", "Named desk accessories", "Ship-to-home kits for remote joiners"],
    productSlugs: ["new-joiner-welcome-box", "personalised-brand-box", "employee-appreciation"],
    enquiryOccasion: "Employee onboarding",
    guide: "new-joiner-welcome-kits",
  },
  {
    slug: "diwali",
    name: "Diwali",
    date: "2027-10-29",
    when: "Late October 2027",
    leadDays: 60,
    blurb: "The biggest gifting season of the year. Supplies and couriers are stretched, so the best boxes are planned from August.",
    ideas: ["Diya and décor boxes", "Dry fruit and mithai hampers", "Branded festive hampers for every employee"],
    productSlugs: ["festive-diwali", "festival-of-lights", "royal-dry-fruit"],
    enquiryOccasion: "Diwali",
    guide: "diwali-corporate-gifts-bengaluru",
  },
];

/** Occasions whose date is today or later, soonest first. */
export function upcomingOccasions(today = new Date()) {
  const todayIso = new Date(today.getTime() + 330 * 60_000).toISOString().slice(0, 10); // IST
  return occasions.filter((o) => o.date >= todayIso).sort((a, b) => a.date.localeCompare(b.date));
}

/** Recommended date to confirm an order by, or null if it has already passed. */
export function orderByDate(o: Occasion, today = new Date()) {
  const d = new Date(`${o.date}T00:00:00+05:30`);
  d.setDate(d.getDate() - o.leadDays);
  return d.getTime() > today.getTime() ? d : null;
}
