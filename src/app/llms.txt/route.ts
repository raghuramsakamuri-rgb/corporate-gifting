import { ABOUT_LINE, brandFacts } from "@/lib/brand-facts";
import { env } from "@/lib/env";
import { seoPages } from "@/lib/seo-pages";
import { site } from "@/lib/site";

const pages: [path: string, name: string, about: string][] = [
  ["/catalogue", "Catalogue", "every gift and hamper"],
  ["/gift-box", "Build a gift box", "choose the contents and ask for a quote"],
  ["/yearly-plan", "Yearly festival plan", "choose a year's festivals once"],
  ["/occasions", "Upcoming occasions", "dates and when to order"],
  ["/events", "Event gifts", "delegate kits and speaker gifts"],
  ["/weddings", "Wedding gifts", "return gifts and welcome hampers"],
  ["/faq", "Questions answered", "ordering, pricing, personalisation and delivery"],
  ["/about", "About us", "who we are and how we work"],
  ["/contact", "Contact", "phone and WhatsApp"],
  ["/enquire", "Get a free quote", "send your quantity, budget and date"],
];

/** A short plain-text summary of the business for AI assistants (llmstxt.org). */
export function GET() {
  const link = (path: string, name: string, about: string) => `- [${name}](${env.siteUrl}${path}): ${about}`;
  const body = [
    `# ${site.brand}`,
    `> ${ABOUT_LINE}`,
    [...brandFacts.map((f) => `- ${f.label}: ${f.text}`), ...(site.phone ? [`- Phone: ${site.phone}`] : [])].join("\n"),
    "## Pages",
    pages.map((p) => link(...p)).join("\n"),
    "## Gift guides",
    seoPages.map((p) => link(`/gifts/${p.slug}`, p.title, p.description)).join("\n"),
  ].join("\n\n");
  return new Response(`${body}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
