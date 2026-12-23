import type { MetadataRoute } from "next";
import { HOME_DESCRIPTION } from "@/lib/brand-facts";
import { site } from "@/lib/site";

/** Name and icon used when someone saves the site to their phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.brand,
    short_name: "ARV Gifting",
    description: HOME_DESCRIPTION,
    start_url: "/",
    display: "browser",
    background_color: "#ffffff",
    theme_color: "#111111",
    icons: [
      { src: "/icon.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
