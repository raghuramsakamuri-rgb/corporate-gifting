import QRCode from "qrcode";
import { env } from "@/lib/env";

export interface StoryCardData {
  heading: string;
  maker_name: string | null;
  region: string | null;
  short_story: string;
  craft_description: string | null;
  include_qr: boolean;
}

/** Preview of the printed story card that travels in the gift box. */
export async function StoryCardPreview({ card, makerSlug }: { card: StoryCardData; makerSlug?: string | null }) {
  const qrTarget = card.include_qr && makerSlug ? `${env.siteUrl}/makers/${makerSlug}` : null;
  const qr = qrTarget ? await QRCode.toString(qrTarget, { type: "svg", margin: 0, color: { dark: "#08454f", light: "#ffffff" } }) : null;
  return (
    <figure className="story-card" aria-label="Story card preview">
      <span className="story-card__eyebrow">The story behind your gift</span>
      <h3>{card.heading}</h3>
      <span className="story-card__meta">{[card.maker_name && `Made by ${card.maker_name}`, card.region].filter(Boolean).join(" · ")}</span>
      <p className="story-card__story">{card.short_story}</p>
      {card.craft_description && <p className="story-card__craft">{card.craft_description}</p>}
      <div className="story-card__foot">
        <span className="story-card__brand">ARV Gifting & Co</span>
        {qr && (
          <span className="row" style={{ "--gap": "0.5rem" } as React.CSSProperties}>
            <span className="tiny muted" style={{ maxWidth: "11ch", textAlign: "right" }}>Meet the maker</span>
            <span className="story-card__qr" dangerouslySetInnerHTML={{ __html: qr }} />
          </span>
        )}
      </div>
    </figure>
  );
}
