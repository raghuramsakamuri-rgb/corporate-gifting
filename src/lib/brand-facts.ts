import { env } from "./env";
import { site } from "./site";

/** Plain facts about the business, worded once and reused on the home page, in
 *  the FAQ, in structured data and in /llms.txt, so Google and AI tools always
 *  read the same answer. Only add what is true today. */
export const HOME_TITLE = `${site.brand}: Corporate Gifts & Hampers in Bengaluru`;
export const HOME_DESCRIPTION =
  "Gift hampers and boxes for teams, clients, events and weddings, personalised with your logo and names. Based in Bengaluru, delivered across India. Free quotes.";

export const ABOUT_LINE =
  `${site.brand} is a corporate gifting company based in Bengaluru, India. We put together gift hampers and gift boxes for companies, events and weddings, personalise them with your logo, names and message, and deliver them across India.`;

export const brandFacts: { label: string; text: string }[] = [
  { label: "Based in", text: "Bengaluru, Karnataka. We deliver across India, to one address or to each recipient's home." },
  { label: "Made for", text: "Employee and client gifts, festivals, new joiners, conferences, and wedding return gifts." },
  { label: "Personalised with", text: "Your logo, each person's name, a message card and branded packaging." },
  { label: "Minimum order", text: "Most gifts have no fixed minimum." },
  { label: "Pricing", text: "Quoted for each order from your quantity, contents and branding. Quotes are free." },
  { label: "How to order", text: "Online, by phone or on WhatsApp. We don't have a walk-in shop, so we come to you in Bengaluru." },
  { label: "Hours", text: `${site.hours}.` },
];

/** Tells Google the site's name, icon and business details (schema.org). */
export function brandGraph() {
  const [city, region] = site.city.split(",").map((s) => s.trim());
  const org = `${env.siteUrl}/#organization`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${env.siteUrl}/#website`,
        name: site.brand,
        alternateName: ["ARV Gifting", "ARV Gifting and Co"],
        url: `${env.siteUrl}/`,
        inLanguage: "en-IN",
        publisher: { "@id": org },
      },
      {
        "@type": "Organization",
        "@id": org,
        name: site.brand,
        alternateName: ["ARV Gifting", "ARV Gifting and Co"],
        url: `${env.siteUrl}/`,
        logo: `${env.siteUrl}/icon-512.png`,
        description: ABOUT_LINE,
        slogan: site.tagline,
        ...(site.email ? { email: site.email } : {}),
        ...(site.phone
          ? {
              telephone: site.phone,
              contactPoint: {
                "@type": "ContactPoint",
                contactType: "sales",
                telephone: site.phone,
                areaServed: "IN",
                hoursAvailable: {
                  "@type": "OpeningHoursSpecification",
                  dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
                  opens: "10:00",
                  closes: "19:00",
                },
              },
            }
          : {}),
        ...(city ? { address: { "@type": "PostalAddress", addressLocality: city, addressRegion: region, addressCountry: "IN" } } : {}),
        areaServed: { "@type": "Country", name: "India" },
        knowsAbout: ["Corporate gifting", "Gift hampers", "Employee gifts", "Client gifts", "Diwali gifts", "Welcome kits", "Wedding return gifts"],
      },
    ],
  };
}
