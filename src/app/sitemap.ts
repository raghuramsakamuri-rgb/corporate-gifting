import type { MetadataRoute } from "next";
import { emptySections } from "@/lib/nav-sections";
import { env } from "@/lib/env";
import { getCatalogue, getCollections, getMakers } from "@/lib/catalogue";
import { seoPages } from "@/lib/seo-pages";

/** Public pages for search engines: fixed pages plus every published region, maker and product. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.siteUrl;
  const fixed = ["", "/catalogue", "/stories-from-india", "/beyond-the-ordinary", "/makers", "/consultant", "/events", "/weddings", "/gift-box", "/enquire", "/about", "/contact", "/faq", "/privacy", "/terms", "/occasions", "/yearly-plan", "/gifts", ...seoPages.map((p) => `/gifts/${p.slug}`)];
  const [hidden, regions, makers, products] = await Promise.all([
    emptySections(),
    getCollections("regional").catch(() => []),
    getMakers().catch(() => []),
    getCatalogue().catch(() => []),
  ]);
  return [
    ...fixed.filter((p) => !hidden.includes(p)).map((p) => ({ url: `${base}${p}` })),
    ...regions.map((c) => ({ url: `${base}/stories-from-india/${c.slug}` })),
    ...makers.map((m) => ({ url: `${base}/makers/${m.slug}` })),
    ...products.map((p) => ({ url: `${base}/products/${p.slug}` })),
  ];
}
