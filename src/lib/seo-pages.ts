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
  /** Practical advice, shown after the ideas. Points without a title are plain lines. */
  sections?: { title: string; intro?: string; points: { title?: string; text: string }[] }[];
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
  minimum: { q: "Is there a minimum order?", a: "Most of our gifts have no fixed minimum. Where a custom piece has one, it is shown on the product page and in your quotation." },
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
      "ARV Gifting & Co designs corporate gifts that people keep and remember: curated hampers, dry fruit and festive gift boxes, and boxes built around your brand. We work with HR, admin and leadership teams on employee gifting, client appreciation, events and festive campaigns.",
      "Tell us the occasion, the number of gifts and your budget per gift. We come back with options, a clear quotation and a realistic delivery plan, then handle sourcing, quality checks, personalisation, packing and dispatch.",
    ],
    why: [shared.personalise, shared.quality, shared.bulk, shared.delivery],
    ideas: ["Employee welcome and appreciation boxes", "Client thank-you hampers", "Festive gifting for Diwali, Sankranti and year-end", "Conference and event kits", "Fully bespoke hampers around a theme"],
    productSlugs: ["signature-corporate", "employee-appreciation", "personalised-brand-box", "bespoke-hamper"],
    enquiryOccasion: "Corporate events",
    faqs: [
      { q: "What kinds of corporate gifts do you offer?", a: "Curated hampers, gourmet and dry fruit boxes, home and décor gifts, and fully bespoke boxes. You can browse the catalogue, build your own box online, or send us a brief." },
      faq.minimum,
      faq.price,
      faq.damage,
    ],
    related: ["diwali-corporate-gifts-bengaluru", "employee-gifts-bengaluru", "client-gifts-bengaluru", "new-joiner-welcome-kits"],
  },
  {
    slug: "employee-gifts-bengaluru",
    title: "Employee Appreciation Gifts in Bengaluru",
    description: "Employee gifts for work anniversaries, milestones and festivals, personalised with names and shipped to every home across India. Bengaluru-based.",
    eyebrow: "Employee gifting",
    h1: "Employee appreciation gifts",
    intro: [
      "A good gift tells people their work is noticed. We put together work-anniversary gifts, milestone boxes and festive gifts for whole teams that feel personal, even at scale.",
      "Add each employee's name or a personal message, use your brand colours and logo, and ship to one office or to every home. Upload a spreadsheet of recipients and we take it from there.",
    ],
    why: [
      { title: "Personal at scale", text: "Recipient names, initials and per-person messages, printed or engraved, from a simple spreadsheet upload." },
      shared.personalise,
      shared.delivery,
      shared.quality,
    ],
    ideas: ["Work-anniversary gifts", "Team celebration and milestone boxes", "Festive gifts for every employee", "Leadership and long-service gifts"],
    productSlugs: ["employee-appreciation", "tea-time-treats-box", "royal-dry-fruit", "personalised-brand-box"],
    enquiryOccasion: "Work anniversaries",
    faqs: [
      { q: "Can each box carry the employee's name?", a: "Yes. Upload your recipient list as a spreadsheet and each box can carry a name, initials or a personal message." },
      faq.multi,
      { q: "How is recipient data handled?", a: "Recipient lists are used only to personalise and deliver your order, and are deleted automatically after the retention period described in our privacy policy." },
      faq.minimum,
    ],
    related: ["new-joiner-welcome-kits", "womens-day-corporate-gifts", "corporate-gifts-bengaluru"],
  },
  {
    slug: "womens-day-corporate-gifts",
    title: "Women's Day Gifts for Employees",
    description: "Women's Day corporate gifts for your team: ideas, when to order, card messages you can copy, and boxes with each person's name. Delivered across India.",
    eyebrow: "Women's Day · 8 March",
    h1: "Women's Day corporate gifts for your team",
    intro: [
      "The Women's Day gifts people remember are the ones that feel chosen: her name on the box, a line that means something, and contents she'd have picked herself. This guide covers what to give, when to order and what to write on the card.",
      "We're based in Bengaluru and deliver across India, to one office or to each person's home. Tell us how many people you're gifting and your budget per gift, and we'll suggest options.",
    ],
    why: [
      { title: "Her name, not just your logo", text: "Upload a spreadsheet of names and each box can carry its own name or message, on the gift, its tag or the card." },
      shared.delivery,
      shared.quality,
      shared.personalise,
    ],
    ideas: ["Rose and pistachio sweets", "Tea-time treats for a slow afternoon", "Candles and décor for home", "A box with her name on it", "A handpicked hamper around a theme"],
    sections: [
      {
        title: "How to choose a gift she'll keep",
        points: [
          { title: "Pick something for her", text: "Choose a treat, or something for her home, over office merchandise. Keep the logo to the sleeve or card." },
          { title: "Give everyone the same quality", text: "If you're gifting different teams or levels, vary the message rather than the box. People compare." },
          { title: "Look past the clichés", text: "Not every gift needs to be pink. Your own brand colours, or a simple neutral box, often look better." },
          { title: "Check the food", text: "Ask about allergies before choosing nuts or sweets for the whole team. A décor-only box is an easy alternative." },
        ],
      },
      {
        title: "When to order",
        points: [
          { title: "By mid-January", text: "Settle the number of gifts, the budget per gift, and whether they go to the office or to homes." },
          { title: "By 8 February", text: "Confirm the order and send your logo. Order earlier for large quantities or a custom box design." },
          { title: "Mid-February", text: "Approve the artwork and card, and upload names, messages and addresses." },
          { title: "The Friday before", text: "If 8 March falls on a weekend or a Monday, as it does in 2027, have the gifts arrive by the Friday before." },
        ],
      },
      {
        title: "What to write on the card",
        intro: "Copy these or change them. A line about something she actually did will always beat a quote.",
        points: [
          { text: "“Thank you for the work people see, and for the work they don't. Happy Women's Day.”" },
          { text: "“This team is better because you're in it. Happy Women's Day, from all of us.”" },
          { text: "“For your ideas, your standards and your patience with the rest of us. Thank you.”" },
          { text: "“Happy Women's Day. Take the afternoon slowly. You've earned it.”" },
        ],
      },
    ],
    productSlugs: ["rose-pistachio-roll-box", "tea-time-treats-box", "employee-appreciation", "bespoke-hamper"],
    enquiryOccasion: "Team celebrations",
    faqs: [
      { q: "When should we order Women's Day gifts?", a: "About four weeks ahead, so by 8 February for most orders. Allow longer for large quantities or a custom box design. If you're later than that, ask us and we'll tell you honestly what's possible." },
      { q: "Can every gift have a different name and message?", a: "Yes. Upload your recipient list as a spreadsheet and each box can carry its own name, initials or message." },
      { q: "Do you have Women's Day gifts without food?", a: "Yes. We can put together a décor-only box with candles and a keepsake, or design a bespoke hamper with no food in it." },
      faq.multi,
      faq.price,
      faq.minimum,
    ],
    related: ["employee-gifts-bengaluru", "new-joiner-welcome-kits", "corporate-gifts-bengaluru"],
  },
  {
    slug: "new-joiner-welcome-kits",
    title: "New Joiner Welcome Kits in Bengaluru",
    description: "Employee welcome kits in your brand colours: what to include, when to order and how to reach remote joiners. Packed in Bengaluru, delivered across India.",
    eyebrow: "Employee onboarding",
    h1: "Welcome kits for new joiners",
    intro: [
      "A welcome kit is often the first thing a new colleague holds from your company. A good one is useful in the first week, enjoyable on the first day, and clearly meant for them. This guide covers what to put in it, when to order, and how to handle batches and remote joiners.",
      "We design and pack welcome kits in Bengaluru in your brand colours, and deliver across India, to your office before the joining date or straight to each person's home.",
    ],
    why: [shared.personalise, shared.delivery, shared.quality, shared.bulk],
    ideas: ["Branded notebook and pen", "Treats for the first tea break", "A welcome card with their name", "A printed first-week guide", "Ship-to-home kits for remote joiners"],
    sections: [
      {
        title: "What to put in a welcome kit",
        intro: "Three or four good pieces work better than ten small ones.",
        points: [
          { title: "Something to use", text: "A notebook and pen they'll carry into their first meetings, with your logo kept small." },
          { title: "Something to enjoy", text: "Nuts, snacks or gourmet treats to open on day one and share with the next desk." },
          { title: "Something personal", text: "A card with their name and a line from their manager. It costs the least and is remembered the longest." },
          { title: "Something to help", text: "A printed insert with who's who, what the first week looks like, and who to ask for what." },
        ],
      },
      {
        title: "One kit or several?",
        points: [
          { title: "Campus batches", text: "One consistent kit for everyone, with the name on the card. A compact box is easier to hand out in a large room." },
          { title: "Experienced hires", text: "The same box with a more personal note. Mention the team they're joining and why you're glad." },
          { title: "Remote joiners", text: "Send it to their home so it arrives before the first call. Confirm the address and phone number with the offer paperwork." },
          { title: "Senior hires", text: "Swap the everyday pieces for a premium hamper, with a handwritten note from the leadership team." },
        ],
      },
      {
        title: "How to plan it",
        points: [
          { title: "Four weeks before", text: "Confirm the contents, quantity and artwork about four weeks before the first joining date, and earlier for large batches." },
          { title: "Two weeks before", text: "Share names, addresses and joining dates. Leave names off the box itself if offers are still changing, and put them on the card." },
          { title: "Order a few extra", text: "People join unexpectedly. Keep some spare kits at your office with a blank card inside." },
          { title: "Choose food that keeps", text: "If kits will wait for later joiners, pick nuts and dry snacks. Fresh sweets are best for a fixed date." },
        ],
      },
    ],
    productSlugs: ["new-joiner-welcome-box", "personalised-brand-box", "classic-nut-medley", "employee-appreciation"],
    enquiryOccasion: "Employee onboarding",
    faqs: [
      { q: "What does a new joiner welcome box include?", a: "It can include a branded notebook, a pen, gourmet treats and a welcome card. Contents, packaging and branding are tailored to your quantity and budget." },
      { q: "Can we add a bottle, T-shirt or other merchandise?", a: "Tell us what you have in mind. We'll check whether we can source it to the right quality and include it in your quotation." },
      { q: "Can we order for several joining dates?", a: "Yes. Share the dates and numbers for each batch in your enquiry, and we'll propose a delivery plan with your quotation." },
      { q: "Can you send kits to remote employees?", a: "Yes. Upload names and addresses as a spreadsheet and we ship each kit to its recipient anywhere in India, with tracking for every parcel." },
      faq.price,
      faq.minimum,
    ],
    related: ["employee-gifts-bengaluru", "corporate-gifts-bengaluru", "womens-day-corporate-gifts"],
  },
  {
    slug: "client-gifts-bengaluru",
    title: "Client Appreciation Gifts | Bengaluru",
    description: "Premium client gifts and thank-you hampers with your branding, curated in Bengaluru and delivered to clients across India.",
    eyebrow: "Client gifting",
    h1: "Client appreciation gifts that get remembered",
    intro: [
      "A client gift is a quiet piece of marketing: it should feel generous, reflect your brand and arrive exactly when it should. We design premium hampers and personalised gift boxes for client thank-yous, deal closures, partner programmes and festive greetings.",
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
      "A return gift is the last thing your guests take home, so it should feel like part of the celebration. We put together wedding favours and guest hampers with sweets, dry fruits and décor, personalised with names, initials or a message from the couple.",
      "Tell us the number of guests, your budget per gift and the date, and we'll suggest options and plan delivery to the venue or to guests' homes.",
    ],
    why: [
      { title: "Personal to the couple", text: "Names, initials, a message from the families, custom box designs and cards in every hamper." },
      shared.quality,
      shared.bulk,
      { title: "Delivered to the venue or to guests", text: "Bulk delivery to your venue, or individual delivery to guests across India." },
    ],
    ideas: ["Sweets and dry fruit favours", "Décor and diya gift boxes", "Hampers for close family", "Welcome kits for outstation guests"],
    productSlugs: ["wedding-favour-box", "rose-pistachio-roll-box", "bespoke-hamper", "royal-dry-fruit"],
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
