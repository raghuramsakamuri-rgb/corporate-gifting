import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Profile } from "@/lib/types";

export const getSession = cache(async () => {
  if (!isSupabaseConfigured()) return { user: null, profile: null as Profile | null };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  return { user: data.user, profile: (profile as Profile | null) ?? null };
});

export async function requireUser(next = "/account") {
  const s = await getSession();
  if (!s.user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return s as { user: NonNullable<typeof s.user>; profile: Profile | null };
}

export const isStaffRole = (p: Profile | null) => p?.role === "staff" || p?.role === "admin";

export async function requireStaff() {
  const s = await requireUser("/admin");
  if (!isStaffRole(s.profile)) redirect("/account?denied=admin");
  return s;
}

export async function requireAdmin() {
  const s = await requireStaff();
  if (s.profile?.role !== "admin") redirect("/admin?denied=admin-only");
  return s;
}

/** The first organisation the user belongs to (most customers have one). */
export async function getPrimaryOrg(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("organisation_members")
    .select("org_id, member_role, can_manage_recipients, organisations(id, name, industry)")
    .eq("user_id", userId)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  return data as null | {
    org_id: string;
    member_role: string;
    can_manage_recipients: boolean;
    organisations: { id: string; name: string; industry: string | null } | null;
  };
}
