import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { getProvider } from "@/lib/ai/provider";

/** Sections whose menu links stay hidden until the public has something to see there. */
const load = unstable_cache(
  async () => {
    // Signed-out access on purpose: staff can see drafts, but a draft shouldn't bring the link back.
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    const [makers, gifts] = await Promise.all([
      db.from("makers").select("id").limit(1),
      db.from("catalogue_products").select("id").eq("category_group", "beyond_the_ordinary").limit(1),
    ]);
    if (makers.error || gifts.error) throw new Error((makers.error ?? gifts.error)!.message);
    return [...(gifts.data.length ? [] : ["/beyond-the-ordinary"]), ...(makers.data.length ? [] : ["/makers"])];
  },
  ["empty-nav-sections"],
  { revalidate: 60 },
);

/** The AI consultant is only promoted once it can answer. */
export const aiReady = () => getProvider().status().ready;

/** Paths to leave out of menus. If the check fails, nothing is hidden. */
export const emptySections = cache(async (): Promise<string[]> => [
  ...(await load().catch(() => [])),
  ...(aiReady() ? [] : ["/consultant"]),
]);
