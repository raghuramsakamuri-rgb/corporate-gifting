import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon for phones: the brand mark on maroon. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#5a1a2d" }}>
        <div style={{ width: 96, height: 96, border: "4px solid #e6c88a", transform: "rotate(45deg)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 30, height: 30, borderRadius: 15, background: "#c8963e" }} />
        </div>
      </div>
    ),
    size,
  );
}
