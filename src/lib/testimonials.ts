/** Client testimonials shown on the home page.
 *
 *  The entries marked `sample: true` are placeholders written for the MVP —
 *  they are not real clients. While any sample is shown, the section carries a
 *  visible "sample" note so visitors are not misled. Replace them with real
 *  client feedback (with permission) and set `sample: false`, or delete them. */
export interface Testimonial {
  quote: string;
  name: string;
  role: string;
  occasion: string;
  sample: boolean;
}

export const testimonials: Testimonial[] = [
  {
    quote: "We needed 300 Diwali boxes across four cities in under three weeks. Every box arrived on the date we were promised, and the tracking page meant I never had to chase anyone.",
    name: "Priya S.",
    role: "HR Lead, IT services company",
    occasion: "Festive employee gifting",
    sample: true,
  },
  {
    quote: "The story cards were the part our clients talked about. It felt like we were giving something with a history, not just another hamper.",
    name: "Arjun M.",
    role: "Founder, design studio",
    occasion: "Client appreciation",
    sample: true,
  },
  {
    quote: "They helped us build welcome kits for our new joiners in our brand colours, and the quality was the same in the first box and the hundredth.",
    name: "Neha R.",
    role: "People & Culture Manager, fintech startup",
    occasion: "Employee onboarding",
    sample: true,
  },
  {
    quote: "From the guest hampers to the return gifts, everything was personalised with names and handed over on time. One less thing to worry about at the wedding.",
    name: "Kavya & Rohan",
    role: "Wedding, Bengaluru",
    occasion: "Wedding guest gifting",
    sample: true,
  },
  {
    quote: "Delegate kits for our conference were packed, labelled by name and delivered to the venue the evening before. Exactly what we asked for.",
    name: "Vikram T.",
    role: "Events Head, manufacturing firm",
    occasion: "Conference kits",
    sample: true,
  },
  {
    quote: "Clear quotation, honest delivery dates and a team that actually picks up the phone. We have already planned our next order.",
    name: "Sneha K.",
    role: "Admin Manager, consulting firm",
    occasion: "Leadership gifting",
    sample: true,
  },
];
