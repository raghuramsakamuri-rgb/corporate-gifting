"use client";
import { Analytics } from "@vercel/analytics/next";

/** Page counts, leaving out private join links so they never reach the analytics. */
export function SiteAnalytics() {
  return <Analytics beforeSend={(e) => (new URL(e.url, window.location.origin).pathname.startsWith("/join") ? null : e)} />;
}
