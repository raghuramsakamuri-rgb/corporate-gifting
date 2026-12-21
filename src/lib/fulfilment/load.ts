import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { isServiceRoleConfigured } from "@/lib/env";
import {
  DEFAULT_SETTINGS,
  estimateDelivery,
  type EstimateResult,
  type EstimatorLine,
  type EstimatorSettings,
} from "./estimate";

export interface FeasibilityRequest {
  items: { productId: string; qtyPerBox: number }[];
  boxes: number;
  personalisationOptionIds?: string[];
  personalisedUnits?: number;
  destinations: { state: string; city?: string | null }[];
  dispatchCity?: string | null;
  requiredBy?: string | null;
}

export async function loadEstimatorSettings(): Promise<EstimatorSettings> {
  if (!isServiceRoleConfigured()) return DEFAULT_SETTINGS;
  const db = createServiceClient();
  const { data } = await db.from("app_settings").select("value").eq("key", "estimator").maybeSingle();
  return { ...DEFAULT_SETTINGS, ...((data?.value as Partial<EstimatorSettings>) ?? {}) };
}

/**
 * Loads stock, vendor lead times (server-side only — vendor data never leaves
 * this function except as day counts), lanes and settings, then estimates.
 */
export async function checkFeasibility(req: FeasibilityRequest): Promise<EstimateResult> {
  if (!isServiceRoleConfigured()) {
    return estimateDelivery({ start: new Date(), boxes: req.boxes, lines: [], personalisationLeadDays: [], personalisedUnits: 0, destinations: [], lanes: [] });
  }
  const db = createServiceClient();
  const ids = [...new Set(req.items.map((i) => i.productId))];
  const [products, sources, lanes, settings, options] = await Promise.all([
    db.from("products").select("id, name, stock_status, available_qty, production_lead_days").in("id", ids),
    db.from("vendor_products").select("product_id, lead_days, capacity_per_week, min_order_qty, is_active, vendors!inner(status)").in("product_id", ids),
    db.from("transit_lanes").select("origin_city, destination_state, destination_city, min_days, max_days").eq("is_active", true),
    loadEstimatorSettings(),
    req.personalisationOptionIds?.length
      ? db.from("personalisation_options").select("lead_days").in("id", req.personalisationOptionIds)
      : Promise.resolve({ data: [] as { lead_days: number | null }[] }),
  ]);

  const lines: EstimatorLine[] = req.items.map((item) => {
    const p = products.data?.find((x) => x.id === item.productId);
    return {
      productId: item.productId,
      name: p?.name ?? "Unknown product",
      unitsNeeded: item.qtyPerBox * req.boxes,
      stockStatus: p?.stock_status ?? "unavailable",
      availableQty: p?.available_qty ?? null,
      productionLeadDays: p?.production_lead_days ?? null,
      sources: (sources.data ?? [])
        .filter((s) => s.product_id === item.productId)
        .map((s) => ({
          leadDays: s.lead_days,
          capacityPerWeek: s.capacity_per_week,
          minOrderQty: s.min_order_qty,
          active: s.is_active && (s.vendors as unknown as { status: string })?.status === "active",
        })),
    };
  });

  return estimateDelivery({
    start: new Date(),
    boxes: req.boxes,
    lines,
    personalisationLeadDays: (options.data ?? []).map((o) => o.lead_days ?? 0),
    personalisedUnits: req.personalisedUnits ?? 0,
    destinations: req.destinations,
    dispatchCity: req.dispatchCity,
    requiredBy: req.requiredBy ? new Date(req.requiredBy) : null,
    lanes: lanes.data ?? [],
    settings,
  });
}

/** Parse free-text locations like "Bengaluru, Karnataka" into destinations. */
export function parseLocation(text: string | null | undefined): { state: string; city: string | null }[] {
  if (!text) return [];
  return text
    .split(/;|\n/)
    .map((part) => part.split(",").map((x) => x.trim()).filter(Boolean))
    .filter((bits) => bits.length)
    .map((bits) => (bits.length === 1 ? { state: bits[0], city: null } : { city: bits[0], state: bits[bits.length - 1] }));
}
