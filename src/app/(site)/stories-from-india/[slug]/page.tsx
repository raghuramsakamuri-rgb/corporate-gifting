/* eslint-disable @next/next/no-img-element */
import { photo } from "@/lib/photo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalogue, getCollection, getGiftSets, getMakers } from "@/lib/catalogue";
import { ProductGrid } from "@/components/product-card";
import { PageHero } from "@/components/page-hero";
import { formatINR } from "@/lib/format";

type P = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: P }) {
  const c = await getCollection((await params).slug);
  return { title: c ? `${c.name} Gifts · Stories from India` : "Stories from India", description: c ? `${c.name}-themed corporate and wedding gifts. ${c.tagline ?? ""}`.trim() : undefined };
}

export default async function RegionPage({ params }: { params: P }) {
  const c = await getCollection((await params).slug);
  if (!c || c.kind !== "regional") notFound();
  const [products, makers, sets] = await Promise.all([getCatalogue({ region: c.slug }), getMakers(c.id), getGiftSets(c.id)]);
  return (
    <>
      <PageHero crumbs={[{ href: "/stories-from-india", label: "Stories from India" }]} eyebrow={c.region_name ?? "Stories from India"} title={c.name} lead={c.tagline} />
      {c.hero_image_url && <div className="container"><img className="collection-banner" src={photo(c.hero_image_url, 1600)} alt={`${c.name} — ${c.tagline ?? ""}`} /></div>}
      <section className="section section--tight">
        <div className="container two-col">
          <div className="prose">
            {c.introduction && <p className="lead">{c.introduction}</p>}
            {c.cultural_background && (<><h2 style={{ fontSize: "1.6rem" }}>Cultural background</h2><p>{c.cultural_background}</p></>)}
          </div>
          <aside className="stack">
            {c.packaging_inspiration && <div className="card card--paper"><p className="card__title">Packaging inspiration</p><p className="mb-0">{c.packaging_inspiration}</p></div>}
            {c.relevant_occasions.length > 0 && (
              <div className="card"><p className="card__title">Good for</p><div className="row">{c.relevant_occasions.map((o) => <span key={o} className="badge badge--muted">{o}</span>)}</div></div>
            )}
            <Link href={`/enquire?kind=region_themed&region=${c.slug}`} className="btn btn--block">Request a {c.name}-themed box</Link>
          </aside>
        </div>
      </section>

      {makers.length > 0 && (
        <section className="section section--paper section--tight">
          <div className="container">
            <h2>Featured makers</h2>
            <div className="grid grid--3">
              {makers.map((m) => (
                <Link key={m.id} href={`/makers/${m.slug}`} className="card card-link maker-card">
                  {m.photo_url ? <img className="avatar" src={photo(m.photo_url, 160)} alt={m.name} /> : <span className="avatar">{m.name[0]}</span>}
                  <div><h3 className="mb-0" style={{ fontSize: "1.15rem" }}>{m.name}</h3><span className="small muted">{m.craft_specialisation}</span></div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section section--tight">
        <div className="container">
          <h2>From the collection</h2>
          <ProductGrid products={products} empty={<>We&apos;re curating pieces and onboarding makers for this collection. You can still <Link href={`/enquire?kind=region_themed&region=${c.slug}`}>request a {c.name}-themed box</Link>.</>} />
        </div>
      </section>

      {sets.length > 0 && (
        <section className="section section--paper section--tight">
          <div className="container">
            <h2>Suggested combinations</h2>
            <div className="grid grid--3">
              {sets.map((s) => {
                const items = s.gift_set_items.filter((i) => i.products);
                const priced = items.every((i) => i.products!.price_inr !== null);
                const total = items.reduce((a, i) => a + Number(i.products!.price_inr ?? 0) * i.qty, 0);
                return (
                  <div key={s.id} className="card stack">
                    <h3 className="mb-0">{s.name}</h3>
                    {s.occasion && <span className="badge badge--muted" style={{ justifySelf: "start" }}>{s.occasion}</span>}
                    {s.description && <p className="small muted mb-0">{s.description}</p>}
                    <ul className="small mb-0">{items.map((i) => <li key={i.products!.id}><Link href={`/products/${i.products!.slug}`}>{i.products!.name}</Link>{i.qty > 1 ? ` × ${i.qty}` : ""}</li>)}</ul>
                    <span className="price">{priced ? `${formatINR(total)} per box (items only)` : "Price on request"}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
