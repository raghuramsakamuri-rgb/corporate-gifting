import Link from "next/link";
import { FaqList } from "@/components/faq-list";
import { PageHero } from "@/components/page-hero";
import { YearlyPlanForm } from "@/components/yearly-plan-form";
import { getSession } from "@/lib/auth";
import { CUSTOM_DATES, openFestivals, PLAN_YEAR } from "@/lib/festivals";
import { formatDate } from "@/lib/format";

export const metadata = {
  title: "Yearly Festival Gifting Plan for Companies",
  description: `Choose your festivals for ${PLAN_YEAR} once. We plan the gifts with you at the start of the year and deliver for each one, from Pongal and Holi to Diwali and Christmas.`,
  alternates: { canonical: "/yearly-plan" },
};

const steps = [
  ["Choose your festivals", "Tick the ones your company celebrates and add your own dates."],
  ["We plan the year together", "At the start of the year we agree the gifts, quantities and budget for each festival."],
  ["You approve each one", "Before every festival we confirm the final numbers and send a quotation."],
  ["We deliver, festival after festival", "Your gifts are packed and sent for each date in your plan."],
];

const faqs = [
  { q: "Do I pay for the whole year now?", a: "No. Sending your plan is free. You get a quotation to approve before each festival." },
  { q: "Can I change my plan during the year?", a: "Yes. Tell us before the order for that festival is confirmed, and we'll change the gift or quantity, skip it or add another." },
  { q: "Can each festival have a different gift?", a: "Yes. We suggest a gift for each festival, and you decide." },
  { q: "Can I join partway through the year?", a: "Yes. You'll see the festivals that are still to come and can start from there." },
];

export default async function YearlyPlanPage() {
  const { profile } = await getSession();
  const options = openFestivals().map((f) => ({ slug: f.slug, name: f.name, when: `${f.approx ? "Around " : ""}${formatDate(f.date)}` }));
  return (
    <>
      <PageHero
        eyebrow={`Yearly gifting plan ${PLAN_YEAR}`}
        title={<>One plan. <em>Every festival.</em></>}
        lead="Choose your festivals once. We plan the gifts with you at the start of the year, then deliver for each one."
      >
        <div className="btn-row"><a href="#plan" className="btn btn--gold">Choose my festivals</a></div>
      </PageHero>
      <section className="section section--tight">
        <div className="container">
          <ol className="plan-steps">
            {steps.map(([title, body]) => <li key={title}><strong>{title}</strong><span>{body}</span></li>)}
          </ol>
        </div>
      </section>
      <section id="plan" className="section section--tight section--paper" style={{ scrollMarginTop: "var(--header-h, 80px)" }}>
        <div className="container" style={{ maxWidth: 960 }}>
          <h2>Build your {PLAN_YEAR} plan</h2>
          {options.length
            ? <YearlyPlanForm options={options} ownRows={CUSTOM_DATES} defaults={{ contact_name: profile?.full_name ?? "", email: profile?.email ?? "" }} />
            : <div className="empty-state">We&apos;re adding next year&apos;s festival dates. <Link href="/enquire">Tell us what you&apos;re planning</Link>.</div>}
        </div>
      </section>
      <section className="section section--tight">
        <div className="container" style={{ maxWidth: 960 }}><h2>Questions</h2><FaqList items={faqs} /></div>
      </section>
    </>
  );
}
