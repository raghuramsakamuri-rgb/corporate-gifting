/* eslint-disable @next/next/no-img-element */
import { photo } from "@/lib/photo";
import Link from "next/link";
import { getCollections } from "@/lib/catalogue";
import { PageHero } from "@/components/page-hero";

export const metadata = {
  title: "Stories from India: Regional Indian Gifts",
  description: "Corporate gifts themed on the regions of India, from Rajasthan and Kashmir to Karnataka and Kerala, with the story of each place.",
};

export default async function StoriesFromIndia() {
  const regions = await getCollections("regional");
  return (
    <>
      <PageHero eyebrow="Stories from India" title={<>Gifts that carry a <em>place</em> with them</>} lead="Region-themed collections inspired by India's crafts and traditions — each with its cultural background, makers, suggested combinations and packaging inspired by the region." />
      <section className="section">
        <div className="container">
          <div className="grid grid--2">
            {regions.map((r) => (
              <Link key={r.id} href={`/stories-from-india/${r.slug}`} className="region-card" style={{ minHeight: 300 }}>
                {r.hero_image_url && <img src={photo(r.hero_image_url, 700, "tile")} alt="" />}
                <div>
                  <p className="eyebrow mb-0" style={{ color: "var(--gold-300)" }}>{r.region_name}</p>
                  <h3 style={{ fontSize: "2rem" }}>{r.name}</h3>
                  <p>{r.tagline}</p>
                </div>
              </Link>
            ))}
          </div>
          <div className="cta-band mt-2">
            <div>
              <h2>Want a box themed entirely around <em>one region</em>?</h2>
              <p>Tell us the region, occasion and quantity — we&apos;ll curate a complete region-themed corporate gift box.</p>
            </div>
            <Link href="/enquire?kind=region_themed" className="btn btn--gold">Request a regional box</Link>
          </div>
        </div>
      </section>
    </>
  );
}
