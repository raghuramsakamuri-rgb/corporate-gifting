import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { CatalogueProduct, Collection, Maker, PersonalisationOption } from "@/lib/types";

export interface CatalogueFilters {
  q?: string;
  category?: string;
  group?: string; // e.g. beyond_the_ordinary
  region?: string;
  occasion?: string;
  handmade?: boolean;
  womenLed?: boolean;
  team?: boolean;
  maxPrice?: number;
  maker?: string;
  collection?: string; // any collection slug (via product_collections)
  ids?: string[];
  featured?: boolean;
  limit?: number;
  sort?: "featured" | "price_asc" | "price_desc" | "new";
}

export async function getCatalogue(f: CatalogueFilters = {}): Promise<CatalogueProduct[]> {
  const db = await createClient();
  let q = db.from("catalogue_products").select("*");
  if (f.q) q = q.or(`name.ilike.%${f.q.replace(/[%,()]/g, " ")}%,short_description.ilike.%${f.q.replace(/[%,()]/g, " ")}%,craft_tradition.ilike.%${f.q.replace(/[%,()]/g, " ")}%`);
  if (f.category) q = q.eq("category_slug", f.category);
  if (f.group) q = q.eq("category_group", f.group);
  if (f.region) {
    // In a region if its story names it as origin, or an admin added it to that regional collection.
    const slug = f.region.replace(/[^a-z0-9-]/g, "");
    const { data: col } = await db.from("collections").select("id").eq("slug", slug).maybeSingle();
    const { data: links } = col ? await db.from("product_collections").select("product_id").eq("collection_id", col.id) : { data: [] };
    const ids = (links ?? []).map((l) => l.product_id as string);
    q = ids.length ? q.or(`region_slug.eq.${slug},id.in.(${ids.join(",")})`) : q.eq("region_slug", slug);
  }
  if (f.occasion) q = q.contains("occasions", [f.occasion]);
  if (f.handmade) q = q.eq("handmade", true);
  if (f.womenLed) q = q.eq("women_led_source", true);
  if (f.team) q = q.eq("supports_team_interaction", true);
  if (f.maxPrice) q = q.lte("price_inr", f.maxPrice);
  if (f.maker) q = q.eq("maker_slug", f.maker);
  if (f.featured) q = q.eq("is_featured", true);
  if (f.ids) q = q.in("id", f.ids.length ? f.ids : ["00000000-0000-0000-0000-000000000000"]);
  if (f.collection) {
    const { data: col } = await db.from("collections").select("id").eq("slug", f.collection).maybeSingle();
    const { data: links } = await db.from("product_collections").select("product_id").eq("collection_id", col?.id ?? "00000000-0000-0000-0000-000000000000");
    const ids = (links ?? []).map((l) => l.product_id);
    q = q.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  }
  switch (f.sort) {
    case "price_asc": q = q.order("price_inr", { ascending: true, nullsFirst: false }); break;
    case "price_desc": q = q.order("price_inr", { ascending: false, nullsFirst: false }); break;
    case "new": q = q.order("created_at", { ascending: false }); break;
    default: q = q.order("is_featured", { ascending: false }).order("name");
  }
  const { data } = await q.limit(f.limit ?? 200);
  return (data ?? []) as CatalogueProduct[];
}

export async function getCollections(kind?: Collection["kind"]): Promise<Collection[]> {
  const db = await createClient();
  let q = db.from("collections").select("*").order("sort_order");
  if (kind) q = q.eq("kind", kind);
  const { data } = await q;
  return (data ?? []) as Collection[];
}

export async function getCollection(slug: string) {
  const db = await createClient();
  const { data } = await db.from("collections").select("*").eq("slug", slug).maybeSingle();
  return data as Collection | null;
}

export async function getCategories(group?: string) {
  const db = await createClient();
  let q = db.from("categories").select("id, slug, name, description, group_key").order("sort_order");
  if (group) q = q.eq("group_key", group);
  const { data } = await q;
  return (data ?? []) as { id: string; slug: string; name: string; description: string | null; group_key: string | null }[];
}

export async function getMakers(collectionId?: string): Promise<Maker[]> {
  const db = await createClient();
  let q = db.from("makers").select("*").order("name");
  if (collectionId) q = q.eq("collection_id", collectionId);
  const { data } = await q;
  return (data ?? []) as Maker[];
}

export async function getMaker(slug: string) {
  const db = await createClient();
  const { data } = await db.from("makers").select("*, maker_stories(*)").eq("slug", slug).maybeSingle();
  return data as (Maker & { maker_stories: { id: string; title: string; body: string; media_url: string | null; sort_order: number; is_published: boolean }[] }) | null;
}

export async function getProduct(slug: string) {
  const db = await createClient();
  const { data } = await db
    .from("products")
    .select(
      `*, categories(slug, name, group_key), makers(*),
       product_images(url, alt, kind, sort_order),
       product_stories(*, collections(slug, name)),
       product_experiences(*),
       story_cards(*),
       product_personalisation_options(price_override, lead_days_override, personalisation_options(*)),
       product_collections(collections(slug, name, kind))`,
    )
    .eq("slug", slug)
    .maybeSingle();
  return data as null | (Record<string, unknown> & {
    id: string; slug: string; name: string; short_description: string | null; description: string | null; price_inr: number | null;
    min_order_qty: number; stock_status: string; occasions: string[]; recipient_types: string[]; colours: string[]; dimensions: string | null;
    categories: { slug: string; name: string; group_key: string | null } | null;
    makers: Maker | null;
    product_images: { url: string; alt: string; kind: string; sort_order: number }[];
    product_stories: null | {
      state: string | null; city: string | null; craft_tradition: string | null; cultural_significance: string | null; materials: string[];
      manufacturing_process: string | null; social_impact: string | null; women_led_source: boolean; handmade: boolean;
      sustainability_attributes: string[]; sustainability_verified_at: string | null; sustainability_source: string | null; story: string | null;
      collections: { slug: string; name: string } | null;
    };
    product_experiences: null | {
      what_recipient_does: string | null; why_memorable: string | null; suitable_for: string[]; personalisation_ideas: string | null;
      supports_team_interaction: boolean; group_size_min: number | null; group_size_max: number | null; duration_minutes: number | null; gift_box_notes: string | null;
    };
    story_cards: null | { id: string; heading: string; maker_name: string | null; region: string | null; short_story: string; craft_description: string | null; include_qr: boolean; addon_price_inr: number | null; is_active: boolean };
    product_personalisation_options: { price_override: number | null; lead_days_override: number | null; personalisation_options: PersonalisationOption | null }[];
    product_collections: { collections: { slug: string; name: string; kind: string } | null }[];
  });
}

export async function getPersonalisationOptions(scope?: PersonalisationOption["scope"]) {
  const db = await createClient();
  let q = db.from("personalisation_options").select("*").order("sort_order");
  if (scope) q = q.eq("scope", scope);
  const { data } = await q;
  return (data ?? []) as PersonalisationOption[];
}

export async function getPackagingOptions() {
  const db = await createClient();
  const { data } = await db.from("packaging_options").select("*").order("sort_order");
  return (data ?? []) as { id: string; name: string; description: string | null; image_url: string | null; price_inr: number | null; lead_days: number | null; supports_brand_colours: boolean }[];
}

export async function getGiftSets(collectionId: string) {
  const db = await createClient();
  const { data } = await db.from("gift_sets").select("id, name, description, occasion, gift_set_items(qty, products(id, slug, name, price_inr))").eq("collection_id", collectionId).order("sort_order");
  return (data ?? []) as unknown as { id: string; name: string; description: string | null; occasion: string | null; gift_set_items: { qty: number; products: { id: string; slug: string; name: string; price_inr: number | null } | null }[] }[];
}
