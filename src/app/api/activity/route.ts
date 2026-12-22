import type { NextRequest } from "next/server";
import sitemap from "@/app/sitemap";
import { activitySchema } from "@/lib/activity";
import { getSession, isStaffRole } from "@/lib/auth";
import { isServiceRoleConfigured } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

const done = () => new Response(null, { status: 204 });

// Only real public pages are counted, so made-up addresses can't fill the reports.
let known: { at: number; paths: Set<string> } | null = null;
async function isPublicPage(path: string) {
  if (!known || Date.now() - known.at > 600_000) {
    known = { at: Date.now(), paths: new Set((await sitemap()).map((p) => new URL(p.url).pathname)) };
  }
  return known.paths.has(path);
}

/** Receives anonymous page activity for the heat maps. Always answers 204. */
export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");
    if (!isServiceRoleConfigured() || !origin || new URL(origin).host !== request.headers.get("host")) return done();
    if (Number(request.headers.get("content-length") ?? 0) > 32_000) return done();
    const text = await request.text();
    if (text.length > 32_000) return done();
    const parsed = activitySchema.safeParse(JSON.parse(text));
    if (!parsed.success || !(await isPublicPage(parsed.data.path))) return done();
    const { profile } = await getSession();
    if (isStaffRole(profile)) return done(); // our own team would skew the picture
    const { path, device, view, reached, clicks } = parsed.data;
    const { error } = await createServiceClient().rpc("record_page_activity", { p_path: path, p_device: device, p_view: view, p_reached: reached, p_clicks: clicks });
    if (error) console.error("[activity]", error.message);
  } catch {
    // Counting visits must never cause trouble for a visitor.
  }
  return done();
}
