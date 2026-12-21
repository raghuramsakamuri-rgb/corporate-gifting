/**
 * Delivery estimator — pure and deterministic so it can be unit-tested.
 *
 * It produces an ESTIMATE from operational data (stock, vendor lead times and
 * capacity, personalisation, packaging, QC, dispatch, transit lanes, quantity
 * and number of destinations). It never produces a commitment: commitments are
 * made by a person in the admin dashboard after verifying feasibility.
 *
 * When any required input is missing the result is 'insufficient_data' and
 * lists what is missing, instead of guessing.
 */

export interface EstimatorSettings {
  default_dispatch_city: string | null;
  working_days: number[]; // 0 = Sunday … 6 = Saturday
  stock_pick_days: number;
  quality_inspection_days: number;
  personalisation_units_per_day: number;
  personalisation_min_days: number;
  packing_boxes_per_day: number;
  final_qc_days: number;
  dispatch_buffer_days: number;
  extra_days_per_10_destinations: number;
}

export const DEFAULT_SETTINGS: EstimatorSettings = {
  default_dispatch_city: null,
  working_days: [1, 2, 3, 4, 5, 6],
  stock_pick_days: 1,
  quality_inspection_days: 1,
  personalisation_units_per_day: 200,
  personalisation_min_days: 1,
  packing_boxes_per_day: 150,
  final_qc_days: 1,
  dispatch_buffer_days: 1,
  extra_days_per_10_destinations: 1,
};

export interface EstimatorLine {
  productId: string;
  name: string;
  unitsNeeded: number; // qty per box × boxes
  stockStatus: "in_stock" | "made_to_order" | "limited" | "unavailable";
  availableQty: number | null;
  productionLeadDays: number | null; // product-level fallback
  sources: { leadDays: number | null; capacityPerWeek: number | null; minOrderQty: number | null; active: boolean }[];
}

export interface TransitLane {
  origin_city: string;
  destination_state: string;
  destination_city: string | null;
  min_days: number;
  max_days: number;
}

export interface EstimatorInput {
  start: Date; // usually today (order confirmation)
  boxes: number;
  lines: EstimatorLine[];
  personalisationLeadDays: number[]; // lead_days of chosen personalisation options
  personalisedUnits: number; // units that need personalisation work
  destinations: { state: string; city?: string | null }[];
  dispatchCity?: string | null;
  requiredBy?: Date | null;
  lanes: TransitLane[];
  settings?: Partial<EstimatorSettings>;
}

export interface EstimateStage {
  code: "procurement" | "quality_inspection" | "personalisation" | "packaging" | "final_qc" | "dispatch" | "transit";
  label: string;
  workingDays: number;
  note?: string;
}

export interface EstimateResult {
  status: "estimable" | "insufficient_data" | "infeasible";
  earliestDelivery: string | null; // ISO date (YYYY-MM-DD)
  latestDelivery: string | null; // using the slowest transit lane
  totalWorkingDays: number | null;
  stages: EstimateStage[];
  missing: string[];
  blockers: string[];
  meetsRequiredBy: boolean | null;
  disclaimer: string;
}

const DISCLAIMER =
  "This is an estimate based on current stock, sourcing and courier data. It is not a delivery commitment; the ARV Gifting & Co team confirms a delivery date after checking feasibility.";

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

export function addWorkingDays(start: Date, days: number, workingDays: number[]): Date {
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  let left = Math.max(0, Math.ceil(days));
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (workingDays.includes(d.getUTCDay())) left--;
  }
  return d;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Days a single line needs before it is in the studio. null = unknown. */
export function procurementDaysForLine(line: EstimatorLine, s: EstimatorSettings): { days: number | null; blocker?: string; missing?: string } {
  if (line.stockStatus === "unavailable") return { days: null, blocker: `${line.name} is currently unavailable` };
  if (line.availableQty !== null && line.availableQty >= line.unitsNeeded) return { days: s.stock_pick_days };

  const active = line.sources.filter((x) => x.active && x.leadDays !== null);
  if (active.length) {
    // Best source = fewest days including capacity for this quantity.
    const options = active.map((src) => {
      const weeks = src.capacityPerWeek ? Math.ceil(line.unitsNeeded / src.capacityPerWeek) : 1;
      return (src.leadDays ?? 0) + Math.max(0, weeks - 1) * 6; // extra production weeks in working days
    });
    return { days: Math.min(...options) };
  }
  if (line.productionLeadDays !== null) return { days: line.productionLeadDays };
  return { days: null, missing: `Lead time for ${line.name}` };
}

export function estimateDelivery(input: EstimatorInput): EstimateResult {
  const s: EstimatorSettings = { ...DEFAULT_SETTINGS, ...(input.settings ?? {}) };
  const missing: string[] = [];
  const blockers: string[] = [];
  const stages: EstimateStage[] = [];

  if (!input.lines.length) missing.push("At least one product");

  // 1. Procurement: the slowest line decides.
  let procurement = 0;
  for (const line of input.lines) {
    const r = procurementDaysForLine(line, s);
    if (r.blocker) blockers.push(r.blocker);
    if (r.missing) missing.push(r.missing);
    if (r.days !== null) procurement = Math.max(procurement, r.days);
  }
  stages.push({ code: "procurement", label: "Product sourcing", workingDays: procurement });
  stages.push({ code: "quality_inspection", label: "Quality inspection", workingDays: s.quality_inspection_days });

  // 2. Personalisation: option lead time, scaled by volume.
  let personalisation = 0;
  if (input.personalisedUnits > 0) {
    const optionLead = Math.max(0, ...input.personalisationLeadDays);
    const volume = Math.ceil(input.personalisedUnits / Math.max(1, s.personalisation_units_per_day));
    personalisation = Math.max(s.personalisation_min_days, optionLead, volume);
  }
  stages.push({ code: "personalisation", label: "Personalisation & branding", workingDays: personalisation });

  // 3. Packaging by box volume, then final QC and dispatch buffer.
  const packaging = Math.max(1, Math.ceil(input.boxes / Math.max(1, s.packing_boxes_per_day)));
  stages.push({ code: "packaging", label: "Packaging", workingDays: packaging });
  stages.push({ code: "final_qc", label: "Final quality approval", workingDays: s.final_qc_days });
  const destinationsExtra = Math.floor(Math.max(0, input.destinations.length - 1) / 10) * s.extra_days_per_10_destinations;
  stages.push({
    code: "dispatch",
    label: "Dispatch",
    workingDays: s.dispatch_buffer_days + destinationsExtra,
    note: input.destinations.length > 1 ? `${input.destinations.length} destinations` : undefined,
  });

  // 4. Transit: every destination needs a configured lane from the dispatch city.
  const origin = input.dispatchCity || s.default_dispatch_city;
  let transitMin = 0;
  let transitMax = 0;
  if (!origin) missing.push("Dispatch city");
  if (!input.destinations.length) missing.push("Delivery location");
  if (origin) {
    for (const dest of input.destinations) {
      const lanes = input.lanes.filter((l) => norm(l.origin_city) === norm(origin) && norm(l.destination_state) === norm(dest.state));
      const lane = lanes.find((l) => l.destination_city && norm(l.destination_city) === norm(dest.city)) ?? lanes.find((l) => !l.destination_city);
      if (!lane) {
        missing.push(`Courier transit time from ${origin} to ${dest.city ? `${dest.city}, ` : ""}${dest.state}`);
        continue;
      }
      transitMin = Math.max(transitMin, lane.min_days);
      transitMax = Math.max(transitMax, lane.max_days);
    }
  }
  stages.push({ code: "transit", label: "Courier transit", workingDays: transitMax, note: transitMax ? `${transitMin}–${transitMax} days` : undefined });

  const uniqueMissing = [...new Set(missing)];
  if (blockers.length) {
    return { status: "infeasible", earliestDelivery: null, latestDelivery: null, totalWorkingDays: null, stages, missing: uniqueMissing, blockers, meetsRequiredBy: false, disclaimer: DISCLAIMER };
  }
  if (uniqueMissing.length) {
    return { status: "insufficient_data", earliestDelivery: null, latestDelivery: null, totalWorkingDays: null, stages, missing: uniqueMissing, blockers, meetsRequiredBy: null, disclaimer: DISCLAIMER };
  }

  const beforeTransit = stages.filter((x) => x.code !== "transit").reduce((a, x) => a + x.workingDays, 0);
  const earliest = addWorkingDays(input.start, beforeTransit + transitMin, s.working_days);
  const latest = addWorkingDays(input.start, beforeTransit + transitMax, s.working_days);
  const meets = input.requiredBy ? latest.getTime() <= input.requiredBy.getTime() : null;
  return {
    status: "estimable",
    earliestDelivery: iso(earliest),
    latestDelivery: iso(latest),
    totalWorkingDays: beforeTransit + transitMax,
    stages,
    missing: [],
    blockers: [],
    meetsRequiredBy: meets,
    disclaimer: DISCLAIMER,
  };
}
