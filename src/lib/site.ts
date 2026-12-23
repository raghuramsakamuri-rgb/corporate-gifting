/** Brand and contact details. Empty values render as clearly marked
 *  placeholders — never as invented details. */
export const site = {
  brand: "ARV Gifting & Co",
  tagline: "Offer a story, not just a catalogue.",
  promise: "Your gifting, delivered when it matters.",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "",
  phone: process.env.NEXT_PUBLIC_CONTACT_PHONE ?? "",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "", // digits with country code
  city: process.env.NEXT_PUBLIC_CONTACT_CITY ?? "",
  hours: "Monday to Saturday, 10 am to 7 pm", // same as the Google Business Profile
};

/** wa.me chat link with an optional pre-filled message. */
export const whatsappLink = (message = `Hi ${site.brand}, I'd like to know more about your gifts.`) =>
  `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`;

export const OCCASIONS = [
  "Employee onboarding", "Work anniversaries", "Festive gifting", "Diwali", "Client appreciation",
  "Leadership gifting", "Conferences", "Corporate events", "Team celebrations", "Corporate retreats",
  "Product launches", "Weddings", "Celebrations",
];

export const RECIPIENT_TYPES = [
  "New employees", "All employees", "Leadership", "Clients", "Partners", "Delegates", "Speakers", "Wedding guests", "Family",
];
