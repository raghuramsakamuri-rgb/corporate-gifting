"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getSession, getPrimaryOrg } from "@/lib/auth";
import { BriefSchema } from "@/lib/ai/schema";
import { consult } from "@/lib/ai/consultant";
import { getProvider } from "@/lib/ai/provider";
import { checkAiAllowed } from "@/lib/ai/access";

export type ConsultState = { error?: string };

export async function startConsultation(_prev: ConsultState, form: FormData): Promise<ConsultState> {
  const { user, profile } = await getSession();
  if (!user) return { error: "Please sign in to use the consultant." };
  if (!getProvider().status().ready) return { error: "The AI consultant is not connected yet." };
  const allowed = await checkAiAllowed(user.id, profile);
  if (!allowed.ok) return { error: allowed.error };
  const raw = Object.fromEntries(form);
  const parsed = BriefSchema.safeParse({ ...raw, preferred_categories: form.getAll("preferred_categories").map(String) });
  if (!parsed.success) return { error: "Please check your brief — some values look invalid." };
  const org = await getPrimaryOrg(user.id);
  const db = createServiceClient();
  const { data: session, error } = await db
    .from("ai_gifting_sessions")
    .insert({ user_id: user.id, org_id: org?.org_id ?? null, brief: parsed.data, title: parsed.data.occasion ? `${parsed.data.occasion} — ${parsed.data.company_name || "brief"}` : null })
    .select("id")
    .single();
  if (error || !session) return { error: "Could not start the consultation." };
  const result = await consult(session.id, user.id, "Please propose gifting concepts for this brief.");
  if (!result.ok && result.kind !== "invalid_output") {
    // The session and its notice are saved; show them on the session page.
  }
  redirect(`/consultant?session=${session.id}`);
}

export async function refineConsultation(_prev: ConsultState, form: FormData): Promise<ConsultState> {
  const { user, profile } = await getSession();
  if (!user) return { error: "Please sign in." };
  const allowed = await checkAiAllowed(user.id, profile);
  if (!allowed.ok) return { error: allowed.error };
  const sessionId = String(form.get("session_id"));
  const message = String(form.get("message") ?? "").trim().slice(0, 1500);
  if (!message) return { error: "Tell the consultant what you'd like to change." };
  const result = await consult(sessionId, user.id, message);
  revalidatePath("/consultant");
  return result.ok ? {} : { error: result.error };
}

export async function setConceptSaved(id: string, saved: boolean) {
  const db = await createClient();
  const { error } = await db.from("ai_gifting_recommendations").update({ is_saved: saved }).eq("id", id);
  revalidatePath("/consultant");
  revalidatePath("/account/concepts");
  return { ok: !error };
}
