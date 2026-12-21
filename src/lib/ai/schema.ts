import { z } from "zod";

/** The customer's gifting brief (all optional except what we need to price). */
export const BriefSchema = z.object({
  company_name: z.string().trim().max(120).optional().default(""),
  industry: z.string().trim().max(80).optional().default(""),
  occasion: z.string().trim().max(120).optional().default(""),
  recipient_type: z.string().trim().max(120).optional().default(""),
  recipient_count: z.coerce.number().int().min(1).max(100000).optional(),
  budget_per_gift: z.coerce.number().min(0).max(1000000).optional(),
  total_budget: z.coerce.number().min(0).max(1000000000).optional(),
  preferred_categories: z.array(z.string().max(80)).max(20).optional().default([]),
  preferred_colours: z.string().trim().max(200).optional().default(""),
  branding_requirements: z.string().trim().max(600).optional().default(""),
  regional_preferences: z.string().trim().max(300).optional().default(""),
  delivery_location: z.string().trim().max(300).optional().default(""),
  required_by: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).default(""),
  preferred_experience: z.string().trim().max(300).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
});
export type Brief = z.infer<typeof BriefSchema>;

/** What the model must return. Product ids must come from the catalogue we sent. */
export const ConceptOutputSchema = z.object({
  reply: z.string().describe("A short, warm message to the customer (2–5 sentences) introducing the concepts or answering their request."),
  concepts: z
    .array(
      z.object({
        title: z.string().describe("Evocative concept name"),
        theme: z.string().describe("One of: creative_productivity, indian_contemporary, regional_story, experiential, wellness, gourmet, premium_keepsake, other"),
        summary: z.string().describe("2–3 sentences describing the box"),
        why_it_fits: z.string().describe("Why this suits the occasion, recipients and brief"),
        storytelling_angle: z.string().describe("The cultural or maker story the box tells, using only facts present in the catalogue data"),
        packaging_suggestion: z.string(),
        personalisation_ideas: z.array(z.string()).describe("2–4 ideas, using only personalisation options listed in the catalogue data"),
        items: z
          .array(
            z.object({
              product_id: z.string().describe("Exact id from the catalogue list"),
              qty_per_box: z.number().int().describe("Units of this product in each box (1 unless more makes sense)"),
              reason: z.string().describe("Why this product is in the box"),
            }),
          )
          .describe("2–6 products from the catalogue"),
      }),
    )
    .describe("Up to 3 concepts. On a refinement request, return only the revised or new concepts."),
  clarifying_question: z.string().describe("A question for the customer if something important is unclear; empty string if none"),
});
export type ConceptOutput = z.infer<typeof ConceptOutputSchema>;
