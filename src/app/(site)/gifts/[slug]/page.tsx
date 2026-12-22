import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageHero } from "@/components/page-hero";
import { ProductGrid } from "@/components/product-card";
import { FaqList } from "@/components/faq-list";
import { JsonLd } from "@/components/json-ld";
import { getCatalogue } from "@/lib/catalogue";
import { getSeoPage, seoPages } from "@/lib/seo-pages";
import { env } from "@/lib/env";
import { site, whatsappLink } from "@/lib/site";

type P = Promise<{ slug: string }>;

export function generateStaticParams() {
  return seoPages.map((p) => ({ slug: p.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const page = getSeoPage((await params).slug);
  if (!page) return {};
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: `/gifts/${page.slug}` },
    openGraph: { title: `${page.title} · ${site.brand}`, description: page.description, url: `/gifts/${page.slug}` },
  };
}

export default async function GiftsLandingPage({ params }: { params: P }) {
  const page = getSeoPage((await params).slug);
  if (!page) notFound();
  const products = await getCatalogue();
  const picks = page.productSlugs.map((s) => products.find((p) => p.slug === s)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  const related = page.related.map(getSeoPage).filter((p): p is NonNullable<typeof p> => Boolean(p));
  const enquire = `/enquire${page.enquiryOccasion ? `?occasion=${encodeURIComponent(page.enquiryOccasion)}` : ""}`;
  const url = `${env.siteUrl}/gifts/${page.slug}`;

  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: env.siteUrl },
              { "@type": "ListItem", position: 2, name: "Gift guides", item: `${env.siteUrl}/gifts` },
              { "@type": "ListItem", position: 3, name: page.h1, item: url },
            ],
          },
          {
            "@type": "FAQPage",
            mainEntity: page.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          },
        ],
      }} />
      <PageHero
        crumbs={[{ href: "/gifts", label: "Gift guides" }]}
        eyebrow={page.eyebrow}
        title={page.h1}
        lead={page.intro[0]}
      >
        <div className="btn-row mt-1">
          <Link href={enquire} className="btn">Get a quotation</Link>
          {site.whatsapp && <a href={whatsappLink(`Hi ${site.brand}, I'm interested in ${page.title}.`)} className="btn btn--outline">Chat on WhatsApp</a>}
        </div>
      </PageHero>

      <section className="section section--tight">
        <div className="container stack" style={{ "--gap": "1.5rem", maxWidth: 900 } as React.CSSProperties}>
          {page.intro.slice(1).map((p) => <p key={p} className="lead mb-0">{p}</p>)}
          <div>
            <h2>Ideas we put together</h2>
            <ul className="occasion-ideas">{page.ideas.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
          {page.sections?.map((s) => (
            <div key={s.title} className="guide-section">
              <h2>{s.title}</h2>
              {s.intro && <p className="lead">{s.intro}</p>}
              <ul>
                {s.points.map((p) => <li key={p.text}>{p.title && <h3>{p.title}</h3>}<p>{p.text}</p></li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {picks.length > 0 && (
        <section className="section section--tight section--paper">
          <div className="container stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
            <h2 className="mb-0">Popular choices</h2>
            <ProductGrid swipe products={picks} />
            <p className="mb-0"><Link href="/catalogue" className="link-arrow">See the full catalogue</Link> · <a href="/catalogue.pdf" className="link-arrow">Download the PDF catalogue</a></p>
          </div>
        </section>
      )}

      <section className="section section--tight">
        <div className="container">
          <h2>Why teams choose {site.brand}</h2>
          <div className="grid grid--2">
            {page.why.map((w, i) => (
              <div key={w.title} className="card value-card">
                <span className="value-card__n">{String(i + 1).padStart(2, "0")}</span>
                <div><h3 style={{ fontSize: "1.15rem" }}>{w.title}</h3><p className="mb-0">{w.text}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tight section--paper">
        <div className="container" style={{ maxWidth: 900 }}>
          <h2>Questions buyers ask</h2>
          <FaqList items={page.faqs} />
        </div>
      </section>

      <section className="section section--tight">
        <div className="container stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
          <div className="card stack" style={{ "--gap": "0.9rem" } as React.CSSProperties}>
            <h2 className="mb-0">Tell us what you need</h2>
            <p className="mb-0">Share the occasion, number of gifts, budget per gift and delivery date. We reply with options and a clear quotation.</p>
            <div className="btn-row"><Link href={enquire} className="btn">Get a quotation</Link><Link href="/gift-box" className="btn btn--outline">Build your own box</Link></div>
          </div>
          {related.length > 0 && (
            <nav aria-label="Related gift guides">
              <p className="eyebrow">Related guides</p>
              <ul className="occasion-ideas">{related.map((r) => <li key={r.slug}><Link href={`/gifts/${r.slug}`}>{r.h1}</Link></li>)}</ul>
            </nav>
          )}
        </div>
      </section>
    </>
  );
}
