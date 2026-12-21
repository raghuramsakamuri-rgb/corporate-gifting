import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { checkFeasibility, parseLocation } from "@/lib/fulfilment/load";
import { getProvider, ProviderError, type ConsultTurn } from "./provider";
import type { Brief } from "./schema";
import { validateConcepts, type CandidateProduct } from "./validate";

const MAX_CANDIDATES = 120;
const HOURLY_LIMIT = 20;

const SYSTEM_PROMPT = `You are the gifting consultant for ARV Gifting & Co. ARV Gifting & Co is a premium Indian gifting company whose philosophy is "Offer a story, not just a catalogue". You help businesses, HR and marketing teams, event planners and families design meaningful gifts.

How you work:
- Recommend ONLY products from the catalogue provided in the conversation, referring to each by its exact id. If nothing suitable exists, say so plainly and suggest the customer speak to the team; never describe products that are not listed.
- Do not state prices, totals, stock levels or delivery dates. The platform calculates prices and delivery feasibility from live data and shows them next to your concepts.
- Use only the maker, region, craft and impact facts that appear in the catalogue data. Do not invent artisans, origins, certifications, sustainability or social-impact claims.
- Suggest personalisation only from the personalisation options listed.
- By default, propose three distinct concepts at different price points within or around the customer's budget, e.g. a creative/productivity concept, an Indian contemporary or regional-story concept, and an experiential concept. Explain why each suits the occasion.
- When the customer asks for a change, revise the relevant concept(s) and return only those.
- Keep the tone warm, confident and concise. Use Indian English and ₹ where currency is mentioned in general terms.`;

export type ConsultResult =
  | { ok: true; recommendationIds: string[]; reply: string; clarifyingQuestion: string }
  | { ok: false; error: string; kind: string };

async function loadCandidates(brief: Brief): Promise<{ candidates: CandidateProduct[]; text: string }> {
  const db = createServiceClient();
  const { data: rows } = await db
    .from("products")
    .select(
      `id, slug, name, short_description, price_inr, min_order_qty, stock_status, occasions, recipient_types, colours, tags,
       categories(name, group_key),
       makers(name, is_published),
       product_stories(craft_tradition, state, handmade, women_led_source, materials, cultural_significance, collections(name)),
       product_experiences(what_recipient_does, why_memorable, supports_team_interaction, suitable_for),
       product_images(url, sort_order),
       story_cards(is_active),
       product_personalisation_options(personalisation_options(name))`,
    )
    .eq("is_published", true)
    .neq("stock_status", "unavailable")
    .not("price_inr", "is", null)
    .limit(1000);

  type Row = Record<string, unknown> & {
    id: string; slug: string; name: string; price_inr: number | null; min_order_qty: number; stock_status: string;
    short_description: string | null; occasions: string[]; tags: string[]; colours: string[];
  };
  const all = (rows ?? []) as Row[];
  const budget = brief.budget_per_gift ?? (brief.total_budget && brief.recipient_count ? brief.total_budget / brief.recipient_count : null);
  const wanted = (brief.preferred_categories ?? []).map((x) => x.toLowerCase());
  const terms = [brief.occasion, brief.regional_preferences, brief.preferred_experience, brief.industry, brief.recipient_type]
    .join(" ")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3);

  const score = (r: Row) => {
    const hay = JSON.stringify(r).toLowerCase();
    let s = 0;
    if (budget && Number(r.price_inr) <= budget) s += 3;
    if (budget && Number(r.price_inr) > budget) s -= 5;
    for (const t of terms) if (hay.includes(t)) s += 1;
    const cat = (r.categories as { name?: string } | null)?.name?.toLowerCase() ?? "";
    if (wanted.some((w) => cat.includes(w) || hay.includes(w))) s += 2;
    return s;
  };
  const chosen = all.sort((a, b) => score(b) - score(a)).slice(0, MAX_CANDIDATES);

  const candidates: CandidateProduct[] = chosen.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    price_inr: r.price_inr === null ? null : Number(r.price_inr),
    stock_status: r.stock_status,
    min_order_qty: r.min_order_qty,
    image_url: ((r.product_images as { url: string; sort_order: number }[]) ?? []).sort((a, b) => a.sort_order - b.sort_order)[0]?.url ?? null,
  }));

  const lines = chosen.map((r) => {
    const story = (r.product_stories as Record<string, unknown> | null) ?? null;
    const exp = (r.product_experiences as Record<string, unknown> | null) ?? null;
    const maker = r.makers as { name: string; is_published: boolean } | null;
    const opts = ((r.product_personalisation_options as { personalisation_options: { name: string } | null }[]) ?? [])
      .map((o) => o.personalisation_options?.name)
      .filter(Boolean);
    const facts = {
      id: r.id,
      name: r.name,
      category: (r.categories as { name?: string } | null)?.name,
      price_band: priceBand(Number(r.price_inr)),
      description: r.short_description,
      occasions: r.occasions,
      colours: r.colours,
      tags: r.tags,
      maker: maker?.is_published ? maker.name : undefined,
      region: (story?.collections as { name?: string } | null)?.name ?? story?.state,
      craft: story?.craft_tradition,
      handmade: story?.handmade || undefined,
      women_led_source: story?.women_led_source || undefined,
      materials: story?.materials,
      cultural_significance: story?.cultural_significance,
      experience: exp ? { does: exp.what_recipient_does, memorable: exp.why_memorable, team: exp.supports_team_interaction, suitable_for: exp.suitable_for } : undefined,
      story_card_available: hasActiveStoryCard(r.story_cards) || undefined,
      personalisation: opts.length ? opts : undefined,
      lead: r.stock_status === "in_stock" ? "in stock" : r.stock_status.replace(/_/g, " "),
    };
    return JSON.stringify(facts, (_k, v) => (v === null || v === "" || (Array.isArray(v) && !v.length) ? undefined : v));
  });

  const text = lines.length
    ? `CATALOGUE (${lines.length} available products; price_band is indicative only — the platform computes exact prices):\n${lines.join("\n")}`
    : "CATALOGUE: no priced, available products are currently published.";
  return { candidates, text };
}

function hasActiveStoryCard(v: unknown) {
  const list = Array.isArray(v) ? v : v ? [v] : [];
  return list.some((c) => (c as { is_active?: boolean }).is_active);
}

function priceBand(p: number) {
  if (p < 300) return "under ₹300";
  if (p < 700) return "₹300–700";
  if (p < 1200) return "₹700–1,200";
  if (p < 2500) return "₹1,200–2,500";
  return "₹2,500+";
}

function briefToText(brief: Brief) {
  const entries = Object.entries(brief).filter(([, v]) => v !== "" && v !== undefined && !(Array.isArray(v) && !v.length));
  return `CUSTOMER BRIEF:\n${entries.map(([k, v]) => `- ${k.replace(/_/g, " ")}: ${Array.isArray(v) ? v.join(", ") : v}`).join("\n")}`;
}

/** Run one consultation round for a session the caller owns (checked by caller). */
export async function consult(sessionId: string, userId: string, userMessage: string): Promise<ConsultResult> {
  const provider = getProvider();
  const status = provider.status();
  if (!status.ready) return { ok: false, error: "The AI gifting consultant is not connected yet.", kind: "not_configured" };

  const db = createServiceClient();
  const { data: session } = await db.from("ai_gifting_sessions").select("*").eq("id", sessionId).eq("user_id", userId).single();
  if (!session) return { ok: false, error: "Session not found", kind: "not_found" };

  // Simple abuse guard: limit requests per user per hour.
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db
    .from("ai_gifting_messages")
    .select("id, ai_gifting_sessions!inner(user_id)", { count: "exact", head: true })
    .eq("role", "user")
    .eq("ai_gifting_sessions.user_id", userId)
    .gte("created_at", since);
  if ((count ?? 0) >= HOURLY_LIMIT) return { ok: false, error: "You've reached the hourly limit for the consultant. Please try again later or contact the team.", kind: "rate_limited" };

  const brief = session.brief as Brief;
  const { candidates, text: catalogue } = await loadCandidates(brief);

  const { data: history } = await db
    .from("ai_gifting_messages")
    .select("role, content")
    .eq("session_id", sessionId)
    .in("role", ["user", "assistant"])
    .order("created_at");

  await db.from("ai_gifting_messages").insert({ session_id: sessionId, role: "user", content: userMessage });

  // Merge consecutive same-role turns (e.g. a failed earlier attempt) so roles alternate.
  const turns: ConsultTurn[] = [];
  for (const t of [...((history ?? []) as ConsultTurn[]), { role: "user" as const, content: userMessage }]) {
    const prev = turns[turns.length - 1];
    if (prev && prev.role === t.role) prev.content += `\n\n${t.content}`;
    else turns.push({ role: t.role, content: t.content });
  }
  if (turns[0]?.role !== "user") turns.shift();
  // First turn carries the brief.
  turns[0] = { role: "user", content: `${briefToText(brief)}\n\n${turns[0].content}` };

  let result;
  try {
    result = await provider.generate({ system: SYSTEM_PROMPT, catalogue, turns });
  } catch (err) {
    const e = err instanceof ProviderError ? err : new ProviderError("Something went wrong. Please try again.", "unavailable");
    await db.from("ai_gifting_messages").insert({ session_id: sessionId, role: "notice", content: e.message });
    return { ok: false, error: e.message, kind: e.kind };
  }

  const concepts = validateConcepts(result.output, candidates, brief);
  const { data: last } = await db.from("ai_gifting_recommendations").select("round").eq("session_id", sessionId).order("round", { ascending: false }).limit(1).maybeSingle();
  const round = (last?.round ?? 0) + 1;

  const destinations = parseLocation(brief.delivery_location);
  const rows = await Promise.all(
    concepts.map(async (c) => {
      const feasibility = await checkFeasibility({
        items: c.items.map((i) => ({ productId: i.product_id, qtyPerBox: i.qty_per_box })),
        boxes: brief.recipient_count ?? 1,
        destinations,
        requiredBy: brief.required_by || null,
      });
      return { session_id: sessionId, round, ...c, feasibility };
    }),
  );

  // Store the assistant turn as the text the model will see next time.
  const assistantText = JSON.stringify({
    reply: result.output.reply,
    concepts: result.output.concepts.map((c) => ({ title: c.title, items: c.items.map((i) => ({ product_id: i.product_id, qty_per_box: i.qty_per_box })) })),
  });
  await db.from("ai_gifting_messages").insert({ session_id: sessionId, role: "assistant", content: assistantText, usage: result.usage });
  if (!concepts.length && result.output.concepts.length) {
    await db.from("ai_gifting_messages").insert({
      session_id: sessionId,
      role: "notice",
      content: "The suggested products could not be matched to the live catalogue, so no concepts were saved. Try a broader brief or ask the team.",
    });
  }
  let ids: string[] = [];
  if (rows.length) {
    const { data: inserted, error } = await db.from("ai_gifting_recommendations").insert(rows).select("id");
    if (error) return { ok: false, error: "Could not save the concepts.", kind: "db" };
    ids = (inserted ?? []).map((r) => r.id);
  }
  await db.from("ai_gifting_sessions").update({ provider: status.name, model: result.model, title: session.title ?? (concepts[0]?.title || "Gifting concepts") }).eq("id", sessionId);
  return { ok: true, recommendationIds: ids, reply: result.output.reply, clarifyingQuestion: result.output.clarifying_question };
}
