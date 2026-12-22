import Link from "next/link";
import { PageHero } from "@/components/page-hero";

export const metadata = {
  title: "About ARV Gifting & Co",
  description: "Who we are and why we started ARV Gifting & Co, a Bengaluru gifting company for businesses, events and weddings.",
};

const values = [
  { n: "01", t: "Never a single supplier", d: "We keep alternatives for important products and packaging, so one vendor can't derail your deadline." },
  { n: "02", t: "Quality control matters", d: "We verify quantities and quality before accepting stock — and again before packing." },
  { n: "03", t: "Logistics is experience", d: "Packaging, transport and delivery shape trust, so we treat them as part of the gift." },
  { n: "04", t: "Planned for the unexpected", d: "Contingency is built into our pricing, cash flow and execution — so surprises stay our problem, not yours." },
];

const steps = [
  ["Your brief", "Occasion, recipients, budget and deadline."],
  ["Requirements", "Contents, branding and delivery locations agreed."],
  ["Sourcing", "Primary and backup suppliers lined up."],
  ["Personalisation", "Logos, names, notes and packaging personalised."],
  ["Quality check", "Quantities and quality verified on arrival."],
  ["Packaging", "Travel-ready, protective and premium."],
  ["Delivery", "Dispatched and tracked to every recipient."],
];

export default function AboutPage() {
  return (
    <>
      <PageHero eyebrow="Our story" title={<>A gap in gifting. <em>A better idea.</em></>} lead="We started with a simple observation: corporate and festive gifts had started to feel generic. We set out to make them meaningful again." />

      <section className="section">
        <div className="container split">
          <div className="prose">
            <p className="eyebrow">How it started</p>
            <h2>Built to make gifting more meaningful</h2>
            <p>
              Gifting options often felt generic, with little personalisation and few creative products. Our business began under the BYOB (Build Your Own
              Business) programme at Mesa School of Business. We started with gift hampers and approached companies directly — taking on smaller orders first,
              then gradually larger corporate gifting orders.
            </p>
            <p>
              Along the way we learned every part of the business first-hand: sourcing, customisation, packaging, quality checks and delivery. Out of respect for
              their privacy, we keep our corporate customers&apos; names confidential.
            </p>
            <p>
              Today, ARV Gifting &amp; Co brings that experience to every order — curated hampers and gift boxes, personalised for the people receiving them and delivered when it matters.
            </p>
          </div>
          <div className="about-stats">
            <div className="about-stat"><strong>₹25L</strong><span>in gifting orders delivered (incl. GST)</span></div>
            <div className="about-stat"><strong>100+</strong><span>boxes in a single corporate order</span></div>
            <div className="about-stat"><strong>7</strong><span>checked steps from brief to delivery</span></div>
            <div className="about-stat"><strong>1</strong><span>partner, end to end</span></div>
          </div>
        </div>
      </section>

      <section className="section section--paper">
        <div className="container">
          <div className="section-head section-head--center">
            <p className="eyebrow">What makes us different</p>
            <h2>Values shaped by real orders</h2>
            <p className="lead">We&apos;ve faced courier damage, supplier failures and short deliveries. Each one changed how we work — so your order doesn&apos;t have to face them.</p>
          </div>
          <div className="grid grid--2">
            {values.map((v) => (
              <div key={v.n} className="card value-card">
                <span className="value-card__n">{v.n}</span>
                <div>
                  <h3 style={{ fontSize: "1.2rem" }}>{v.t}</h3>
                  <p className="mb-0">{v.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">Our process</p>
            <h2>Seven steps. Zero guesswork.</h2>
            <p className="lead">The same process on every order, refined through real deliveries.</p>
          </div>
          <ol className="process-steps">
            {steps.map(([t, d]) => (
              <li key={t}><strong>{t}</strong><span>{d}</span></li>
            ))}
          </ol>
          <p className="philosophy mt-2">&ldquo;Always have backup suppliers and vendors.&rdquo; — our biggest learning, and our promise to you.</p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>Let&apos;s plan something <em>memorable.</em></h2>
              <p>Tell us your occasion, headcount and budget. We&apos;ll do the rest.</p>
            </div>
            <div className="btn-row">
              <Link href="/enquire" className="btn btn--gold">Send an enquiry</Link>
              <Link href="/contact" className="btn btn--ghost-light">Contact us</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
