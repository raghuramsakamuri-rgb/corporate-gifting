import { Suspense } from "react";
import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import "./globals.css";
import { env, isSupabaseConfigured } from "@/lib/env";
import { site } from "@/lib/site";
import { brandGraph, HOME_DESCRIPTION, HOME_TITLE } from "@/lib/brand-facts";
import { SetupRequired } from "@/components/setup-required";
import { SiteAnalytics } from "@/components/site-analytics";
import { NavProgress } from "@/components/nav-progress";
import { JsonLd } from "@/components/json-ld";

const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });

// Every page depends on the signed-in session, live stock or runtime
// configuration, so render per request rather than at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  applicationName: site.brand,
  // Each page names its own clean address (no filters or tracking), so Google never sees duplicates.
  alternates: { canonical: "./" },
  openGraph: { siteName: site.brand, type: "website", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  title: { default: HOME_TITLE, template: "%s · ARV Gifting & Co" },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : undefined,
  description: HOME_DESCRIPTION,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={instrument.variable}>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <JsonLd data={brandGraph()} />
        <Suspense fallback={null}><NavProgress /></Suspense>
        {isSupabaseConfigured() ? children : <SetupRequired />}
        <SiteAnalytics />
      </body>
    </html>
  );
}
