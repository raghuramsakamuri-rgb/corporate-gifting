/**
 * Grounding & pricing — pure functions (unit-tested).
 * The model proposes; this code decides what is real. Unknown or unavailable
 * products are dropped, quantities are clamped, and every price is computed
 * from the catalogue rows, never from model text.
 */
import type { Brief, ConceptOutput } from "./schema";

export interface CandidateProduct {
  id: string;
  slug: string;
  name: string;
  price_inr: number | null;
  stock_status: string;
  min_order_qty: number;
  image_url: string | null;
}

export interface ValidatedLine {
  product_id: string;
  slug: string;
  name: string;
  image_url: string | null;
  qty_per_box: number;
  unit_price_inr: number | null;
  line_total_inr: number | null;
  reason: string;
}

export interface ValidatedConcept {
  title: string;
  concept_theme: string;
  summary: string;
  why_it_fits: string;
  storytelling_angle: string;
  packaging_suggestion: string;
  personalisation_ideas: string[];
  items: ValidatedLine[];
  price_per_box_inr: number | null;
  total_estimate_inr: number | null;
  recipient_count: number | null;
  budget_fit: "within" | "over" | "under" | "unknown";
  warnings: string[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function validateConcepts(output: ConceptOutput, candidates: CandidateProduct[], brief: Brief): ValidatedConcept[] {
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const recipients = brief.recipient_count ?? null;
  const perGift = brief.budget_per_gift ?? (brief.total_budget && recipients ? brief.total_budget / recipients : null);

  return output.concepts.slice(0, 3).flatMap((concept) => {
    const warnings: string[] = [];
    const seen = new Set<string>();
    const items: ValidatedLine[] = [];
    for (const item of concept.items) {
      const p = byId.get(item.product_id);
      if (!p) {
        warnings.push("A suggested product was removed because it is not in the current catalogue.");
        continue;
      }
      if (p.stock_status === "unavailable") {
        warnings.push(`${p.name} was removed because it is currently unavailable.`);
        continue;
      }
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      const qty = Math.min(20, Math.max(1, Math.round(item.qty_per_box || 1)));
      if (recipients && qty * recipients < p.min_order_qty) {
        warnings.push(`${p.name} has a minimum order of ${p.min_order_qty} units.`);
      }
      const unit = p.price_inr === null ? null : Number(p.price_inr);
      items.push({
        product_id: p.id,
        slug: p.slug,
        name: p.name,
        image_url: p.image_url,
        qty_per_box: qty,
        unit_price_inr: unit,
        line_total_inr: unit === null ? null : round2(unit * qty),
        reason: item.reason,
      });
    }
    if (!items.length) return [];

    const priced = items.every((i) => i.line_total_inr !== null);
    const perBox = priced ? round2(items.reduce((a, i) => a + (i.line_total_inr ?? 0), 0)) : null;
    if (!priced) warnings.push("Some items are priced on request, so the estimate is incomplete.");
    const total = perBox !== null && recipients ? round2(perBox * recipients) : null;
    let fit: ValidatedConcept["budget_fit"] = "unknown";
    if (perBox !== null && perGift) {
      fit = perBox > perGift * 1.0001 ? "over" : perBox < perGift * 0.6 ? "under" : "within";
    }
    if (fit === "over") warnings.push("This concept is above the per-gift budget before packaging and personalisation.");

    return [
      {
        title: concept.title,
        concept_theme: concept.theme,
        summary: concept.summary,
        why_it_fits: concept.why_it_fits,
        storytelling_angle: concept.storytelling_angle,
        packaging_suggestion: concept.packaging_suggestion,
        personalisation_ideas: concept.personalisation_ideas.slice(0, 6),
        items,
        price_per_box_inr: perBox,
        total_estimate_inr: total,
        recipient_count: recipients,
        budget_fit: fit,
        warnings: [...new Set(warnings)],
      },
    ];
  });
}
