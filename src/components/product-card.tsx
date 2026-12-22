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
        {p.image_url ? <img src={photo(p.image_url, 700, "product")} alt={p.image_alt ?? p.name} loading="lazy" /> : <div className="placeholder-art">ARV</div>}
      </div>
      <div className="product-card__body">
        {story && <span className="product-card__story">{story}</span>}
        <h3>{p.name}</h3>
        {p.short_description && <p className="small muted mb-0">{p.short_description}</p>}
        <div className="row" style={{ "--gap": "0.35rem" } as React.CSSProperties}>
          {p.handmade && <span className="badge">Handmade</span>}
          {p.women_led_source && <span className="badge">Women-led enterprise</span>}
          {p.supports_team_interaction && <span className="badge badge--info">Team activity</span>}
          {p.stock_status === "limited" && <span className="badge badge--warning">Limited</span>}
        </div>
      </div>
      <div className="product-card__foot">
        <span className="price">{formatINR(p.price_inr)}</span>
        <span className="muted tiny">{p.maker_name ? `by ${p.maker_name}` : p.category_name}</span>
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
