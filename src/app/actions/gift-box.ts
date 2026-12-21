"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { checkFeasibility, parseLocation } from "@/lib/fulfilment/load";
import type { EstimateResult } from "@/lib/fulfilment/estimate";

const Line = z.object({
  productId: z.string().uuid(),
  qtyPerBox: z.number().int().min(1).max(20),
  storyCard: z.boolean(),
  personalisation: z.array(z.object({ optionId: z.string().uuid(), value: z.string().max(400) })).max(10),
});
const BoxInput = z.object({
  name: z.string().trim().min(1).max(120),
  quantity: z.number().int().min(1).max(100000),
  packagingOptionId: z.string().uuid().nullable(),
  brandColours: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).max(6),
  packaging: z.array(z.object({ optionId: z.string().uuid(), value: z.string().max(600) })).max(10),
  greetingMessage: z.string().max(600),
  lines: z.array(Line).min(1).max(15),
  aiRecommendationId: z.string().uuid().nullable(),
});
export type BoxInput = z.infer<typeof BoxInput>;

/** Save the box to the customer's account (RLS: owner only). */
export async function saveGiftBox(input: BoxInput): Promise<{ id?: string; error?: string }> {
  const { user } = await getSession();
  if (!user) return { error: "Please sign in to save your box." };
  const parsed = BoxInput.safeParse(input);
  if (!parsed.success) return { error: "Your box has some invalid details. Please review it." };
  const b = parsed.data;
  const db = await createClient();
  // Only published products can go in a box.
  const { data: products } = await db.from("products").select("id").in("id", b.lines.map((l) => l.productId));
  if ((products ?? []).length !== new Set(b.lines.map((l) => l.productId)).size) return { error: "Some products are no longer available." };

  const { data: box, error } = await db
    .from("gift_boxes")
    .insert({
      owner_id: user.id,
      name: b.name,
      quantity: b.quantity,
      packaging_option_id: b.packagingOptionId,
      brand_colours: b.brandColours,
      packaging_personalisation: b.packaging.map((p) => ({ option_id: p.optionId, value: p.value })),
      greeting_message: b.greetingMessage || null,
      source: b.aiRecommendationId ? "ai_concept" : "builder",
      ai_recommendation_id: b.aiRecommendationId,
    })
    .select("id")
    .single();
  if (error || !box) return { error: "Could not save the box." };
  const { error: itemsErr } = await db.from("gift_box_items").insert(
    b.lines.map((l, i) => ({
      gift_box_id: box.id,
      product_id: l.productId,
      qty_per_box: l.qtyPerBox,
      include_story_card: l.storyCard,
      personalisation: l.personalisation.map((p) => ({ option_id: p.optionId, value: p.value })),
      sort_order: i,
    })),
  );
  if (itemsErr) return { error: "Could not save the box items." };
  return { id: box.id };
}

/** Delivery feasibility for the box as currently built. Always an estimate. */
export async function estimateBox(input: {
  lines: { productId: string; qtyPerBox: number; personalised: boolean }[];
  quantity: number;
  location: string;
  requiredBy: string | null;
  personalisationOptionIds: string[];
}): Promise<EstimateResult> {
  const quantity = Math.max(1, Math.min(100000, Math.round(input.quantity)));
  return checkFeasibility({
    items: input.lines.slice(0, 15).map((l) => ({ productId: l.productId, qtyPerBox: Math.max(1, Math.min(20, l.qtyPerBox)) })),
    boxes: quantity,
    personalisationOptionIds: input.personalisationOptionIds.slice(0, 20),
    personalisedUnits: input.lines.filter((l) => l.personalised).reduce((a, l) => a + l.qtyPerBox * quantity, 0),
    destinations: parseLocation(input.location),
    requiredBy: input.requiredBy,
  });
}
