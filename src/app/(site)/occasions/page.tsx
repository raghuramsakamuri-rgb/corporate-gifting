import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { ProductGrid } from "@/components/product-card";
import { getCatalogue } from "@/lib/catalogue";
import { upcomingOccasions, orderByDate } from "@/lib/occasions";
import { formatDate } from "@/lib/format";
import { getSeoPage } from "@/lib/seo-pages";

export const metadata = {
  title: "Upcoming gifting occasions",
  description: "Plan corporate gifts for Sankranti, Republic Day, Women's Day, year-end and Diwali — with recommended order-by dates.",
};

export default async function OccasionsPage() {
  const list = upcomingOccasions();
  const products = await getCatalogue();
  return (
    <>
      <PageHero
        eyebrow="Plan ahead"
        title={<>Upcoming gifting <em>occasions</em></>}
        lead="The dates that matter for corporate gifting in India, with gift ideas and the date we recommend confirming your order by."
      />
      <section className="section section--tight">
        <div className="container">
          <nav className="chips" aria-label="Jump to an occasion">
            {list.map((o) => <a key={o.slug} className="chip" href={`#${o.slug}`}>{o.name}</a>)}
          </nav>
          <p className="mt-2 mb-0">Want us to handle them all? <Link href="/yearly-plan">Set up a yearly festival plan →</Link></p>
        </div>
      </section>
      {list.map((o, i) => {
        const by = orderByDate(o);
        const guide = o.guide ? getSeoPage(o.guide) : undefined;
        const picks = o.productSlugs.map((s) => products.find((p) => p.slug === s)).filter((p): p is NonNullable<typeof p> => Boolean(p));
        return (
          <section key={o.slug} id={o.slug} className={`section section--tight ${i % 2 ? "section--paper" : ""}`} style={{ scrollMarginTop: "var(--header-h, 80px)" }}>
            <div className="container stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
              <div className="occasion-head">
                <div>
                  <p className="eyebrow mb-0">{o.when}</p>
                  <h2 className="mb-0">{o.name}</h2>
                  <p className="lead mb-0">{o.blurb}</p>
                  {guide && <p className="mt-1 mb-0">Gift guide: <Link href={`/gifts/${guide.slug}`}>{guide.h1}</Link></p>}
                </div>
                <div className="occasion-orderby">
                  {by ? (
                    <><span>Order by</span><strong>{formatDate(by)}</strong><small>for the best choice; larger or personalised orders earlier</small></>
                  ) : (
                    <><span>Short on time?</span><strong>Ask us</strong><small>the recommended date has passed, but smaller orders may still be possible</small></>
                  )}
                  <Link href={`/enquire?occasion=${encodeURIComponent(o.enquiryOccasion)}`} className="btn btn--sm btn--block">Plan {o.name}</Link>
                </div>
              </div>
              <ul className="occasion-ideas">{o.ideas.map((idea) => <li key={idea}>{idea}</li>)}</ul>
              {picks.length > 0 && <ProductGrid swipe products={picks} />}
            </div>
          </section>
        );
      })}
      {list.length === 0 && (
        <section className="section"><div className="container"><div className="empty-state">We&apos;re updating our occasion calendar. <Link href="/enquire">Tell us what you&apos;re planning</Link>.</div></div></section>
      )}
    </>
  );
}
