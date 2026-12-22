"use client";
/* eslint-disable @next/next/no-img-element */
import { photo } from "@/lib/photo";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setConceptSaved } from "@/app/actions/consultant";
import { writeBox } from "./box-store";
import { EnquiryForm } from "./enquiry-form";
import { EstimateView } from "./estimate-view";
import { formatINR, humanise } from "@/lib/format";
import type { ValidatedLine } from "@/lib/ai/validate";
import type { EstimateResult } from "@/lib/fulfilment/estimate";

export interface ConceptRow {
  id: string;
  title: string;
  concept_theme: string | null;
  summary: string | null;
  why_it_fits: string | null;
  storytelling_angle: string | null;
  packaging_suggestion: string | null;
  personalisation_ideas: string[];
  items: ValidatedLine[];
  price_per_box_inr: number | null;
  total_estimate_inr: number | null;
  recipient_count: number | null;
  budget_fit: string | null;
  feasibility: EstimateResult | null;
  warnings: string[];
  is_saved: boolean;
  review_status: string;
  enquiry_id: string | null;
}

export function ConceptCard({ c, enquiryDefaults }: { c: ConceptRow; enquiryDefaults: Record<string, string> }) {
  const router = useRouter();
  const [saved, setSaved] = useState(c.is_saved);
  const [showEnquiry, setShowEnquiry] = useState(false);
  const [pending, start] = useTransition();

  function openInBuilder() {
    writeBox({
      name: c.title,
      quantity: c.recipient_count ?? 50,
      packagingOptionId: null,
      brandColours: [],
      packaging: [],
      greetingMessage: "",
      aiRecommendationId: c.id,
      lines: c.items.map((i) => ({
        productId: i.product_id, slug: i.slug, name: i.name, priceInr: i.unit_price_inr, imageUrl: i.image_url,
        qtyPerBox: i.qty_per_box, storyCard: false, storyCardAvailable: false, storyCardPriceInr: null, personalisation: [],
      })),
    });
    router.push("/gift-box");
  }

  return (
    <article className="concept">
      <div className="concept__head">
        <div className="row row--between">
          <span className="eyebrow mb-0">{humanise(c.concept_theme ?? "concept")}</span>
          <div className="row" style={{ "--gap": "0.35rem" } as React.CSSProperties}>
            {c.budget_fit === "within" && <span className="badge badge--success">Within budget</span>}
            {c.budget_fit === "over" && <span className="badge badge--warning">Over budget</span>}
            {c.review_status === "approved" && <span className="badge badge--dark">Reviewed by ARV Gifting & Co</span>}
          </div>
        </div>
        <h3>{c.title}</h3>
        {c.summary && <p className="mb-0">{c.summary}</p>}
      </div>
      <div className="concept__body">
        <div className="concept__items">
          {c.items.map((i) => (
            <div key={i.product_id} className="concept__item">
              {i.image_url ? <img src={photo(i.image_url, 160, "product")} alt="" /> : <span className="thumb" />}
              <div>
                <Link href={`/products/${i.slug}`}><strong>{i.name}</strong></Link>{i.qty_per_box > 1 ? ` × ${i.qty_per_box}` : ""}
                <div className="small muted">{i.reason}</div>
              </div>
              <span className="small nowrap">{formatINR(i.line_total_inr)}</span>
            </div>
          ))}
        </div>
        <div className="concept__price">
          <div><strong>{formatINR(c.price_per_box_inr)}</strong><span>per box (products)</span></div>
          {c.total_estimate_inr !== null && <div><strong>{formatINR(c.total_estimate_inr)}</strong><span>for {c.recipient_count} recipients</span></div>}
        </div>
        <p className="tiny muted mb-0">Prices come from our live catalogue, before packaging, personalisation, GST and delivery. Your quotation confirms the final figures.</p>
        <dl className="facts">
          {c.why_it_fits && (<><dt>Why it fits</dt><dd>{c.why_it_fits}</dd></>)}
          {c.storytelling_angle && (<><dt>The story</dt><dd>{c.storytelling_angle}</dd></>)}
          {c.packaging_suggestion && (<><dt>Packaging</dt><dd>{c.packaging_suggestion}</dd></>)}
          {c.personalisation_ideas.length > 0 && (<><dt>Personalisation</dt><dd>{c.personalisation_ideas.join(" · ")}</dd></>)}
        </dl>
        {c.feasibility && (
          <div>
            <p className="card__title mb-0">Fulfilment feasibility</p>
            <EstimateView result={c.feasibility} />
          </div>
        )}
        {c.warnings.length > 0 && <ul className="small" style={{ color: "var(--warning)" }}>{c.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
        <div className="row">
          <button type="button" className="btn btn--outline btn--sm" disabled={pending} onClick={() => start(async () => { const r = await setConceptSaved(c.id, !saved); if (r.ok) setSaved(!saved); })}>
            {saved ? "★ Saved" : "☆ Save concept"}
          </button>
          <button type="button" className="btn btn--outline btn--sm" onClick={openInBuilder}>Customise in box builder</button>
          {c.enquiry_id ? (
            <span className="badge badge--success">Sent for quotation</span>
          ) : (
            <button type="button" className="btn btn--sm" onClick={() => setShowEnquiry((v) => !v)}>Request a quotation</button>
          )}
        </div>
        {showEnquiry && <EnquiryForm defaults={{ ...enquiryDefaults, kind: "ai_concept", ai_recommendation_id: c.id, message: `AI concept: ${c.title}` }} />}
      </div>
    </article>
  );
}
