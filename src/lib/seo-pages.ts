/**
 * Landing pages for the searches buyers actually type ("Diwali corporate gifts
 * Bengaluru"). Served at /gifts/[slug]. Only facts already true of the business
 * go here: based in Bengaluru, delivering across India, the personalisation and
 * packaging options in the catalogue, quality checks, and the replacement promise.
 */
import type { Faq } from "./faqs";

export interface SeoPage {
  slug: string;
  /** <title>, under ~60 characters with the brand appended. */
  title: string;
  /** Meta description, under ~160 characters. */
  description: string;
  eyebrow: string;
  h1: string;
  intro: string[];
  why: { title: string; text: string }[];
  ideas: string[];
  productSlugs: string[];
  /** Pre-selects the occasion on the enquiry form; must be one of OCCASIONS. */
  enquiryOccasion?: string;
  faqs: Faq[];
  related: string[];
}

const shared = {
  personalise: {
    title: "Personalised for your brand",
    text: "Company logo, brand colours, printed sleeves, custom stickers, engraving or embroidery, plus a greeting card or story card in every box.",
  },
  quality: {
    title: "Checked twice before it ships",
    text: "Every item is checked when it reaches us and again before packing, so what your recipients open matches what you approved.",
  },
  bulk: {
    title: "Ten boxes or several hundred",
    text: "We handle large corporate orders, including single orders of more than 100 boxes, with the same care on every box.",
  },
  delivery: {
    title: "One office or every home",
    text: "Deliver in bulk to your Bengaluru office, or upload a recipient list and we ship to each person across India, with tracking in your account.",
  },
};

const faq = {
  minimum: { q: "Is there a minimum order?", a: "Most of our gifts have no fixed minimum. Where a handmade or custom piece has one, it is shown on the product page and in your quotation." },
  price: { q: "How much do corporate gift hampers cost?", a: "Every order is quoted individually based on quantity, contents, packaging and branding. Share your budget per gift and we design within it." },
  multi: { q: "Can you deliver to employees in different cities?", a: "Yes. Upload your recipient list as a spreadsheet and we personalise and ship each box to its recipient anywhere in India, with tracking for every parcel." },
  damage: { q: "What if something arrives damaged?", a: "Tell us within 48 hours of delivery with a photo of the item and packaging, and we arrange a replacement or a fair resolution." },
};

export const seoPages: SeoPage[] = [
  {
    slug: "diwali-corporate-gifts-bengaluru",
    title: "Diwali Corporate Gifts in Bengaluru",
    description: "Diwali gift hampers for employees and clients, curated in Bengaluru and delivered across India. Personalised with your logo. Ask for a quote.",
    eyebrow: "Diwali gifting · Bengaluru",
    h1: "Diwali corporate gifts, curated in Bengaluru",
    intro: [
      "Diwali is the biggest gifting moment of the year for Indian companies, and the one where a generic box is most easily forgotten. We design Diwali hampers around your people and your budget: diyas and décor, premium dry fruits, mithai and gourmet treats, each with a card that tells the story behind what's inside.",
      "We're based in Bengaluru and deliver across India, to your office in bulk or to every employee's home. Diwali is our busiest season too, so the earlier you share your brief, the more choice you have.",
    ],
    why: [shared.personalise, shared.bulk, shared.delivery, shared.quality],
    ideas: ["Diya and décor boxes", "Premium dry fruit hampers", "Mithai and gourmet treat boxes", "Festive packaging with your branding", "A greeting from your leadership in every box"],
    productSlugs: ["festive-diwali", "festival-of-lights", "royal-dry-fruit", "mithai-treats"],
    enquiryOccasion: "Diwali",
    faqs: [
      { q: "When should we order Diwali gifts?", a: "Ideally six to eight weeks before Diwali, and earlier for large or personalised orders. That leaves time to approve samples, print branding and deliver before the festive rush." },
      faq.price,
      faq.multi,
      faq.minimum,
    ],
    related: ["corporate-gifts-bengaluru", "corporate-dry-fruit-hampers", "employee-gifts-bengaluru"],
  },
  {
    slug: "corporate-gifts-bengaluru",
    title: "Corporate Gifting Company in Bengaluru",
    description: "Corporate gifts for employees, clients and events from a Bengaluru gifting company. Curated hampers, branding and delivery across India.",
    eyebrow: "Corporate gifting · Bengaluru",
    h1: "A corporate gifting company in Bengaluru",
    intro: [
      "ARV Gifting & Co designs corporate gifts that people keep and remember: curated hampers, artisan-made pieces from across India, and boxes built around your brand. We work with HR, admin and leadership teams on employee gifting, client appreciation, events and festive campaigns.",
      "Tell us the occasion, the number of gifts and your budget per gift. We come back with options, a clear quotation and a realistic delivery plan, then handle sourcing, quality checks, personalisation, packing and dispatch.",
    ],
    why: [shared.personalise, shared.quality, shared.bulk, shared.delivery],
    ideas: ["Employee welcome and appreciation boxes", "Client thank-you hampers", "Festive gifting for Diwali, Sankranti and year-end", "Conference and event kits", "Fully bespoke hampers around a theme"],
    productSlugs: ["signature-corporate", "employee-appreciation", "personalised-brand-box", "bespoke-hamper"],
    enquiryOccasion: "Corporate events",
    faqs: [
      { q: "What kinds of corporate gifts do you offer?", a: "Curated hampers, gourmet and dry fruit boxes, home and décor gifts, artisan-made pieces and fully bespoke boxes. You can browse the catalogue, build your own box online, or send us a brief." },
      faq.minimum,
      faq.price,
      faq.damage,
    ],
    related: ["diwali-corporate-gifts-bengaluru", "employee-gifts-bengaluru", "client-gifts-bengaluru"],
  },
  {
    slug: "employee-gifts-bengaluru",
    title: "Employee Gifts & Welcome Kits in Bengaluru",
    description: "Employee appreciation gifts and new-joiner welcome kits, branded and shipped to every employee's home across India. Bengaluru-based.",
    eyebrow: "Employee gifting",
    h1: "Employee gifts and welcome kits",
    intro: [
      "The right gift tells a new joiner they chose well, and tells a long-serving team member they're noticed. We put together welcome kits, work-anniversary gifts and appreciation boxes that feel personal, even at scale.",
      "Add each employee's name or a personal message, use your brand colours and logo, and ship to one office or to every home. Upload a spreadsheet of recipients and we take it from there.",
    ],
    why: [
      { title: "Personal at scale", text: "Recipient names, initials and per-person messages, printed or engraved, from a simple spreadsheet upload." },
      shared.personalise,
      shared.delivery,
      shared.quality,
    ],
    ideas: ["New-joiner welcome kits", "Work-anniversary gifts", "Team celebration and milestone boxes", "Festive gifts for every employee", "Leadership and long-service gifts"],
    productSlugs: ["employee-appreciation", "personalised-brand-box", "classic-nut-medley", "signature-corporate"],
    enquiryOccasion: "Employee onboarding",
    faqs: [
      { q: "Can each box carry the employee's name?", a: "Yes. Upload your recipient list as a spreadsheet and each box can carry a name, initials or a personal message." },
      faq.multi,
      { q: "How is recipient data handled?", a: "Recipient lists are used only to personalise and deliver your order, and are deleted automatically after the retention period described in our privacy policy." },
      faq.minimum,
    ],
    related: ["corporate-gifts-bengaluru", "diwali-corporate-gifts-bengaluru", "client-gifts-bengaluru"],
  },
  {
    slug: "client-gifts-bengaluru",
    title: "Client Appreciation Gifts | Bengaluru",
    description: "Premium client gifts and thank-you hampers with your branding, curated in Bengaluru and delivered to clients across India.",
    eyebrow: "Client gifting",
    h1: "Client appreciation gifts that get remembered",
    intro: [
      "A client gift is a quiet piece of marketing: it should feel generous, reflect your brand and arrive exactly when it should. We design premium hampers and artisan-made gifts for client thank-yous, deal closures, partner programmes and festive greetings.",
      "Every box can carry your logo and a personal note from the account owner, and we deliver directly to each client's office or home.",
    ],
    why: [
      { title: "Premium, not promotional", text: "Curated hampers and crafted pieces chosen for their story, so the gift feels like thanks rather than merchandise." },
      shared.personalise,
      shared.delivery,
      shared.quality,
    ],
    ideas: ["Year-end client thank-you hampers", "Deal-closure and partnership gifts", "Leadership-to-leadership gifts", "Festive greetings for key accounts"],
    productSlugs: ["signature-corporate", "royal-dry-fruit", "bespoke-hamper", "personalised-brand-box"],
    enquiryOccasion: "Client appreciation",
    faqs: [
      { q: "Can you send gifts directly to each client?", a: "Yes. Share the client list and we ship each gift to its recipient, with a personal note and tracking for every parcel." },
      faq.price,
      faq.damage,
    ],
    related: ["corporate-gifts-bengaluru", "corporate-dry-fruit-hampers", "diwali-corporate-gifts-bengaluru"],
  },
  {
    slug: "sankranti-corporate-gifts",
    title: "Sankranti & Pongal Corporate Gifts",
    description: "Makar Sankranti and Pongal gifts for employees and clients: til-gud, sweets and dry fruit hampers with festive packaging. Delivered across India.",
    eyebrow: "Sankranti & Pongal",
    h1: "Sankranti and Pongal corporate gifts",
    intro: [
      "The harvest festival is a warm way to start the year with your team and clients, especially across South India. Til-gud, chikki and traditional sweets, dry fruits and festive packaging make a gift that feels seasonal and personal.",
      "We're based in Bengaluru and deliver across India. Sankranti comes quickly after the new year, so it's worth confirming your order a few weeks ahead.",
    ],
    why: [shared.personalise, shared.delivery, shared.quality, shared.bulk],
    ideas: ["Til-gud, chikki and sweets boxes", "Dry fruit hampers", "Festive packaging with a harvest theme", "A new-year note from your leadership"],
    productSlugs: ["mithai-treats", "royal-dry-fruit", "classic-nut-medley"],
    enquiryOccasion: "Festive gifting",
    faqs: [
      { q: "When should we order Sankranti gifts?", a: "About three weeks before Sankranti for most orders, and earlier for large or personalised ones." },
      faq.multi,
      faq.minimum,
    ],
    related: ["diwali-corporate-gifts-bengaluru", "corporate-dry-fruit-hampers", "employee-gifts-bengaluru"],
  },
  {
    slug: "corporate-dry-fruit-hampers",
    title: "Corporate Dry Fruit Hampers & Gift Boxes",
    description: "Premium dry fruit gift boxes for corporate gifting: quality-checked nuts in branded packaging, from compact boxes to luxury hampers. Pan-India delivery.",
    eyebrow: "Dry fruit hampers",
    h1: "Corporate dry fruit hampers",
    intro: [
      "Dry fruits are one of the most popular corporate gifts in India: welcome in every home, suitable for every festival, and easy to scale from ten boxes to hundreds. We source quality-checked dry fruits and pack them in elegant, branded packaging.",
      "Choose a compact nut medley for large teams, a premium box for clients and leadership, or pair dry fruits with sweets and treats in a mixed hamper.",
    ],
    why: [shared.quality, shared.personalise, shared.bulk, shared.delivery],
    ideas: ["Compact nut medleys for large teams", "Premium dry fruit boxes for clients", "Dry fruits with mithai and gourmet treats", "Branded tins and pouches"],
    productSlugs: ["royal-dry-fruit", "classic-nut-medley", "mithai-treats", "festive-diwali"],
    enquiryOccasion: "Festive gifting",
    faqs: [
      { q: "Can the box carry our logo?", a: "Yes. Choose a branded gift box, branded pouch or tin, printed sleeve or custom stickers, with your brand colours." },
      faq.price,
      faq.damage,
    ],
    related: ["diwali-corporate-gifts-bengaluru", "client-gifts-bengaluru", "sankranti-corporate-gifts"],
  },
  {
    slug: "wedding-return-gifts-bengaluru",
    title: "Wedding Return Gifts & Guest Hampers | Bengaluru",
    description: "Wedding return gifts and guest hampers, personalised with names and messages, curated in Bengaluru and delivered across India.",
    eyebrow: "Weddings",
    h1: "Wedding return gifts and guest hampers",
    intro: [
      "A return gift is the last thing your guests take home, so it should feel like part of the celebration. We put together wedding favours and guest hampers with sweets, dry fruits, décor and artisan-made pieces, personalised with names, initials or a message from the couple.",
      "Tell us the number of guests, your budget per gift and the date, and we'll suggest options and plan delivery to the venue or to guests' homes.",
    ],
    why: [
      { title: "Personal to the couple", text: "Names, initials, a message from the families, custom box designs and cards in every hamper." },
      shared.quality,
      shared.bulk,
      { title: "Delivered to the venue or to guests", text: "Bulk delivery to your venue, or individual delivery to guests across India." },
    ],
    ideas: ["Sweets and dry fruit favours", "Décor and diya gift boxes", "Hampers for close family", "Welcome kits for outstation guests"],
    productSlugs: ["bespoke-hamper", "mithai-treats", "festival-of-lights", "royal-dry-fruit"],
    enquiryOccasion: "Weddings",
    faqs: [
      { q: "How early should we order wedding return gifts?", a: "Four to six weeks before the wedding for most orders, and earlier for large or custom-designed ones." },
      faq.minimum,
      faq.damage,
    ],
    related: ["corporate-dry-fruit-hampers", "diwali-corporate-gifts-bengaluru", "corporate-gifts-bengaluru"],
  },
];

export const getSeoPage = (slug: string) => seoPages.find((p) => p.slug === slug);
