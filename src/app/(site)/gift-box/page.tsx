import { PageHero } from "@/components/page-hero";
import { GiftBoxBuilder } from "@/components/gift-box-builder";
import { getPackagingOptions, getPersonalisationOptions } from "@/lib/catalogue";
import { getSession } from "@/lib/auth";

export const metadata = {
  title: "Build Your Own Corporate Gift Box",
  description: "Choose the gifts, packaging, colours and message, and build a custom corporate gift box online. We reply with a clear quotation.",
};

export default async function GiftBoxPage() {
  const [productOptions, packagingOptions, packaging, { user, profile }] = await Promise.all([
    getPersonalisationOptions("product"),
    getPersonalisationOptions("packaging"),
    getPackagingOptions(),
    getSession(),
  ]);
  return (
    <>
      <PageHero eyebrow="Custom gift-box builder" title={<>Build a box that <em>tells your story</em></>} lead="Choose the pieces, personalise them, pick packaging and brand colours, add story cards, then check a delivery estimate before you send it to us." />
      <section className="section section--tight">
        <div className="container">
          <GiftBoxBuilder
            productOptions={productOptions}
            packagingOptions={packagingOptions}
            packaging={packaging}
            signedIn={Boolean(user)}
            defaults={{ contact_name: profile?.full_name ?? "", email: profile?.email ?? "" }}
          />
        </div>
      </section>
    </>
  );
}
