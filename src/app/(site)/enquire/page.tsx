import { PageHero } from "@/components/page-hero";
import { EnquiryForm } from "@/components/enquiry-form";
import { getCollections } from "@/lib/catalogue";
import { getSession } from "@/lib/auth";
import { OCCASIONS } from "@/lib/site";

export const metadata = {
  title: "Bulk Corporate Gift Enquiry & Quotation",
  description: "Tell us the occasion, number of gifts, budget and delivery date, and get options with a clear quotation for bulk corporate gifts.",
};
type SP = Promise<Record<string, string | undefined>>;

export default async function EnquirePage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [regions, { profile }] = await Promise.all([getCollections("regional"), getSession()]);
  const regionThemed = sp.kind === "region_themed";
  return (
    <>
      <PageHero
        eyebrow={regionThemed ? "Stories from India" : "Corporate & bulk gifting"}
        title={regionThemed ? <>Request a <em>region-themed</em> gift box</> : <>Tell us about your <em>gifting</em></>}
        lead="Share as much or as little as you know. Our team replies with curated options, a quotation and a realistic delivery plan."
      />
      <section className="section section--tight">
        <div className="container" style={{ maxWidth: 900 }}>
          <EnquiryForm
            regions={regions.map((r) => ({ slug: r.slug, name: r.name }))}
            defaults={{
              kind: regionThemed ? "region_themed" : "corporate",
              region: sp.region ?? "",
              occasion: OCCASIONS.includes(sp.occasion ?? "") ? sp.occasion! : "",
              contact_name: profile?.full_name ?? "",
              email: profile?.email ?? "",
            }}
          />
        </div>
      </section>
    </>
  );
}
