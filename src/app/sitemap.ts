import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { getCatalogue, getCollections, getMakers } from "@/lib/catalogue";

/** Public pages for search engines: fixed pages plus every published region, maker and product. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.siteUrl;
  const fixed = ["", "/catalogue", "/stories-from-india", "/beyond-the-ordinary", "/makers", "/consultant", "/events", "/weddings", "/gift-box", "/enquire", "/about", "/contact", "/faq", "/privacy", "/terms", "/occasions"];
  const [regions, makers, products] = await Promise.all([
    getCollections("regional").catch(() => []),
    getMakers().catch(() => []),
    getCatalogue().catch(() => []),
  ]);
  return [
    ...fixed.map((p) => ({ url: `${base}${p}` })),
    ...regions.map((c) => ({ url: `${base}/stories-from-india/${c.slug}` })),
    ...makers.map((m) => ({ url: `${base}/makers/${m.slug}` })),
    ...products.map((p) => ({ url: `${base}/products/${p.slug}` })),
  ];
}
