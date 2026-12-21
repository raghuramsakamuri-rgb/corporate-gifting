"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { PRODUCT_SECTIONS, sectionDef, type SectionKey } from "@/lib/admin/products";
import { parseEntityForm } from "@/lib/admin/parse";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = (productId: string, slug?: string) => {
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/catalogue");
  if (slug) revalidatePath(`/products/${slug}`);
};

export async function saveProductSection(_p: { error?: string }, form: FormData): Promise<{ error?: string }> {
  await requireStaff();
  const key = str(form, "__section") as SectionKey;
  if (!(key in PRODUCT_SECTIONS)) return { error: "Unknown section" };
  const { row, errors } = parseEntityForm(sectionDef(key), form);
  if (errors.length) return { error: errors.join(". ") };
  const db = await createClient();
  const id = str(form, "__id");
  if (key === "base") {
    const res = id && id !== "new" ? await db.from("products").update(row).eq("id", id).select("id, slug").single() : await db.from("products").insert(row).select("id, slug").single();
    if (res.error) return { error: res.error.message };
    refresh(res.data.id, res.data.slug);
    redirect(`/admin/products/${res.data.id}?saved=base`);
  }
  const productId = str(form, "product_id");
  if (key === "story_card" && row.include_qr) {
    const { data: p } = await db.from("products").select("makers(is_published, consent_to_publish)").eq("id", productId).single();
    const m = p?.makers as unknown as { is_published: boolean; consent_to_publish: boolean } | null;
    if (!m?.is_published || !m.consent_to_publish) return { error: "The QR code links to the maker’s public profile. Link a published maker (with consent) to this product first, or untick the QR option." };
  }
  const { error } = await db.from(PRODUCT_SECTIONS[key].table).upsert({ ...row, product_id: productId, updated_at: new Date().toISOString() }, { onConflict: "product_id" });
  if (error) return { error: error.message };
  refresh(productId);
  redirect(`/admin/products/${productId}?saved=${key}`);
}

export async function addProductImage(form: FormData) {
  await requireStaff();
  const productId = str(form, "product_id");
  const db = await createClient();
  let url = str(form, "url");
  const file = form.get("file");
  if (file instanceof File && file.size) {
    if (file.size > 8 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) redirect(`/admin/products/${productId}?error=${encodeURIComponent("Images must be JPG, PNG or WebP and under 8 MB.")}`);
    const path = `products/${productId}/${crypto.randomUUID()}-${file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-60)}`;
    const { error } = await db.storage.from("catalogue").upload(path, file, { contentType: file.type });
    if (error) redirect(`/admin/products/${productId}?error=${encodeURIComponent(error.message)}`);
    url = db.storage.from("catalogue").getPublicUrl(path).data.publicUrl;
  }
  if (!/^https:\/\//i.test(url)) redirect(`/admin/products/${productId}?error=${encodeURIComponent("Upload an image or give an https:// URL.")}`);
  await db.from("product_images").insert({ product_id: productId, url, alt: str(form, "alt"), kind: str(form, "kind") || "product", sort_order: Number(str(form, "sort_order")) || 0 });
  refresh(productId);
}

export async function removeProductImage(form: FormData) {
  await requireStaff();
  const db = await createClient();
  await db.from("product_images").delete().eq("id", str(form, "id"));
  refresh(str(form, "product_id"));
}

/** Replace the product's collection memberships with the ticked set. */
export async function setProductCollections(form: FormData) {
  await requireStaff();
  const productId = str(form, "product_id");
  const ids = form.getAll("collection_id").map(String);
  const db = await createClient();
  await db.from("product_collections").delete().eq("product_id", productId);
  if (ids.length) await db.from("product_collections").insert(ids.map((collection_id) => ({ product_id: productId, collection_id })));
  refresh(productId);
  redirect(`/admin/products/${productId}?saved=collections`);
}

export async function setProductPersonalisation(form: FormData) {
  await requireStaff();
  const productId = str(form, "product_id");
  const db = await createClient();
  const ids = form.getAll("option_id").map(String);
  const rows = ids.map((option_id) => {
    const price = str(form, `price_${option_id}`);
    const lead = str(form, `lead_${option_id}`);
    return { product_id: productId, option_id, price_override: price === "" ? null : Number(price), lead_days_override: lead === "" ? null : Number(lead) };
  });
  await db.from("product_personalisation_options").delete().eq("product_id", productId);
  if (rows.length) {
    const { error } = await db.from("product_personalisation_options").insert(rows);
    if (error) redirect(`/admin/products/${productId}?error=${encodeURIComponent(error.message)}`);
  }
  refresh(productId);
  redirect(`/admin/products/${productId}?saved=personalisation`);
}

export async function setGiftSetMembership(form: FormData) {
  await requireStaff();
  const productId = str(form, "product_id");
  const setId = str(form, "gift_set_id");
  const qty = Math.max(0, Math.floor(Number(str(form, "qty")) || 0));
  const db = await createClient();
  if (!setId) return;
  if (qty === 0) await db.from("gift_set_items").delete().eq("gift_set_id", setId).eq("product_id", productId);
  else await db.from("gift_set_items").upsert({ gift_set_id: setId, product_id: productId, qty }, { onConflict: "gift_set_id,product_id" });
  refresh(productId);
}
