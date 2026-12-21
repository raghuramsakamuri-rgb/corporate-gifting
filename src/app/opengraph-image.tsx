import { ImageResponse } from "next/og";
import { site } from "@/lib/site";

export const alt = `${site.brand} — ${site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview card shown when the site is shared on WhatsApp, LinkedIn, Slack and so on. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#fbf7f0", color: "#3d1220" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 72, height: 72, borderRadius: 18, background: "#5a1a2d", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 34, height: 34, border: "3px solid #e6c88a", transform: "rotate(45deg)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 12, height: 12, borderRadius: 6, background: "#c8963e" }} />
            </div>
          </div>
          <div style={{ fontSize: 44, fontWeight: 700 }}>{site.brand}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>{site.tagline}</div>
          <div style={{ fontSize: 30, color: "#a8772a" }}>Corporate · Events · Weddings — gifts made with India&apos;s makers</div>
        </div>
      </div>
    ),
    size,
  );
}
