import { EventEnquiryForm } from "@/components/event-form";

export const metadata = {
  title: "Wedding Return Gifts & Welcome Hampers",
  description: "Wedding return gifts, welcome hampers and guest kits, personalised for your celebration by a Bengaluru gifting company.",
};

const types = [
  { value: "wedding_welcome_hampers", label: "Wedding welcome hampers", text: "A warm welcome waiting in every guest's room." },
  { value: "guest_welcome_kits", label: "Guest welcome kits", text: "Itineraries, essentials and a little something local." },
  { value: "bridesmaid_groomsmen_gifts", label: "Bridesmaid & groomsmen gifts", text: "Personal, keepable thank-yous for your people." },
  { value: "return_gifts", label: "Wedding return gifts", text: "Return gifts with a story your guests will remember." },
  { value: "destination_wedding_hampers", label: "Destination wedding hampers", text: "Hampers that celebrate the place you've chosen." },
  { value: "personalised_guest_gifts", label: "Personalised guest gifts", text: "Names, monograms and messages, guest by guest." },
  { value: "festive_celebration_boxes", label: "Festive & celebration boxes", text: "Premium boxes for every function and festivity." },
];

export default function WeddingsPage() {
  return (
    <section>
      <section className="hero section--pattern" style={{ background: "linear-gradient(180deg, var(--gold-100), var(--ivory))" }}>
        <div className="container" style={{ maxWidth: 860, textAlign: "center" }}>
          <p className="eyebrow">Weddings & celebrations</p>
          <h1>Gifts as <em>personal</em> as the celebration</h1>
          <p className="lead" style={{ margin: "0 auto 2rem" }}>Welcome hampers, guest kits and return gifts made with India&apos;s makers — personalised for every guest and delivered to every venue on time.</p>
        </div>
      </section>
      <section className="section section--tight">
        <div className="container grid grid--3">
          {types.map((t) => <div key={t.value} className="feature"><h3>{t.label}</h3><p>{t.text}</p></div>)}
        </div>
      </section>
      <section className="section section--paper section--tight">
        <div className="container" style={{ maxWidth: 920 }}>
          <div className="section-head"><h2>Tell us about your celebration</h2><p className="lead">Multiple hotels or cities? Add each delivery location — we&apos;ll plan the logistics.</p></div>
          <EventEnquiryForm kind="wedding" giftingTypes={types} />
        </div>
      </section>
    </section>
  );
}
