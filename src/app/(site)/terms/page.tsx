import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { site } from "@/lib/site";

export const metadata = {
  title: "Terms & Conditions",
  description: "The terms for ordering gifts from ARV Gifting & Co: quotations, payment, personalisation, delivery and replacements.",
};
const UPDATED = "21 December 2026";

export default function TermsPage() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Terms & Conditions" lead={`The terms that apply when you use this website or order from ${site.brand}. Last updated ${UPDATED}.`} />
      <section className="section section--tight">
        <div className="container legal">
          <p>
            These terms apply to your use of this website and to every order placed with {site.brand} (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By sending an enquiry,
            accepting a quotation or placing an order, you agree to them. Where your quotation says something different, the quotation applies.
          </p>

          <h2>1. Enquiries and quotations</h2>
          <ul>
            <li>Products, photos and prices on this website are for guidance. Photos are illustrative; handmade and natural products vary slightly from piece to piece.</li>
            <li>Every order is quoted individually. A quotation is valid for the period stated on it and is subject to stock and maker availability.</li>
            <li>Prices on the website are before GST. GST and delivery charges are shown on your quotation and invoice.</li>
            <li>Gift ideas from our AI gifting consultant are suggestions only and are reviewed by our team before any quotation.</li>
          </ul>

          <h2>2. Confirming an order</h2>
          <p>
            An order is confirmed when you accept our quotation in writing (including by email, WhatsApp or through your account) and make any advance payment the
            quotation asks for. We begin sourcing and personalisation only after confirmation.
          </p>

          <h2>3. Payment</h2>
          <p>
            Payment terms, including any advance and the balance due date, are set out in your quotation. We may pause work or dispatch if a payment is overdue.
          </p>

          <h2>4. Personalisation and artwork</h2>
          <ul>
            <li>You are responsible for the accuracy of names, messages, logos and recipient details you give us. Please check proofs carefully before approving them.</li>
            <li>You confirm that you own, or have permission to use, any logo, artwork or trademark you ask us to print, engrave or embroider.</li>
            <li>Colours on screen and in print can differ slightly; we will match brand colours as closely as the material allows.</li>
          </ul>

          <h2>5. Changes and cancellations</h2>
          <ul>
            <li>You may change quantities, contents or delivery details before sourcing begins. Later changes may affect the price and delivery date.</li>
            <li>Once personalisation or production has started, personalised and custom-made items cannot be cancelled or refunded.</li>
            <li>If you cancel after confirmation, you pay for work already done and materials already bought for your order; any balance of your advance is refunded.</li>
          </ul>

          <h2>6. Delivery</h2>
          <ul>
            <li>Delivery dates on the website and in quotations are estimates unless we have expressly confirmed a delivery commitment for your order.</li>
            <li>A committed date is made only after we have checked stock, production time and courier timelines. If we miss it for a reason within our control, we will work with you on a fair remedy, which may include a partial refund of delivery charges.</li>
            <li>We are not responsible for delays caused by incorrect or incomplete addresses, recipients being unavailable, or events outside our reasonable control such as strikes, severe weather or courier network disruption.</li>
          </ul>

          <h2>7. Damage, shortages and quality</h2>
          <p>
            Please report any damaged, missing or incorrect item within 48 hours of delivery, with photos of the item and its packaging. After checking, we will
            replace the item, send the missing quantity or agree a fair refund for the affected items.
          </p>

          <h2>8. Food items</h2>
          <p>
            Hampers may contain dry fruits, nuts, sweets and other food items. Ingredients and best-before dates are on the packaging where applicable. Please let
            us know about allergy or dietary requirements before you confirm your order.
          </p>

          <h2>9. Our liability</h2>
          <p>
            To the extent the law allows, our total liability for any order is limited to the amount you paid for that order, and we are not liable for indirect
            or consequential losses. Nothing in these terms limits rights you have under the Consumer Protection Act, 2019.
          </p>

          <h2>10. Your account</h2>
          <p>
            Keep your sign-in details secure; you are responsible for activity on your account. We may suspend accounts used for fraud or misuse of the website.
            Our use of your personal data is explained in our <Link href="/privacy">Privacy Policy</Link>.
          </p>

          <h2>11. Website content</h2>
          <p>
            Text, design and our own photographs on this website belong to {site.brand} or are used under licence. Maker stories are shared with the makers&apos;
            permission. Please don&apos;t copy them without asking.
          </p>

          <h2>12. Governing law</h2>
          <p>
            These terms are governed by the laws of India. Disputes will first be discussed in good faith; if unresolved, they fall under the jurisdiction of the
            courts in Bengaluru, Karnataka.
          </p>

          <h2>13. Contact</h2>
          <p>
            Questions about these terms? <Link href="/contact">Contact us</Link>
            {site.phone && <> on <a href={`tel:${site.phone.replace(/\s/g, "")}`}>{site.phone}</a></>}.
          </p>
        </div>
      </section>
    </>
  );
}
