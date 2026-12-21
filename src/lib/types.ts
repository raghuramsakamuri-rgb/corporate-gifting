export type Role = "customer" | "staff" | "admin";

export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  role: Role;
}

export interface CatalogueProduct {
  id: string;
  slug: string;
  name: string;
  short_description: string | null;
  price_inr: number | null;
  min_order_qty: number;
  stock_status: "in_stock" | "made_to_order" | "limited" | "unavailable";
  occasions: string[];
  recipient_types: string[];
  colours: string[];
  tags: string[];
  is_featured: boolean;
  category_slug: string | null;
  category_name: string | null;
  category_group: string | null;
  maker_slug: string | null;
  maker_name: string | null;
  handmade: boolean | null;
  women_led_source: boolean | null;
  craft_tradition: string | null;
  origin_state: string | null;
  region_slug: string | null;
  region_name: string | null;
  supports_team_interaction: boolean | null;
  image_url: string | null;
  image_alt: string | null;
}

export interface Collection {
  id: string;
  slug: string;
  kind: "regional" | "experiential" | "occasion" | "curated";
  name: string;
  tagline: string | null;
  region_name: string | null;
  introduction: string | null;
  cultural_background: string | null;
  packaging_inspiration: string | null;
  relevant_occasions: string[];
  hero_image_url: string | null;
  use_case: string | null;
}

export interface Maker {
  id: string;
  slug: string;
  name: string;
  maker_type: string;
  photo_url: string | null;
  collection_id: string | null;
  state: string | null;
  city: string | null;
  background_story: string | null;
  craft_specialisation: string | null;
  organisation_details: string | null;
  women_led: boolean;
  impact_summary: string | null;
  impact_source: string | null;
  impact_verified_at: string | null;
}

export interface PersonalisationOption {
  id: string;
  code: string;
  name: string;
  description: string | null;
  scope: "product" | "packaging" | "recipient";
  kind: string;
  input_type: "text" | "textarea" | "colour" | "file" | "toggle";
  max_chars: number | null;
  requires_artwork: boolean;
  price_inr: number | null;
  price_basis: "per_unit" | "per_order";
  setup_fee_inr: number | null;
  lead_days: number | null;
}

export interface StoryCard {
  id: string;
  product_id: string;
  heading: string;
  maker_name: string | null;
  region: string | null;
  short_story: string;
  craft_description: string | null;
  include_qr: boolean;
  addon_price_inr: number | null;
}

export interface Milestone {
  id: string;
  order_id: string;
  code: string;
  position: number;
  status: "pending" | "in_progress" | "completed" | "skipped";
  planned_date: string | null;
  started_at: string | null;
  completed_at: string | null;
  is_delayed: boolean;
  customer_note: string | null;
}

export interface MilestoneDefinition {
  code: string;
  position: number;
  label: string;
  customer_label: string;
  description: string | null;
  default_days: number;
}

export interface DeliveryCommitment {
  id: string;
  order_id: string;
  status: "estimate" | "committed" | "superseded" | "met" | "missed";
  estimated_date: string | null;
  committed_date: string | null;
  is_guaranteed: boolean;
  feasibility_checks: Record<string, boolean>;
  accepted_at: string | null;
  customer_message: string | null;
  created_at: string;
}
