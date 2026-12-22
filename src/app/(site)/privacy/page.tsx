import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { site } from "@/lib/site";

export const metadata = {
  title: "Privacy Policy",
  description: "How ARV Gifting & Co collects, uses and protects your details and your gift recipients\u2019 details.",
};
const UPDATED = "22 December 2026";

export default function PrivacyPage() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Privacy Policy" lead={`How ${site.brand} collects, uses and protects your personal data. Last updated ${UPDATED}.`} />
      <section className="section section--tight">
        <div className="container legal">
          <p>
            {site.brand} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) provides corporate, event and wedding gifting in India. This policy explains what personal data we
            collect through this website and our services, why we collect it, and the choices you have. It is written to meet the Digital Personal Data
            Protection Act, 2023 (DPDP Act) and the Information Technology Act, 2000.
          </p>

          <h2>1. What we collect</h2>
          <ul>
            <li><strong>Account details</strong> — your name, email address and phone number when you create an account or sign in.</li>
            <li><strong>Enquiry details</strong> — your name, company, contact details and the information you share about your occasion, quantities, budget, delivery locations and dates.</li>
            <li><strong>Organisation details</strong> — company name, billing and delivery addresses and tax details such as GSTIN, if you set up an organisation for invoicing.</li>
            <li><strong>Recipient lists</strong> — names, phone numbers, delivery addresses and personal messages for the people receiving your gifts, when you upload a recipient spreadsheet.</li>
            <li><strong>Order details</strong> — quotations, orders, artwork and logos you upload, delivery records and our communications with you.</li>
            <li><strong>Gifting consultant</strong> — your request for access (company and what you&apos;re planning) and the briefs you type into our AI gifting consultant.</li>
            <li><strong>Technical data</strong> — basic information needed to run the site securely, such as sign-in cookies and server logs (IP address, browser type and pages requested).</li>
          </ul>

          <h2>2. How we use it</h2>
          <ul>
            <li>To reply to enquiries and prepare quotations.</li>
            <li>To source, personalise, pack and deliver your order, including sharing recipient names, addresses and phone numbers with courier partners.</li>
            <li>To send you order updates by email or WhatsApp, if you have chosen to receive them.</li>
            <li>To issue invoices and meet our tax and legal obligations.</li>
            <li>To keep the website secure and improve our service.</li>
          </ul>
          <p>We do not sell your personal data, and we do not use recipient data for marketing.</p>

          <h2>3. Recipient data</h2>
          <p>
            When you upload a recipient list, you confirm that you are entitled to share those details with us for delivering gifts. We use recipient data
            only to personalise and deliver that order. Recipient lists are kept only for the retention period shown when you upload them (180 days by
            default) and are then deleted.
          </p>

          <h2>4. Who we share it with</h2>
          <p>We share personal data only with service providers who help us run our business, and only as much as they need:</p>
          <ul>
            <li><strong>Hosting and database</strong> — Vercel (website hosting and anonymous page-view analytics) and Supabase (database, sign-in and file storage).</li>
            <li><strong>Couriers and logistics partners</strong> — recipient names, addresses and phone numbers, to deliver gifts.</li>
            <li><strong>Makers and suppliers</strong> — personalisation details such as names or messages to be printed or engraved; never your contact details unless needed.</li>
            <li><strong>Messaging</strong> — email and WhatsApp Business providers, to send updates you have asked for.</li>
            <li><strong>AI provider</strong> — Anthropic, to generate gift ideas from the brief you type into the AI consultant. Please do not include recipients&apos; personal details in that brief.</li>
          </ul>
          <p>Some of these providers may store data on servers outside India. We also disclose data where required by law.</p>

          <h2>5. Cookies and local storage</h2>
          <p>
            We use only the cookies needed to keep you signed in and to protect the site. Your gift box is saved in your own browser&apos;s local storage until you
            send it to us. We do not use advertising or tracking cookies. To understand which pages are useful, we use Vercel Web Analytics, which counts
            page views without cookies and without identifying you. We also count which parts of a page are clicked and how far down it is scrolled. These are kept
            only as daily totals, with no name, IP address or anything you type, and are deleted after 90 days. We don&apos;t count them if your browser sends a
            &ldquo;Do Not Track&rdquo; or Global Privacy Control signal.
          </p>

          <h2>6. How long we keep it</h2>
          <p>
            We keep account, enquiry and order records for as long as your account is active and as needed for tax, accounting and legal purposes (generally up to
            8 years for invoices). Recipient lists are deleted after their retention period, as described above.
          </p>

          <h2>7. Your rights</h2>
          <p>Under the DPDP Act you can:</p>
          <ul>
            <li>ask for a summary of the personal data we hold about you;</li>
            <li>ask us to correct, complete or update it;</li>
            <li>ask us to delete it, unless we must keep it by law;</li>
            <li>withdraw consent for anything that relies on consent, such as WhatsApp updates;</li>
            <li>nominate someone to exercise these rights on your behalf; and</li>
            <li>raise a grievance with us, and then with the Data Protection Board of India if it is not resolved.</li>
          </ul>
          <p>You can update your details and notification choices yourself from <Link href="/account">your account</Link>.</p>

          <h2>8. Security</h2>
          <p>
            Data is encrypted in transit, access is restricted to team members who need it, and files such as recipient lists and documents are kept in private
            storage. No system is completely secure, but we will tell you and the authorities without delay if a breach affects your data.
          </p>

          <h2>9. Children</h2>
          <p>Our services are meant for adults and businesses. We do not knowingly collect data from children under 18 except as gift recipients named by an adult customer.</p>

          <h2>10. Contact and grievances</h2>
          <p>
            For any privacy question, request or complaint, contact our grievance officer at {site.brand}
            {site.email && <> — <a href={`mailto:${site.email}`}>{site.email}</a></>}
            {site.phone && <> — <a href={`tel:${site.phone.replace(/\s/g, "")}`}>{site.phone}</a></>}
            {site.city && <>, {site.city}</>}. We aim to respond within 7 days and to resolve grievances within 30 days.
          </p>

          <h2>11. Changes</h2>
          <p>We may update this policy as our services change. The date at the top shows when it was last updated.</p>
        </div>
      </section>
    </>
  );
}
