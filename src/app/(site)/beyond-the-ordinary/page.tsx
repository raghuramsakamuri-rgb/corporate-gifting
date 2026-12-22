/* eslint-disable @next/next/no-img-element */
import { photo } from "@/lib/photo";
import Link from "next/link";
import { getCatalogue, getCategories, getCollections } from "@/lib/catalogue";
import { ProductGrid } from "@/components/product-card";
import { PageHero } from "@/components/page-hero";

export const metadata = {
  title: "Puzzles, Games & Experience Gifts for Teams",
  description: "Puzzles, board games, art and DIY kits for employee onboarding, team days and retreats. Gifts people open, play and share.",
};
type SP = Promise<Record<string, string | undefined>>;

export default async function BeyondTheOrdinary({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [categories, collections] = await Promise.all([getCategories("beyond_the_ordinary"), getCollections("experiential")]);
  const products = await getCatalogue({
    group: sp.collection ? undefined : "beyond_the_ordinary",
    category: sp.category || undefined,
    collection: sp.collection || undefined,
    team: sp.team === "1",
  });
  const activeCollection = collections.find((c) => c.slug === sp.collection);

  return (
    <>
      <PageHero eyebrow="Beyond the Ordinary" title={<>Not just gifts. <em>Experiences</em> worth remembering.</>} lead="Puzzles, games, art and DIY kits that encourage creativity, play, learning and time together — curated for the moments teams and families share." />
      <section className="section section--paper section--tight">
        <div className="container">
          <p className="eyebrow">Curated for</p>
          <div className="chips">
            <Link className="chip" aria-pressed={!sp.collection} href="/beyond-the-ordinary">All experiences</Link>
            {collections.map((c) => (
              <Link key={c.id} className="chip" aria-pressed={sp.collection === c.slug} href={`/beyond-the-ordinary?collection=${c.slug}`}>{c.name}</Link>
            ))}
          </div>
          {activeCollection && (
            <div className="mt-1">
              {activeCollection.hero_image_url && <img className="collection-banner" src={photo(activeCollection.hero_image_url, 1600)} alt={activeCollection.name} />}
              <h2 className="mb-0">{activeCollection.name}</h2>
              <p className="lead">{activeCollection.tagline} {activeCollection.introduction}</p>
            </div>
          )}
        </div>
      </section>
      <section className="section section--tight">
        <div className="container catalogue-layout">
          <nav className="filters" aria-label="Experience categories">
            <fieldset>
              <legend>Categories</legend>
              <Link href="/beyond-the-ordinary" className="small">All</Link>
              {categories.map((c) => (
                <Link key={c.id} href={`/beyond-the-ordinary?category=${c.slug}`} className="small" aria-current={sp.category === c.slug ? "page" : undefined} style={{ fontWeight: sp.category === c.slug ? 800 : 500 }}>{c.name}</Link>
              ))}
            </fieldset>
            <fieldset>
              <legend>Together</legend>
              <Link href="/beyond-the-ordinary?team=1" className="small">Team activities only</Link>
            </fieldset>
          </nav>
          <div>
            <ProductGrid products={products} empty="New experiential gifts are being added. Tell us what you have in mind and we'll curate for you." />
            <div className="cta-band mt-2">
              <div><h2>Planning a team experience?</h2><p>Our consultant can build a box around a shared activity for your group.</p></div>
              <Link href="/consultant" className="btn btn--gold">Ask the AI consultant</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
