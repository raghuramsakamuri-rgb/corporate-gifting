import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { FaqList } from "@/components/faq-list";
import { JsonLd } from "@/components/json-ld";
import { faqGroups } from "@/lib/faqs";

export const metadata = {
  title: "Corporate Gifting Questions Answered",
  description: "Answers on ordering, quantities, personalisation, delivery across India and pricing for corporate, event and wedding gifts.",
};

export default function FaqPage() {
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqGroups.flatMap((g) => g.items).map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      }} />
      <PageHero eyebrow="Help" title={<>Questions, <em>answered</em></>} lead="Everything companies and families usually ask before they order. Can't find yours? Just ask us." />
      <section className="section section--tight">
        <div className="container stack" style={{ maxWidth: 860 }}>
          {faqGroups.map((g) => (
            <div key={g.title}>
              <h2 style={{ fontSize: "1.5rem" }}>{g.title}</h2>
              <FaqList items={g.items} />
            </div>
          ))}
          <div className="card card--paper">
            <p className="card__title">Still have a question?</p>
            <p className="mb-0">
              <Link href="/contact">Contact us</Link> or <Link href="/enquire">send an enquiry</Link> and we&apos;ll get back to you.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
