/* eslint-disable @next/next/no-img-element */
import { photo } from "@/lib/photo";
import Link from "next/link";
import type { CatalogueProduct } from "@/lib/types";
import { formatINR } from "@/lib/format";

export function ProductCard({ p }: { p: CatalogueProduct }) {
  const story = [p.craft_tradition, p.region_name ?? p.origin_state].filter(Boolean).join(" · ");
  return (
    <Link href={`/products/${p.slug}`} className="product-card">
      <div className="product-card__media">
        {p.image_url ? <img src={photo(p.image_url, 700, "square")} alt={p.image_alt ?? p.name} loading="lazy" /> : <div className="placeholder-art">ARV</div>}
      </div>
      <div className="product-card__body">
        {story && <span className="product-card__story">{story}</span>}
        <h3>{p.name}</h3>
        <span className="price">{formatINR(p.price_inr)}</span>
        {(p.handmade || p.women_led_source || p.supports_team_interaction || p.stock_status === "limited") && (
          <div className="row" style={{ "--gap": "0.35rem", justifyContent: "center" } as React.CSSProperties}>
            {p.handmade && <span className="badge">Handmade</span>}
            {p.women_led_source && <span className="badge">Women-led enterprise</span>}
            {p.supports_team_interaction && <span className="badge badge--info">Team activity</span>}
            {p.stock_status === "limited" && <span className="badge badge--warning">Limited</span>}
          </div>
        )}
        <span className="product-card__cta">View gift</span>
      </div>
    </Link>
  );
}

export function ProductGrid({ products, empty, swipe }: { products: CatalogueProduct[]; empty?: React.ReactNode; /** On phones, a sideways row instead of a long column. */ swipe?: boolean }) {
  if (!products.length) return <div className="empty-state">{empty ?? "No products here yet."}</div>;
  return (
    <div className={`product-grid ${swipe ? "swipe" : ""}`}>
      {products.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  );
}
