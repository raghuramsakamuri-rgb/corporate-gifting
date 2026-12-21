import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { isStaffRole } from "@/lib/auth";
import type { Profile } from "@/lib/types";

export type AiAccessStatus = "none" | "pending" | "approved" | "denied" | "revoked";
export interface AiAccess {
  status: AiAccessStatus;
  dailyLimit: number;
  usedToday: number;
  company: string | null;
  purpose: string | null;
  adminNote: string | null;
}

/** Midnight today in India (IST, UTC+5:30), as an ISO timestamp. */
export function startOfTodayIST(now = new Date()) {
  const offset = 330 * 60 * 1000;
  const ist = new Date(now.getTime() + offset);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - offset).toISOString();
}

/** How many consultant requests (briefs and refinements) a user has made today. */
export async function countAiRequestsToday(userId: string) {
  const db = createServiceClient();
  const { count } = await db
    .from("ai_gifting_messages")
    .select("id, ai_gifting_sessions!inner(user_id)", { count: "exact", head: true })
    .eq("ai_gifting_sessions.user_id", userId)
    .eq("role", "user")
    .gte("created_at", startOfTodayIST());
  return count ?? 0;
}

export async function getAiAccess(userId: string): Promise<AiAccess> {
  const db = createServiceClient();
  const [{ data }, usedToday] = await Promise.all([
    db.from("ai_access").select("status, daily_limit, company, purpose, admin_note").eq("user_id", userId).maybeSingle(),
    countAiRequestsToday(userId),
  ]);
  return {
    status: (data?.status as AiAccessStatus) ?? "none",
    dailyLimit: data?.daily_limit ?? 0,
    usedToday,
    company: data?.company ?? null,
    purpose: data?.purpose ?? null,
    adminNote: data?.admin_note ?? null,
  };
}

/**
 * May this user run the consultant right now? Staff always can. Customers need
 * an approved request and must be under their daily limit.
 */
export async function checkAiAllowed(userId: string, profile: Profile | null): Promise<{ ok: true } | { ok: false; error: string }> {
  if (isStaffRole(profile)) return { ok: true };
  const a = await getAiAccess(userId);
  if (a.status !== "approved") return { ok: false, error: "Your access to the AI consultant hasn't been approved yet." };
  if (a.usedToday >= a.dailyLimit) {
    return { ok: false, error: `You've used all ${a.dailyLimit} AI requests for today. Your limit resets at midnight, or send your brief to our team.` };
  }
  return { ok: true };
}
