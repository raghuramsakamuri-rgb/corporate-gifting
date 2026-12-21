import { test } from "node:test";
import assert from "node:assert/strict";
import { addWorkingDays, estimateDelivery, type EstimatorLine } from "../src/lib/fulfilment/estimate";
import { validateConcepts, type CandidateProduct } from "../src/lib/ai/validate";
import { validateRecipientRows } from "../src/lib/recipients";
import { BriefSchema } from "../src/lib/ai/schema";

// ---------------------------------------------------------------- estimator
const monday = new Date("2027-01-04T00:00:00Z");
const line = (over: Partial<EstimatorLine> = {}): EstimatorLine => ({
  productId: "p1", name: "Puzzle", unitsNeeded: 500, stockStatus: "made_to_order", availableQty: null,
  productionLeadDays: null, sources: [{ leadDays: 7, capacityPerWeek: 300, minOrderQty: 50, active: true }], ...over,
});
const lanes = [{ origin_city: "Bengaluru", destination_state: "Karnataka", destination_city: null, min_days: 1, max_days: 2 }];

test("working days skip Sundays", () => {
  const sat = new Date("2027-01-09T00:00:00Z");
  assert.equal(addWorkingDays(sat, 1, [1, 2, 3, 4, 5, 6]).toISOString().slice(0, 10), "2027-01-11");
});

test("estimate adds sourcing (with capacity), QC, packing, dispatch and transit", () => {
  const r = estimateDelivery({
    start: monday, boxes: 500, lines: [line()], personalisationLeadDays: [2], personalisedUnits: 500,
    destinations: [{ state: "Karnataka", city: "Bengaluru" }], dispatchCity: "Bengaluru", lanes,
  });
  assert.equal(r.status, "estimable");
  // 7 lead + 1 extra production week (6) = 13; QC 1; personalisation max(1,2,3)=3; packing 4; final QC 1; dispatch 1; transit 2
  assert.equal(r.totalWorkingDays, 13 + 1 + 3 + 4 + 1 + 1 + 2);
  assert.match(r.disclaimer, /not a delivery commitment/);
});

test("in-stock products skip vendor lead time", () => {
  const r = estimateDelivery({
    start: monday, boxes: 10, lines: [line({ stockStatus: "in_stock", availableQty: 100, unitsNeeded: 10 })], personalisationLeadDays: [], personalisedUnits: 0,
    destinations: [{ state: "Karnataka" }], dispatchCity: "Bengaluru", lanes,
  });
  assert.equal(r.stages.find((s) => s.code === "procurement")?.workingDays, 1);
});

test("missing transit lane or lead time gives insufficient data, never a guess", () => {
  const r = estimateDelivery({
    start: monday, boxes: 10, lines: [line({ sources: [] })], personalisationLeadDays: [], personalisedUnits: 0,
    destinations: [{ state: "Assam", city: "Guwahati" }], dispatchCity: "Bengaluru", lanes,
  });
  assert.equal(r.status, "insufficient_data");
  assert.equal(r.earliestDelivery, null);
  assert.ok(r.missing.some((m) => m.includes("Lead time")));
  assert.ok(r.missing.some((m) => m.includes("Guwahati")));
});

test("unavailable products make the estimate infeasible", () => {
  const r = estimateDelivery({
    start: monday, boxes: 10, lines: [line({ stockStatus: "unavailable" })], personalisationLeadDays: [], personalisedUnits: 0,
    destinations: [{ state: "Karnataka" }], dispatchCity: "Bengaluru", lanes,
  });
  assert.equal(r.status, "infeasible");
});

test("required-by date is compared against the latest transit estimate", () => {
  const base = { start: monday, boxes: 10, lines: [line({ stockStatus: "in_stock" as const, availableQty: 100, unitsNeeded: 10 })], personalisationLeadDays: [], personalisedUnits: 0, destinations: [{ state: "Karnataka" }], dispatchCity: "Bengaluru", lanes };
  assert.equal(estimateDelivery({ ...base, requiredBy: new Date("2027-01-05") }).meetsRequiredBy, false);
  assert.equal(estimateDelivery({ ...base, requiredBy: new Date("2027-02-01") }).meetsRequiredBy, true);
});

// ---------------------------------------------------------------- AI grounding
const candidates: CandidateProduct[] = [
  { id: "a", slug: "a", name: "Channapatna spinning top", price_inr: 450, stock_status: "made_to_order", min_order_qty: 50, image_url: null },
  { id: "b", slug: "b", name: "Notebook", price_inr: 300, stock_status: "in_stock", min_order_qty: 1, image_url: null },
  { id: "c", slug: "c", name: "Bespoke frame", price_inr: null, stock_status: "made_to_order", min_order_qty: 1, image_url: null },
];
const concept = (items: { product_id: string; qty_per_box: number }[]) => ({
  title: "T", theme: "regional_story", summary: "", why_it_fits: "", storytelling_angle: "", packaging_suggestion: "", personalisation_ideas: [],
  items: items.map((i) => ({ ...i, reason: "r" })),
});
const brief = BriefSchema.parse({ recipient_count: 500, budget_per_gift: 1500 });

test("invented products are dropped and prices come from the catalogue", () => {
  const [c] = validateConcepts({ reply: "", clarifying_question: "", concepts: [concept([{ product_id: "a", qty_per_box: 1 }, { product_id: "ghost", qty_per_box: 1 }, { product_id: "b", qty_per_box: 2 }])] }, candidates, brief);
  assert.deepEqual(c.items.map((i) => i.product_id), ["a", "b"]);
  assert.equal(c.price_per_box_inr, 450 + 600);
  assert.equal(c.total_estimate_inr, 1050 * 500);
  assert.equal(c.budget_fit, "within");
  assert.ok(c.warnings.some((w) => w.includes("not in the current catalogue")));
});

test("price-on-request lines leave the total unpriced rather than guessed", () => {
  const [c] = validateConcepts({ reply: "", clarifying_question: "", concepts: [concept([{ product_id: "a", qty_per_box: 1 }, { product_id: "c", qty_per_box: 1 }])] }, candidates, brief);
  assert.equal(c.price_per_box_inr, null);
  assert.equal(c.budget_fit, "unknown");
});

test("concepts with no real products are discarded; over-budget is flagged", () => {
  const out = validateConcepts({ reply: "", clarifying_question: "", concepts: [concept([{ product_id: "ghost", qty_per_box: 1 }]), concept([{ product_id: "a", qty_per_box: 4 }])] }, candidates, BriefSchema.parse({ recipient_count: 10, budget_per_gift: 1000 }));
  assert.equal(out.length, 1);
  assert.equal(out[0].budget_fit, "over");
  assert.ok(out[0].warnings.some((w) => w.includes("minimum order")));
});

// ---------------------------------------------------------------- recipients
test("recipient sheet validation reports row-level errors", () => {
  const { rows, errors, headerErrors } = validateRecipientRows([
    ["Name", "Address", "City", "State", "Pincode", "Phone", "Message", "Variant"],
    ["Priya", "12 MG Road", "Bengaluru", "Karnataka", "560001", "9876543210", "Welcome!", "Blue"],
    ["", "1 Street", "Pune", "Maharashtra", "41100", "12345", "", "Purple"],
    ["Priya", "12 MG Road", "Bengaluru", "Karnataka", "560001", "", "", ""],
  ], { allowedVariants: ["Blue", "Red"] });
  assert.deepEqual(headerErrors, []);
  assert.equal(rows.length, 3);
  const fields = errors.map((e) => `${e.row}:${e.field}`);
  assert.ok(fields.includes("3:Recipient name"));
  assert.ok(fields.includes("3:Pincode"));
  assert.ok(fields.includes("3:Phone"));
  assert.ok(fields.includes("3:Product variant"));
  assert.ok(fields.includes("4:Row")); // duplicate
  assert.ok(!fields.some((f) => f.startsWith("2:")));
});

test("missing required columns are rejected before rows are read", () => {
  const { headerErrors } = validateRecipientRows([["Name", "City"], ["A", "B"]]);
  assert.ok(headerErrors.some((e) => e.includes("address")));
});
