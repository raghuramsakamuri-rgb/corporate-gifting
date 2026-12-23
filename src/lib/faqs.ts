import { ABOUT_LINE } from "./brand-facts";

/** Frequently asked questions, shown on /faq (all) and /contact (the first few). */
export interface Faq { q: string; a: string }
export interface FaqGroup { title: string; items: Faq[] }

export const faqGroups: FaqGroup[] = [
  {
    title: "Ordering",
    items: [
      {
        q: "Do you handle bulk corporate orders?",
        a: "Yes. We began with smaller orders and now handle large corporate gifting orders, including single orders of more than 100 boxes, with the same quality check on every box.",
      },
      {
        q: "Is there a minimum order quantity?",
        a: "Most of our gifts have no fixed minimum. Where a piece does have one (usually custom-made items), the minimum is shown on its product page and in your quotation.",
      },
      {
        q: "Can you create a completely custom hamper?",
        a: "Yes. Our Bespoke Hamper is built entirely around your occasion, recipients and budget. You can also build your own box online and send it to us for a quote.",
      },
      {
        q: "How far in advance should we order?",
        a: "The earlier the better, especially before Diwali and the festive season, when demand peaks. Share your required date in the enquiry and we'll tell you honestly what's possible before you commit.",
      },
    ],
  },
  {
    title: "Pricing & payment",
    items: [
      {
        q: "How is pricing decided?",
        a: "Every order is quoted individually based on quantity, contents, packaging and branding, so you only pay for what you need. Share your budget per box and we'll design within it.",
      },
      {
        q: "Are prices inclusive of GST?",
        a: "Prices shown on the website are before GST. GST and delivery charges are shown separately on your quotation and invoice.",
      },
      {
        q: "What are the payment terms?",
        a: "Payment terms, including any advance, are set out in your quotation and confirmed before we start sourcing.",
      },
    ],
  },
  {
    title: "Personalisation",
    items: [
      {
        q: "Can you add our company logo and message?",
        a: "Absolutely. We offer branded boxes, printed sleeves, stickers and tags, message cards, inserts and ribbons in your brand colours, as well as engraving, printing or embroidery on many products.",
      },
      {
        q: "Can each recipient get their own name or message?",
        a: "Yes. Upload your recipient list as a spreadsheet from your account and we can personalise each box with a name or message, and ship directly to each recipient.",
      },
      {
        q: "What are story cards?",
        a: "Story cards are printed cards inside the box that tell the story of each piece: where it comes from, the craft behind it and the people who made it.",
      },
    ],
  },
  {
    title: "Delivery & tracking",
    items: [
      {
        q: "Do you deliver across India?",
        a: "Yes. We dispatch from Bengaluru and deliver across India, either to one office address or directly to each recipient's home.",
      },
      {
        q: "How do I track my order?",
        a: "Sign in to your account to see every stage of your order — sourcing, quality check, personalisation, packaging and dispatch — along with photos and courier tracking once shipped.",
      },
      {
        q: "How do you make sure everything arrives in perfect condition?",
        a: "We verify quantities and quality before accepting stock and again before packing, choose packaging with transport in mind, and keep backup suppliers for critical items so timelines are protected.",
      },
      {
        q: "What if something arrives damaged?",
        a: "Tell us within 48 hours of delivery with a photo of the item and packaging, and we'll arrange a replacement or a fair resolution.",
      },
    ],
  },
  {
    title: "About us",
    items: [
      { q: "What is ARV Gifting & Co?", a: ABOUT_LINE },
      {
        q: "Do you have a shop I can visit?",
        a: "We don't have a walk-in shop. You can see every gift online, and in Bengaluru we come to you. Call, message us on WhatsApp or send an enquiry to arrange it.",
      },
    ],
  },
];
