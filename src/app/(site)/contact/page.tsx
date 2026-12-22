import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { FaqList } from "@/components/faq-list";
import { faqGroups } from "@/lib/faqs";
import { site, whatsappLink } from "@/lib/site";

export const metadata = {
  title: "Contact Our Bengaluru Gifting Team",
  description: "Talk to ARV Gifting & Co in Bengaluru about corporate, event and wedding gifts. Call, WhatsApp or send an enquiry.",
};

export default function ContactPage() {
  const topFaqs = faqGroups.flatMap((g) => g.items).slice(0, 5);
  return (
    <>
      <PageHero eyebrow="Contact us" title={<>Let&apos;s plan something <em>memorable</em></>} lead="Tell us about your occasion, quantity and budget. We'll get back to you with curated options and a tailored quote." />

      <section className="section section--tight">
        <div className="container">
          <div className="contact-cards">
            {site.whatsapp && (
              <a className="card card-link contact-card" href={whatsappLink()} target="_blank" rel="noopener noreferrer">
                <span className="eyebrow">WhatsApp</span>
                <strong>Chat with us</strong>
                <span className="small muted">Usually the quickest way to reach us.</span>
              </a>
            )}
            {site.phone && (
              <a className="card card-link contact-card" href={`tel:${site.phone.replace(/\s/g, "")}`}>
                <span className="eyebrow">Phone</span>
                <strong>{site.phone}</strong>
                <span className="small muted">Call us during working hours.</span>
              </a>
            )}
            {site.email && (
              <a className="card card-link contact-card" href={`mailto:${site.email}`}>
                <span className="eyebrow">Email</span>
                <strong>{site.email}</strong>
                <span className="small muted">For briefs, artwork and documents.</span>
              </a>
            )}
            <a className="card card-link contact-card" href="/catalogue.pdf" download>
              <span className="eyebrow">Catalogue</span>
              <strong>Download PDF</strong>
              <span className="small muted">Share it with your team for approval.</span>
            </a>
            <Link className="card card-link contact-card" href="/enquire">
              <span className="eyebrow">Enquiry form</span>
              <strong>Request a quote</strong>
              <span className="small muted">Share your brief and we&apos;ll reply with options.</span>
            </Link>
          </div>
          {site.city && <p className="small muted mt-1 mb-0">Based in {site.city}. We deliver across India.</p>}
        </div>
      </section>

      <section className="section section--paper section--tight">
        <div className="container two-col">
          <div>
            <h2 style={{ fontSize: "1.6rem" }}>Common questions</h2>
            <FaqList items={topFaqs} />
            <p className="mt-1 mb-0"><Link href="/faq">See all questions →</Link></p>
          </div>
          <aside className="stack">
            <div className="card">
              <p className="card__title">Planning an event or wedding?</p>
              <p>We put together delegate kits, guest hampers and return gifts, personalised by name.</p>
              <div className="row">
                <Link href="/events" className="btn btn--sm btn--outline">Events</Link>
                <Link href="/weddings" className="btn btn--sm btn--outline">Weddings</Link>
              </div>
            </div>
            <div className="card">
              <p className="card__title">Already ordered?</p>
              <p className="mb-0"><Link href="/account">Sign in to your account</Link> to track every stage of your order.</p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
