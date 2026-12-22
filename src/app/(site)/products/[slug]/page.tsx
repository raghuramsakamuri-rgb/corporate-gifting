/* eslint-disable @next/next/no-img-element */
import { photo } from "@/lib/photo";
import { env } from "@/lib/env";
import { JsonLd } from "@/components/json-ld";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalogue, getProduct } from "@/lib/catalogue";
import { formatINR, humanise } from "@/lib/format";
import { StoryCardPreview } from "@/components/story-card";
import { AddToBox } from "@/components/add-to-box";
import { WhatsAppProduct } from "@/components/whatsapp-button";
import { ProductGrid } from "@/components/product-card";

type P = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: P }) {
  const p = await getProduct((await params).slug);
  if (!p) return { title: "Product" };
  const image = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]?.url;
  const title = p.categories ? `${p.name} · ${p.categories.name}` : p.name;
  const description = [p.short_description, "Personalised for corporate, event and wedding gifting, delivered across India."].filter(Boolean).join(" ");
  return { title, description, openGraph: { title, description, ...(image ? { images: [photo(image, 1200, "product", "jpg")] } : {}) } };
}

export default async function ProductPage({ params }: { params: P }) {
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const images = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order);
  const story = p.product_stories;
  const exp = p.product_experiences;
  const maker = p.makers; // RLS only returns published makers
  const card = p.story_cards?.is_active ? p.story_cards : null;
  const options = p.product_personalisation_options.filter((o) => o.personalisation_options);
  const region = story?.collections;
  const related = region ? (await getCatalogue({ region: region.slug, limit: 5 })).filter((x) => x.id !== p.id).slice(0, 4) : [];

  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { name: "Home", item: env.siteUrl },
              { name: "Catalogue", item: `${env.siteUrl}/catalogue` },
              { name: p.name, item: `${env.siteUrl}/products/${p.slug}` },
            ].map((b, i) => ({ "@type": "ListItem", position: i + 1, ...b })),
          },
          // Google only accepts a product listing with a real price, so "price on request" pieces leave it out.
          ...(p.price_inr === null ? [] : [{
            "@type": "Product",
            name: p.name,
            description: p.short_description ?? p.name,
            ...(images[0] ? { image: `${env.siteUrl}${photo(images[0].url, 1200, "product", "jpg")}` } : {}),
            offers: {
              "@type": "Offer", price: Number(p.price_inr), priceCurrency: "INR", url: `${env.siteUrl}/products/${p.slug}`,
              ...(p.stock_status === "in_stock" ? { availability: "https://schema.org/InStock" } : p.stock_status === "made_to_order" ? { availability: "https://schema.org/MadeToOrder" } : {}),
            },
          }]),
        ],
      }} />
      <section className="section section--tight">
        <div className="container">
          <ol className="breadcrumb" style={{ color: "var(--ink-soft)" }}>
            <li><Link href="/catalogue" style={{ color: "var(--accent-600)" }}>Catalogue</Link></li>
            {p.categories && <li><Link href={`/catalogue?category=${p.categories.slug}`} style={{ color: "var(--accent-600)" }}>{p.categories.name}</Link></li>}
          </ol>
          <div className="pdp">
            <div className="pdp__gallery">
              {images[0] ? <img src={photo(images[0].url, 1200, "square")} alt={images[0].alt || p.name} /> : <div className="frame" style={{ aspectRatio: "1", background: "var(--paper)", backgroundImage: "var(--pattern)" }} />}
              {images.length > 1 && (
                <div className="pdp__thumbs">
                  {images.slice(1, 5).map((i) => <img key={i.url} src={photo(i.url, 700, "square")} alt={i.alt || p.name} loading="lazy" />)}
                </div>
              )}
            </div>
            <div className="stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
              <div>
                {(story?.craft_tradition || region) && (
                  <p className="eyebrow mb-0">{[story?.craft_tradition, region?.name ?? story?.state].filter(Boolean).join(" · ")}</p>
                )}
                <h1 style={{ fontSize: "clamp(2rem, 4vw, 3rem)", color: "var(--brand-800)" }}>{p.name}</h1>
                {p.short_description && <p className="lead">{p.short_description}</p>}
              </div>
              <div className="row">
                <strong style={{ fontFamily: "var(--font-display)", fontSize: "1.8rem", color: "var(--brand-700)", fontWeight: 500 }}>{formatINR(p.price_inr)}</strong>
                {p.price_inr !== null && <span className="muted small">per piece, before GST · minimum {p.min_order_qty}</span>}
              </div>
              <div className="row">
                {story?.handmade && <span className="badge">Handmade</span>}
                {story?.women_led_source && <span className="badge">From a women-led enterprise</span>}
                {exp?.supports_team_interaction && <span className="badge badge--info">Team activity</span>}
                <span className={`badge ${p.stock_status === "in_stock" ? "badge--success" : "badge--muted"}`}>{humanise(p.stock_status)}</span>
              </div>
              <AddToBox
                price={formatINR(p.price_inr)}
                product={{
                  productId: p.id, slug: p.slug, name: p.name, priceInr: p.price_inr === null ? null : Number(p.price_inr), imageUrl: images[0]?.url ?? null,
                  storyCardAvailable: Boolean(card), storyCardPriceInr: card?.addon_price_inr ?? null,
                }}
              />
              <div className="row">
                <WhatsAppProduct name={p.name} url={`${env.siteUrl}/products/${p.slug}`} />
                <Link href={`/enquire?product=${p.slug}`} className="btn btn--outline">Get a free quote</Link>
              </div>
              {p.description && <div className="prose"><p style={{ whiteSpace: "pre-line" }}>{p.description}</p></div>}
              {options.length > 0 && (
                <div className="card card--paper">
                  <p className="card__title">Personalise it</p>
                  <div className="row">{options.map((o) => <span key={o.personalisation_options!.id} className="badge badge--muted">{o.personalisation_options!.name}</span>)}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {exp && (exp.what_recipient_does || exp.why_memorable) && (
        <section className="section section--paper section--tight">
          <div className="container">
            <p className="eyebrow">The experience</p>
            <div className="grid grid--3">
              {exp.what_recipient_does && <div className="feature"><h3>What they do with it</h3><p>{exp.what_recipient_does}</p></div>}
              {exp.why_memorable && <div className="feature"><h3>Why it&apos;s memorable</h3><p>{exp.why_memorable}</p></div>}
              <div className="feature">
                <h3>Who it suits</h3>
                <p>{exp.suitable_for.length ? exp.suitable_for.join(", ") : "Ask us"}</p>
                {exp.supports_team_interaction && <p className="mt-1">Made for groups{exp.group_size_min ? ` of ${exp.group_size_min}${exp.group_size_max ? `–${exp.group_size_max}` : "+"}` : ""}{exp.duration_minutes ? ` · about ${exp.duration_minutes} minutes` : ""}.</p>}
              </div>
              {exp.personalisation_ideas && <div className="feature"><h3>Make it personal</h3><p>{exp.personalisation_ideas}</p></div>}
              {exp.gift_box_notes && <div className="feature"><h3>In a gift box</h3><p>{exp.gift_box_notes}</p></div>}
            </div>
          </div>
        </section>
      )}

      {(story || maker || card) && (
        <section className="section section--tight">
          <div className="container two-col">
            <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
              <div>
                <p className="eyebrow">The story</p>
                {story?.story && <p className="lead">{story.story}</p>}
              </div>
              <dl className="facts">
                {story?.craft_tradition && (<><dt>Craft</dt><dd>{story.craft_tradition}</dd></>)}
                {(story?.city || story?.state) && (<><dt>Origin</dt><dd>{[story?.city, story?.state].filter(Boolean).join(", ")}</dd></>)}
                {story?.materials?.length ? (<><dt>Materials</dt><dd>{story.materials.join(", ")}</dd></>) : null}
                {story?.manufacturing_process && (<><dt>How it&apos;s made</dt><dd>{story.manufacturing_process}</dd></>)}
                {story?.cultural_significance && (<><dt>Significance</dt><dd>{story.cultural_significance}</dd></>)}
                {story?.social_impact && (<><dt>Impact</dt><dd>{story.social_impact}</dd></>)}
                {story?.sustainability_verified_at && story.sustainability_attributes.length > 0 && (
                  <><dt>Sustainability</dt><dd>{story.sustainability_attributes.join(", ")} <span className="tiny">(verified{story.sustainability_source ? ` · ${story.sustainability_source}` : ""})</span></dd></>
                )}
                {p.dimensions && (<><dt>Size</dt><dd>{p.dimensions}</dd></>)}
              </dl>
              {maker && (
                <Link href={`/makers/${maker.slug}`} className="card card-link maker-card">
                  {maker.photo_url ? <img className="avatar" src={photo(maker.photo_url, 160)} alt={maker.name} /> : <span className="avatar">{maker.name[0]}</span>}
                  <div>
                    <span className="small muted">Made by</span>
                    <h3 className="mb-0" style={{ fontSize: "1.25rem" }}>{maker.name}</h3>
                    <span className="small muted">{[maker.craft_specialisation, maker.state].filter(Boolean).join(" · ")}</span>
                  </div>
                </Link>
              )}
            </div>
            {card && (
              <div className="stack">
                <p className="eyebrow mb-0">Story card {card.addon_price_inr ? `· add for ${formatINR(card.addon_price_inr)}` : "· included on request"}</p>
                <StoryCardPreview card={card} makerSlug={maker?.slug} />
                <p className="small muted">A printed card like this can travel in the box with this piece. Add it when you build your gift box.</p>
              </div>
            )}
          </div>
        </section>
      )}

      {related.length > 0 && region && (
        <section className="section section--paper section--tight">
          <div className="container">
            <div className="row row--between mb-1">
              <h2 className="mb-0">More from {region.name}</h2>
              <Link href={`/stories-from-india/${region.slug}`} className="link-arrow">The {region.name} collection</Link>
            </div>
            <ProductGrid swipe products={related} />
          </div>
        </section>
      )}
    </>
  );
}
