import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages are rendered per request: almost every page reads the signed-in
  // session or live stock/order data. Cache Components stays off until pages
  // are split into cached shells + Suspense boundaries (see README).
  cacheComponents: false,
  // Development only: a second address for testing signed out beside a signed-in localhost.
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    // Photos and documents upload straight from the browser to Supabase
    // Storage; only recipient spreadsheets (max 4 MB) pass through actions.
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default nextConfig;
