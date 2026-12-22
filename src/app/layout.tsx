import { Suspense } from "react";
import type { Metadata } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";
import { env, isSupabaseConfigured } from "@/lib/env";
import { site } from "@/lib/site";
import { SetupRequired } from "@/components/setup-required";
import { SiteAnalytics } from "@/components/site-analytics";
import { NavProgress } from "@/components/nav-progress";
import { JsonLd } from "@/components/json-ld";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", style: ["normal", "italic"], axes: ["opsz"] });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });

// Every page depends on the signed-in session, live stock or runtime
// configuration, so render per request rather than at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  // Each page names its own clean address (no filters or tracking), so Google never sees duplicates.
  alternates: { canonical: "./" },
  openGraph: { siteName: site.brand, type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  title: { default: "Corporate Gifts & Gift Hampers in Bengaluru · ARV Gifting & Co", template: "%s · ARV Gifting & Co" },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : undefined,
  description:
    "Corporate gifts, festive hampers and wedding return gifts from Bengaluru, personalised with your branding and delivered across India. Get a quotation from ARV Gifting & Co.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${fraunces.variable} ${manrope.variable}`}>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: site.brand,
          url: env.siteUrl,
          logo: `${env.siteUrl}/apple-icon`,
          slogan: site.tagline,
          ...(site.phone ? { telephone: site.phone } : {}),
          ...(site.email ? { email: site.email } : {}),
          ...(site.city ? { address: { "@type": "PostalAddress", addressLocality: site.city.split(",")[0].trim(), addressRegion: site.city.split(",")[1]?.trim(), addressCountry: "IN" } } : {}),
          areaServed: "IN",
        }} />
        <Suspense fallback={null}><NavProgress /></Suspense>
        {isSupabaseConfigured() ? children : <SetupRequired />}
        <SiteAnalytics />
      </body>
    </html>
  );
}
