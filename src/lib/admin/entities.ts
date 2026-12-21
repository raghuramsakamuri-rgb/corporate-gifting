/**
 * Config-driven admin editor for straightforward records. Each entity maps to
 * one table; RLS (staff only) is the real guard, the config whitelists tables
 * and fields so the generic action can never write anything else.
 */
export type FieldType = "text" | "textarea" | "number" | "boolean" | "select" | "date" | "datetime" | "tags" | "ref" | "url" | "email";

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  ref?: { table: string; label: string; filter?: [string, string] };
  help?: string;
  full?: boolean;
  min?: number;
  max?: number;
}

export interface EntityDef {
  table: string;
  title: string;
  singular: string;
  description?: string;
  order: string;
  list: string[];
  fields: FieldDef[];
  slugFrom?: string;
  publicPath?: (row: Record<string, unknown>) => string | null;
}

const regional: FieldDef["ref"] = { table: "collections", label: "name", filter: ["kind", "regional"] };

export const ENTITIES: Record<string, EntityDef> = {
  makers: {
    table: "makers",
    title: "Makers & artisans",
    singular: "maker",
    description: "Public maker profiles. Publish only with the maker's consent; impact text appears publicly only once you record when and how it was verified.",
    order: "name",
    list: ["name", "maker_type", "state", "women_led", "is_published"],
    slugFrom: "name",
    publicPath: (r) => (r.is_published ? `/makers/${r.slug}` : null),
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "slug", label: "URL slug", type: "text", help: "Leave blank to generate from the name" },
      { name: "maker_type", label: "Type", type: "select", options: ["individual", "family_workshop", "cooperative", "self_help_group", "social_enterprise", "company", "ngo"] },
      { name: "photo_url", label: "Photograph URL", type: "url", help: "Upload to the 'catalogue' storage bucket and paste the public URL" },
      { name: "collection_id", label: "Regional collection", type: "ref", ref: regional },
      { name: "state", label: "State", type: "text" },
      { name: "city", label: "City / town", type: "text" },
      { name: "craft_specialisation", label: "Craft specialisation", type: "text" },
      { name: "background_story", label: "Background story", type: "textarea", full: true },
      { name: "organisation_details", label: "Organisation details", type: "textarea", full: true },
      { name: "women_led", label: "Women-led", type: "boolean" },
      { name: "impact_summary", label: "Impact information", type: "textarea", full: true, help: "Only facts you have verified" },
      { name: "impact_source", label: "Impact source / evidence", type: "text" },
      { name: "impact_verified_at", label: "Impact verified on", type: "datetime" },
      { name: "consent_to_publish", label: "Maker has consented to a public profile", type: "boolean" },
      { name: "is_published", label: "Published", type: "boolean" },
    ],
  },
  maker_stories: {
    table: "maker_stories",
    title: "Maker stories",
    singular: "maker story",
    order: "sort_order",
    list: ["title", "maker_id", "is_published"],
    fields: [
      { name: "maker_id", label: "Maker", type: "ref", ref: { table: "makers", label: "name" }, required: true },
      { name: "title", label: "Title", type: "text", required: true },
      { name: "body", label: "Story", type: "textarea", required: true, full: true },
      { name: "media_url", label: "Image URL", type: "url" },
      { name: "sort_order", label: "Order", type: "number" },
      { name: "is_published", label: "Published", type: "boolean" },
    ],
  },
  collections: {
    table: "collections",
    title: "Collections",
    singular: "collection",
    description: "Regional (Stories from India), experiential (Beyond the Ordinary use cases), occasion and curated collections.",
    order: "sort_order",
    list: ["name", "kind", "region_name", "is_published"],
    slugFrom: "name",
    publicPath: (r) => (r.kind === "regional" ? `/stories-from-india/${r.slug}` : r.kind === "experiential" ? `/beyond-the-ordinary?collection=${r.slug}` : null),
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "slug", label: "URL slug", type: "text" },
      { name: "kind", label: "Kind", type: "select", options: ["regional", "experiential", "occasion", "curated"], required: true },
      { name: "tagline", label: "Tagline", type: "text", full: true },
      { name: "region_name", label: "Region", type: "text" },
      { name: "use_case", label: "Use case (experiential)", type: "text" },
      { name: "introduction", label: "Introduction", type: "textarea", full: true },
      { name: "cultural_background", label: "Cultural background", type: "textarea", full: true },
      { name: "packaging_inspiration", label: "Packaging inspiration", type: "textarea", full: true },
      { name: "relevant_occasions", label: "Relevant occasions", type: "tags", full: true },
      { name: "hero_image_url", label: "Hero image URL", type: "url" },
      { name: "sort_order", label: "Order", type: "number" },
      { name: "is_published", label: "Published", type: "boolean" },
    ],
  },
  gift_sets: {
    table: "gift_sets",
    title: "Suggested gift sets",
    singular: "gift set",
    description: "Combinations shown on collection pages. Add products to a set from the product editor.",
    order: "sort_order",
    list: ["name", "collection_id", "occasion", "is_published"],
    fields: [
      { name: "collection_id", label: "Collection", type: "ref", ref: { table: "collections", label: "name" } },
      { name: "name", label: "Name", type: "text", required: true },
      { name: "occasion", label: "Occasion", type: "text" },
      { name: "description", label: "Description", type: "textarea", full: true },
      { name: "sort_order", label: "Order", type: "number" },
      { name: "is_published", label: "Published", type: "boolean" },
    ],
  },
  categories: {
    table: "categories",
    title: "Categories",
    singular: "category",
    order: "sort_order",
    list: ["name", "group_key", "is_published"],
    slugFrom: "name",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "slug", label: "URL slug", type: "text" },
      { name: "group_key", label: "Group", type: "select", options: ["core", "beyond_the_ordinary"] },
      { name: "description", label: "Description", type: "textarea", full: true },
      { name: "sort_order", label: "Order", type: "number" },
      { name: "is_published", label: "Published", type: "boolean" },
    ],
  },
  personalisation_options: {
    table: "personalisation_options",
    title: "Personalisation options",
    singular: "personalisation option",
    description: "Leave price blank to quote per order. Lead days feed the delivery estimator.",
    order: "sort_order",
    list: ["name", "scope", "kind", "price_inr", "lead_days", "is_active"],
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "code", label: "Code", type: "text", required: true },
      { name: "scope", label: "Applies to", type: "select", options: ["product", "packaging", "recipient"], required: true },
      { name: "kind", label: "Kind", type: "select", options: ["name", "initials", "message", "engraving", "printing", "embroidery", "logo", "brand_colours", "custom_box", "printed_sleeve", "sticker", "insert", "greeting_card", "story_card"], required: true },
      { name: "input_type", label: "Input", type: "select", options: ["text", "textarea", "colour", "file", "toggle"] },
      { name: "description", label: "Description", type: "textarea", full: true },
      { name: "max_chars", label: "Max characters", type: "number" },
      { name: "requires_artwork", label: "Needs artwork", type: "boolean" },
      { name: "price_inr", label: "Price (₹)", type: "number" },
      { name: "price_basis", label: "Price basis", type: "select", options: ["per_unit", "per_order"] },
      { name: "setup_fee_inr", label: "Setup fee (₹)", type: "number" },
      { name: "lead_days", label: "Lead days", type: "number" },
      { name: "sort_order", label: "Order", type: "number" },
      { name: "is_active", label: "Active", type: "boolean" },
    ],
  },
  packaging_options: {
    table: "packaging_options",
    title: "Packaging",
    singular: "packaging option",
    order: "sort_order",
    list: ["name", "price_inr", "lead_days", "is_active"],
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "description", label: "Description", type: "textarea", full: true },
      { name: "image_url", label: "Image URL", type: "url" },
      { name: "price_inr", label: "Price per box (₹)", type: "number" },
      { name: "lead_days", label: "Lead days", type: "number" },
      { name: "supports_brand_colours", label: "Supports brand colours", type: "boolean" },
      { name: "sort_order", label: "Order", type: "number" },
      { name: "is_active", label: "Active", type: "boolean" },
    ],
  },
  transit_lanes: {
    table: "transit_lanes",
    title: "Courier transit lanes",
    singular: "transit lane",
    description: "Transit times from each dispatch city. The estimator refuses to estimate destinations without a lane.",
    order: "origin_city",
    list: ["origin_city", "destination_state", "destination_city", "courier", "min_days", "max_days", "is_active"],
    fields: [
      { name: "origin_city", label: "Dispatch city", type: "text", required: true },
      { name: "destination_state", label: "Destination state", type: "text", required: true },
      { name: "destination_city", label: "Destination city (blank = whole state)", type: "text" },
      { name: "courier", label: "Courier", type: "text" },
      { name: "min_days", label: "Min working days", type: "number", required: true },
      { name: "max_days", label: "Max working days", type: "number", required: true },
      { name: "notes", label: "Notes", type: "textarea", full: true },
      { name: "is_active", label: "Active", type: "boolean" },
    ],
  },
  vendors: {
    table: "vendors",
    title: "Vendors",
    singular: "vendor",
    description: "Internal only — never shown to customers.",
    order: "name",
    list: ["name", "company", "city", "status", "avg_lead_days"],
    fields: [
      { name: "name", label: "Vendor name", type: "text", required: true },
      { name: "company", label: "Company / organisation", type: "text" },
      { name: "contact_person", label: "Contact person", type: "text" },
      { name: "phone", label: "Phone", type: "text" },
      { name: "email", label: "Email", type: "email" },
      { name: "address", label: "Address", type: "textarea", full: true },
      { name: "region", label: "Region", type: "text" },
      { name: "state", label: "State", type: "text" },
      { name: "city", label: "City", type: "text" },
      { name: "product_categories", label: "Product categories", type: "tags", full: true },
      { name: "min_order_qty", label: "Minimum order qty", type: "number" },
      { name: "production_capacity_per_week", label: "Capacity / week", type: "number" },
      { name: "avg_lead_days", label: "Average lead days", type: "number" },
      { name: "quality_rating", label: "Quality rating (0–5)", type: "number", min: 0, max: 5 },
      { name: "reliability_rating", label: "Reliability rating (0–5)", type: "number", min: 0, max: 5 },
      { name: "payment_terms", label: "Payment terms", type: "text" },
      { name: "customisation_capabilities", label: "Customisation capabilities", type: "textarea", full: true },
      { name: "maker_id", label: "Linked public maker", type: "ref", ref: { table: "makers", label: "name" } },
      { name: "status", label: "Status", type: "select", options: ["onboarding", "active", "inactive"] },
    ],
  },
};
