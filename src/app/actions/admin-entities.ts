"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { ENTITIES } from "@/lib/admin/entities";
import { parseEntityForm } from "@/lib/admin/parse";

export async function saveEntity(_p: { error?: string }, form: FormData): Promise<{ error?: string }> {
  await requireStaff();
  const def = ENTITIES[String(form.get("__entity"))];
  if (!def) return { error: "Unknown record type" };
  const id = String(form.get("__id") ?? "");
  const { row, errors } = parseEntityForm(def, form);
  if (errors.length) return { error: errors.join(". ") };
  const db = await createClient();
  const result = id && id !== "new" ? await db.from(def.table).update(row).eq("id", id).select("id").single() : await db.from(def.table).insert(row).select("id").single();
  if (result.error) return { error: result.error.message };
  revalidatePath(`/admin/manage/${form.get("__entity")}`);
  redirect(`/admin/manage/${form.get("__entity")}/${result.data.id}?saved=1`);
}

export async function deleteEntity(form: FormData) {
  await requireStaff();
  const entity = String(form.get("__entity"));
  const def = ENTITIES[entity];
  if (!def) return;
  const db = await createClient();
  const { error } = await db.from(def.table).delete().eq("id", String(form.get("__id")));
  if (error) redirect(`/admin/manage/${entity}/${form.get("__id")}?error=${encodeURIComponent(error.message)}`);
  revalidatePath(`/admin/manage/${entity}`);
  redirect(`/admin/manage/${entity}`);
}
