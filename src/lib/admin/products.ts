import type { EntityDef, FieldDef } from "./entities";

/**
 * Product editor sections. Each maps to one table; "base" is the product row,
 * the others are one-to-one tables keyed by product_id. Fields are whitelisted
 * here so the save action cannot write anything else.
 */
export type SectionKey = "base" | "story" | "experience" | "story_card";

export const PRODUCT_SECTIONS: Record<SectionKey, { table: string; title: string; description?: string; slugFrom?: string; fields: FieldDef[] }> = {
  base: {
    table: "products",
    title: "Product",
    slugFrom: "name",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "slug", label: "URL slug", type: "text", help: "Leave blank to generate from the name" },
      { name: "short_description", label: "Short description", type: "text", full: true },
      { name: "description", label: "Description", type: "textarea", full: true },
      { name: "category_id", label: "Category", type: "ref", ref: { table: "categories", label: "name" } },
      { name: "maker_id", label: "Maker", type: "ref", ref: { table: "makers", label: "name" }, help: "Only link a maker who has consented to a public profile" },
      { name: "price_inr", label: "Price per unit (₹, excl. GST)", type: "number", help: "Leave blank to show “Price on request”. The AI consultant only recommends priced products." },
      { name: "min_order_qty", label: "Minimum order qty", type: "number" },
      { name: "stock_status", label: "Stock status", type: "select", options: ["in_stock", "made_to_order", "limited", "unavailable"] },
      { name: "available_qty", label: "Units available now", type: "number" },
      { name: "production_lead_days", label: "Production lead days", type: "number", help: "Used by the delivery estimator for made-to-order items" },
      { name: "occasions", label: "Occasions", type: "tags" },
      { name: "recipient_types", label: "Recipient types", type: "tags" },
      { name: "colours", label: "Colours", type: "tags" },
      { name: "tags", label: "Tags", type: "tags" },
      { name: "weight_grams", label: "Weight (g)", type: "number" },
      { name: "dimensions", label: "Dimensions", type: "text" },
      { name: "is_featured", label: "Featured", type: "boolean" },
      { name: "is_published", label: "Published", type: "boolean" },
    ],
  },
  story: {
    table: "product_stories",
    title: "Story & origin",
    description: "Shown on the product page. Record only facts you can stand behind — no invented artisans, impact or sourcing claims. Sustainability attributes are shown publicly only once you record when and how they were verified.",
    fields: [
      { name: "origin_collection_id", label: "Stories from India region", type: "ref", ref: { table: "collections", label: "name", filter: ["kind", "regional"] } },
      { name: "state", label: "State", type: "text" },
      { name: "city", label: "City / town", type: "text" },
      { name: "craft_tradition", label: "Craft tradition", type: "text" },
      { name: "materials", label: "Materials", type: "tags" },
      { name: "handmade", label: "Handmade", type: "boolean" },
      { name: "women_led_source", label: "Sourced from a women-led enterprise", type: "boolean", help: "Only if confirmed with the maker" },
      { name: "story", label: "Product story", type: "textarea", full: true },
      { name: "cultural_significance", label: "Cultural significance", type: "textarea", full: true },
      { name: "manufacturing_process", label: "How it is made", type: "textarea", full: true },
      { name: "social_impact", label: "Social impact", type: "textarea", full: true, help: "Verified facts only" },
      { name: "sustainability_attributes", label: "Sustainability attributes", type: "tags" },
      { name: "sustainability_source", label: "Sustainability evidence / source", type: "text" },
      { name: "sustainability_verified_at", label: "Sustainability verified on", type: "datetime" },
    ],
  },
  experience: {
    table: "product_experiences",
    title: "Experience details",
    description: "For “Beyond the Ordinary” gifts: what the recipient does and why it is memorable.",
    fields: [
      { name: "what_recipient_does", label: "What the recipient does", type: "textarea", full: true },
      { name: "why_memorable", label: "Why it is memorable", type: "textarea", full: true },
      { name: "suitable_for", label: "Suitable for", type: "tags", help: "e.g. remote teams, leadership, new joiners" },
      { name: "personalisation_ideas", label: "Personalisation ideas", type: "textarea", full: true },
      { name: "supports_team_interaction", label: "Supports team interaction", type: "boolean" },
      { name: "group_size_min", label: "Group size from", type: "number" },
      { name: "group_size_max", label: "Group size to", type: "number" },
      { name: "duration_minutes", label: "Duration (minutes)", type: "number" },
      { name: "gift_box_notes", label: "How it fits a gift box", type: "textarea", full: true },
    ],
  },
  story_card: {
    table: "story_cards",
    title: "Story card",
    description: "A printed card customers can add to the box. The QR code links to the maker’s public profile, so only enable it when the maker profile is published.",
    fields: [
      { name: "heading", label: "Heading", type: "text", required: true },
      { name: "maker_name", label: "Maker name (as printed)", type: "text" },
      { name: "region", label: "Region", type: "text" },
      { name: "short_story", label: "Short story", type: "textarea", required: true, full: true, help: "Keep it to 2–3 sentences so it fits the card" },
      { name: "craft_description", label: "Craft description", type: "textarea", full: true },
      { name: "include_qr", label: "Include QR code to maker profile", type: "boolean" },
      { name: "addon_price_inr", label: "Add-on price per card (₹)", type: "number", help: "Leave blank if not yet priced" },
      { name: "is_active", label: "Offer this card", type: "boolean" },
    ],
  },
};

export const sectionDef = (k: SectionKey): Pick<EntityDef, "fields" | "slugFrom"> => PRODUCT_SECTIONS[k];
