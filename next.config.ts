import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages are rendered per request: almost every page reads the signed-in
  // session or live stock/order data. Cache Components stays off until pages
  // are split into cached shells + Suspense boundaries (see README).
  cacheComponents: false,
  experimental: {
    // Evidence photos, proof of delivery, vendor documents and recipient spreadsheets
    // are uploaded through Server Actions; each file is also capped at 10 MB in code.
    serverActions: { bodySizeLimit: "25mb" },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default nextConfig;
