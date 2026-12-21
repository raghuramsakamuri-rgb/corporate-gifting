import type { Metadata } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";
import { env, isSupabaseConfigured } from "@/lib/env";
import { site } from "@/lib/site";
import { SetupRequired } from "@/components/setup-required";
import { Analytics } from "@vercel/analytics/next";
import { JsonLd } from "@/components/json-ld";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", style: ["normal", "italic"], axes: ["opsz"] });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });

// Every page depends on the signed-in session, live stock or runtime
// configuration, so render per request rather than at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  openGraph: { siteName: site.brand, type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  title: { default: "ARV Gifting & Co — Gifting with a story", template: "%s · ARV Gifting & Co" },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : undefined,
  description:
    "Premium corporate, event and wedding gifting from India: artisan-made collections, creative experiences, an AI gifting consultant and transparent fulfilment.",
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
        {isSupabaseConfigured() ? children : <SetupRequired />}
        <Analytics />
      </body>
    </html>
  );
}
