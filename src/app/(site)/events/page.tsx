import { PageHero } from "@/components/page-hero";
import { EventEnquiryForm } from "@/components/event-form";

export const metadata = {
  title: "Event & Conference Gifts",
  description: "Delegate kits, speaker gifts and custom souvenirs for conferences and corporate events, delivered across India.",
};

const types = [
  { value: "conference_welcome_kits", label: "Conference welcome kits", text: "Arrive-and-belong kits for every attendee, packed and labelled by delegate." },
  { value: "speaker_gifts", label: "Speaker gifts", text: "Considered thank-yous for speakers and panellists, personalised with a name or message." },
  { value: "delegate_kits", label: "Delegate kits", text: "Useful, branded essentials for multi-day events." },
  { value: "event_merchandise", label: "Event merchandise", text: "Merch people actually keep, made in small or large runs." },
  { value: "brand_activation_gifts", label: "Brand activation gifts", text: "Interactive, shareable gifts that bring your brand to life on the floor." },
  { value: "custom_event_souvenirs", label: "Custom event souvenirs", text: "Keepsakes designed around your event's place and theme." },
];

export default function EventsPage() {
  return (
    <>
      <PageHero eyebrow="Events & conferences" title={<>Gifting for <em>gatherings</em> that matter</>} lead="From 50 delegates to 5,000, we plan kits around your event, venue logistics and timeline — with multi-location delivery and live tracking." />
      <section className="section section--tight">
        <div className="container">
          <div className="grid grid--3">
            {types.map((t) => <div key={t.value} className="feature"><h3>{t.label}</h3><p>{t.text}</p></div>)}
          </div>
        </div>
      </section>
      <section className="section section--paper section--tight">
        <div className="container two-col">
          <EventEnquiryForm kind="event" giftingTypes={types} />
          <aside className="stack">
            <div className="card"><p className="card__title">How event gifting works</p>
              <ol className="small mb-0"><li>Share your event details and deadline.</li><li>We propose kits and a quotation.</li><li>We commit to a delivery date only after checking it with our suppliers and couriers.</li><li>Track sourcing, packing and dispatch to each venue live.</li></ol>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
