import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { seoPages } from "@/lib/seo-pages";

export const metadata = {
  title: "Corporate Gift Guides",
  description: "Gift guides for Diwali, Sankranti, Women's Day, welcome kits, employees, clients, dry fruits and weddings, from a Bengaluru gifting company delivering across India.",
  alternates: { canonical: "/gifts" },
};

export default function GiftGuides() {
  return (
    <>
      <PageHero eyebrow="Gift guides" title={<>Find the right <em>gift</em></>} lead="Ideas, timings and answers for the occasions our clients plan for most." />
      <section className="section section--tight">
        <div className="container grid grid--2">
          {seoPages.map((p) => (
            <Link key={p.slug} href={`/gifts/${p.slug}`} className="card card-link">
              <p className="eyebrow mb-0">{p.eyebrow}</p>
              <h2 style={{ fontSize: "1.3rem" }}>{p.h1}</h2>
              <p className="small muted mb-0">{p.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
