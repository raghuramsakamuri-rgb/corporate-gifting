"use client";
/* eslint-disable @next/next/no-img-element */
import { photo } from "@/lib/photo";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useBox, clearBox, type BoxLine } from "./box-store";
import { saveGiftBox, estimateBox } from "@/app/actions/gift-box";
import { EnquiryForm } from "./enquiry-form";
import { EstimateView } from "./estimate-view";
import { formatINR } from "@/lib/format";
import type { PersonalisationOption } from "@/lib/types";
import type { EstimateResult } from "@/lib/fulfilment/estimate";

interface Packaging { id: string; name: string; description: string | null; price_inr: number | null; supports_brand_colours: boolean }

export function GiftBoxBuilder({ productOptions, packagingOptions, packaging, signedIn, defaults }: {
  productOptions: PersonalisationOption[];
  packagingOptions: PersonalisationOption[];
  packaging: Packaging[];
  signedIn: boolean;
  defaults: Record<string, string>;
}) {
  const { box, update } = useBox();
  const [savedId, setSavedId] = useState<string | null>(null);
  const [guestQuote, setGuestQuote] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<EstimateResult | null>(null);
  const [location, setLocation] = useState("");
  const [requiredBy, setRequiredBy] = useState("");
  const [pending, start] = useTransition();

  const setLine = (id: string, fn: (l: BoxLine) => BoxLine) => update((b) => ({ ...b, lines: b.lines.map((l) => (l.productId === id ? fn(l) : l)) }));
  const removeLine = (id: string) => update((b) => ({ ...b, lines: b.lines.filter((l) => l.productId !== id) }));

  // ---- pricing (indicative, from catalogue prices) ----
  const optionPrice = (o: PersonalisationOption | undefined) => (o?.price_inr === null || o?.price_inr === undefined ? null : Number(o.price_inr));
  let unpriced = false;
  let perBox = 0;
  let perOrder = 0;
  for (const l of box.lines) {
    if (l.priceInr === null) unpriced = true;
    perBox += (l.priceInr ?? 0) * l.qtyPerBox;
    if (l.storyCard) perBox += l.storyCardPriceInr ?? 0;
    for (const p of l.personalisation) {
      const o = productOptions.find((x) => x.id === p.optionId);
      const price = optionPrice(o);
      if (price === null) unpriced = true;
      else if (o!.price_basis === "per_unit") perBox += price * l.qtyPerBox;
      else perOrder += price;
    }
  }
  const pack = packaging.find((p) => p.id === box.packagingOptionId);
  if (pack) {
    if (pack.price_inr === null) unpriced = true;
    else perBox += Number(pack.price_inr);
  }
  for (const p of box.packaging) {
    const o = packagingOptions.find((x) => x.id === p.optionId);
    const price = optionPrice(o);
    if (price === null) unpriced = true;
    else if (o!.price_basis === "per_unit") perBox += price;
    else perOrder += price;
  }
  const total = perBox * box.quantity + perOrder;

  const payload = () => ({
    name: box.name,
    quantity: box.quantity,
    packagingOptionId: box.packagingOptionId,
    brandColours: box.brandColours,
    packaging: box.packaging.map((p) => ({ optionId: p.optionId, value: p.value })),
    greetingMessage: box.greetingMessage,
    lines: box.lines.map((l) => ({ productId: l.productId, qtyPerBox: l.qtyPerBox, storyCard: l.storyCard, personalisation: l.personalisation.map((p) => ({ optionId: p.optionId, value: p.value })) })),
    aiRecommendationId: box.aiRecommendationId,
  });

  if (!box.lines.length && !savedId) {
    return (
      <div className="empty-state">
        <p>Your box is empty.</p>
        <div className="btn-row" style={{ justifyContent: "center" }}>
          <Link className="btn" href="/catalogue">Browse the catalogue</Link>
          <Link className="btn btn--outline" href="/consultant">Ask the AI consultant</Link>
        </div>
      </div>
    );
  }

  // Plain-text summary of the box, sent with a guest enquiry so the team sees exactly what was built.
  const boxSummary = () => {
    const pack = packaging.find((p) => p.id === box.packagingOptionId);
    const lines = [
      `Gift box: ${box.name} — ${box.quantity} boxes`,
      "",
      "In each box:",
      ...box.lines.map((l) => {
        const extras = [
          l.storyCard ? "story card" : "",
          ...l.personalisation.filter((p) => p.value.trim()).map((p) => `${p.name}: ${p.value.trim()}`),
        ].filter(Boolean);
        return `• ${l.name} × ${l.qtyPerBox}${extras.length ? ` (${extras.join("; ")})` : ""}`;
      }),
      pack ? `Packaging: ${pack.name}` : "",
      box.brandColours.length ? `Brand colours: ${box.brandColours.join(", ")}` : "",
      ...box.packaging.filter((p) => p.value.trim()).map((p) => `${p.name}: ${p.value.trim()}`),
      box.greetingMessage.trim() ? `Greeting card: ${box.greetingMessage.trim()}` : "",
    ].filter((x, i) => x !== "" || i === 1);
    return lines.join("\n").slice(0, 2900);
  };

  if (guestQuote) {
    return (
      <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
        <div className="notice">Add your details and we&apos;ll send a quotation for this box. Your box contents are already filled in below — no account needed.</div>
        <EnquiryForm defaults={{ ...defaults, kind: "gift_box", recipient_count: String(box.quantity), delivery_location: location, required_by: requiredBy, message: boxSummary() }} />
        <button type="button" className="linkish" onClick={() => setGuestQuote(false)}>← Back to my box</button>
      </div>
    );
  }

  if (savedId) {
    return (
      <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
        <div className="notice notice--success">Your box is saved to your account. Send it to our team for a quotation:</div>
        <EnquiryForm defaults={{ ...defaults, kind: "gift_box", gift_box_id: savedId, recipient_count: String(box.quantity), delivery_location: location, required_by: requiredBy, message: `Gift box: ${box.name}` }} />
        <button type="button" className="linkish" onClick={() => { clearBox(); setSavedId(null); }}>Start a new box</button>
      </div>
    );
  }

  return (
    <div className="builder">
      <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
        <div className="card">
          <p className="card__title">1 · What goes in the box</p>
          {box.lines.map((l) => (
            <div key={l.productId} className="box-line">
              <div className="stack" style={{ "--gap": "0.5rem" } as React.CSSProperties}>
                <div className="row">
                  {l.imageUrl ? <img src={photo(l.imageUrl, 160, "product")} alt="" width={48} height={48} style={{ borderRadius: 8, objectFit: "cover", width: 48, height: 48 }} /> : null}
                  <div>
                    <Link href={`/products/${l.slug}`}><strong>{l.name}</strong></Link>
                    <div className="small muted">{formatINR(l.priceInr)} each</div>
                  </div>
                </div>
                {l.storyCardAvailable && (
                  <label className="check small">
                    <input type="checkbox" checked={l.storyCard} onChange={(e) => setLine(l.productId, (x) => ({ ...x, storyCard: e.target.checked }))} />
                    Include the story card{l.storyCardPriceInr ? ` (+${formatINR(l.storyCardPriceInr)})` : ""} · <Link href={`/products/${l.slug}`}>preview</Link>
                  </label>
                )}
                <details className="small">
                  <summary>Personalise this item ({l.personalisation.length})</summary>
                  <div className="stack mt-1" style={{ "--gap": "0.5rem" } as React.CSSProperties}>
                    {productOptions.map((o) => {
                      const current = l.personalisation.find((p) => p.optionId === o.id);
                      return (
                        <label key={o.id} className="field">
                          <span className="small"><strong>{o.name}</strong> {o.price_inr !== null ? `· ${formatINR(o.price_inr)} ${o.price_basis === "per_unit" ? "each" : "per order"}` : "· quoted"}{o.requires_artwork ? " · artwork shared after quotation" : ""}</span>
                          <input
                            value={current?.value ?? ""}
                            maxLength={o.max_chars ?? 200}
                            placeholder={o.input_type === "file" ? "Describe the artwork (e.g. 'logo, one colour')" : "Leave blank to skip"}
                            onChange={(e) => {
                              const value = e.target.value;
                              setLine(l.productId, (x) => ({
                                ...x,
                                personalisation: value ? [...x.personalisation.filter((p) => p.optionId !== o.id), { optionId: o.id, name: o.name, value }] : x.personalisation.filter((p) => p.optionId !== o.id),
                              }));
                            }}
                          />
                        </label>
                      );
                    })}
                    <span className="tiny muted">For different names or messages per recipient, you can upload a spreadsheet after your order is confirmed.</span>
                  </div>
                </details>
              </div>
              <div className="stack" style={{ justifyItems: "end", "--gap": "0.5rem" } as React.CSSProperties}>
                <div className="qty" aria-label="Quantity per box">
                  <button type="button" onClick={() => setLine(l.productId, (x) => ({ ...x, qtyPerBox: Math.max(1, x.qtyPerBox - 1) }))} aria-label="Fewer">−</button>
                  <span>{l.qtyPerBox}</span>
                  <button type="button" onClick={() => setLine(l.productId, (x) => ({ ...x, qtyPerBox: Math.min(20, x.qtyPerBox + 1) }))} aria-label="More">+</button>
                </div>
                <button type="button" className="linkish small" onClick={() => removeLine(l.productId)}>Remove</button>
              </div>
            </div>
          ))}
          <p className="mt-1 mb-0"><Link href="/catalogue" className="link-arrow">Add more pieces</Link></p>
        </div>

        <div className="card">
          <p className="card__title">2 · Packaging</p>
          <div className="stack">
            {packaging.length ? (
              <div className="grid grid--2">
                {packaging.map((p) => (
                  <label key={p.id} className="card check" style={{ cursor: "pointer", borderColor: box.packagingOptionId === p.id ? "var(--gold-500)" : undefined }}>
                    <input type="radio" name="packaging" checked={box.packagingOptionId === p.id} onChange={() => update((b) => ({ ...b, packagingOptionId: p.id }))} />
                    <span><strong>{p.name}</strong><br /><span className="small muted">{p.description}</span><br /><span className="price">{formatINR(p.price_inr)}</span></span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="small muted mb-0">Packaging is designed with you after your enquiry.</p>
            )}
            <div className="field">
              <label>Brand colours</label>
              <div className="row">
                {box.brandColours.map((c, i) => (
                  <span key={i} className="row" style={{ "--gap": "0.3rem" } as React.CSSProperties}>
                    <input type="color" value={c} aria-label={`Brand colour ${i + 1}`} onChange={(e) => update((b) => ({ ...b, brandColours: b.brandColours.map((x, j) => (j === i ? e.target.value : x)) }))} />
                    <button type="button" className="linkish tiny" onClick={() => update((b) => ({ ...b, brandColours: b.brandColours.filter((_, j) => j !== i) }))}>remove</button>
                  </span>
                ))}
                {box.brandColours.length < 6 && <button type="button" className="btn btn--outline btn--sm" onClick={() => update((b) => ({ ...b, brandColours: [...b.brandColours, "#5a1a2d"] }))}>+ Add colour</button>}
              </div>
            </div>
            {packagingOptions.filter((o) => o.kind !== "brand_colours" && o.kind !== "story_card").map((o) => {
              const current = box.packaging.find((p) => p.optionId === o.id);
              return (
                <label key={o.id} className="field">
                  <span className="small"><strong>{o.name}</strong> {o.price_inr !== null ? `· ${formatINR(o.price_inr)} ${o.price_basis === "per_unit" ? "per box" : "per order"}` : "· quoted"}</span>
                  {o.input_type === "toggle" ? (
                    <input type="checkbox" checked={Boolean(current)} onChange={(e) => update((b) => ({ ...b, packaging: e.target.checked ? [...b.packaging, { optionId: o.id, name: o.name, value: "yes" }] : b.packaging.filter((p) => p.optionId !== o.id) }))} />
                  ) : (
                    <input
                      value={current?.value ?? ""}
                      maxLength={o.max_chars ?? 400}
                      placeholder={o.input_type === "file" ? "Describe what you'd like — artwork is shared after quotation" : "Leave blank to skip"}
                      onChange={(e) => {
                        const value = e.target.value;
                        update((b) => ({ ...b, packaging: value ? [...b.packaging.filter((p) => p.optionId !== o.id), { optionId: o.id, name: o.name, value }] : b.packaging.filter((p) => p.optionId !== o.id) }));
                      }}
                    />
                  )}
                </label>
              );
            })}
          </div>
        </div>

        <div className="card">
          <p className="card__title">3 · Delivery feasibility</p>
          <div className="form-grid">
            <div className="field"><label htmlFor="loc">Delivery location</label><input id="loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, State" /></div>
            <div className="field"><label htmlFor="by">Needed by</label><input id="by" type="date" value={requiredBy} onChange={(e) => setRequiredBy(e.target.value)} /></div>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn--outline btn--sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  setEstimate(
                    await estimateBox({
                      lines: box.lines.map((l) => ({ productId: l.productId, qtyPerBox: l.qtyPerBox, personalised: l.personalisation.length > 0 })),
                      quantity: box.quantity,
                      location,
                      requiredBy: requiredBy || null,
                      personalisationOptionIds: [...new Set(box.lines.flatMap((l) => l.personalisation.map((p) => p.optionId)))],
                    }),
                  );
                })
              }
            >
              {pending ? "Checking…" : "Check delivery estimate"}
            </button>
          </div>
          {estimate && <div className="mt-1"><EstimateView result={estimate} /></div>}
        </div>
      </div>

      <aside className="builder__summary card stack">
        <div className="field">
          <label htmlFor="boxname">Box name</label>
          <input id="boxname" value={box.name} maxLength={120} onChange={(e) => update((b) => ({ ...b, name: e.target.value }))} />
        </div>
        <div className="field">
          <label htmlFor="boxqty">Number of boxes</label>
          <input id="boxqty" type="number" min={1} value={box.quantity} onChange={(e) => update((b) => ({ ...b, quantity: Math.max(1, Number(e.target.value) || 1) }))} />
        </div>
        <div className="field">
          <label htmlFor="greet">Greeting card message</label>
          <textarea id="greet" maxLength={600} value={box.greetingMessage} onChange={(e) => update((b) => ({ ...b, greetingMessage: e.target.value }))} style={{ minHeight: 80 }} />
        </div>
        {unpriced && perBox === 0 && total === 0 ? (
          <div className="concept__price">
            <div><strong>Price on request</strong><span>for {box.quantity} boxes — we&apos;ll quote after reviewing your box</span></div>
          </div>
        ) : (
          <div className="concept__price">
            <div><strong>{formatINR(perBox)}</strong><span>per box{unpriced ? " + quoted items" : ""}</span></div>
            <div><strong>{formatINR(total)}</strong><span>for {box.quantity} boxes{unpriced ? " + quoted items" : ""}</span></div>
          </div>
        )}
        <p className="tiny muted mb-0">Indicative, before GST and delivery, from current catalogue prices. Your quotation confirms the final price.</p>
        {error && <div className="notice notice--error">{error}</div>}
        {signedIn ? (
          <button
            type="button"
            className="btn btn--block"
            disabled={pending}
            onClick={() => start(async () => {
              setError(null);
              const r = await saveGiftBox(payload());
              if (r.error) setError(r.error);
              else setSavedId(r.id!);
            })}
          >
            Save & request a quotation
          </button>
        ) : (
          <>
            <button type="button" className="btn btn--block" onClick={() => { setError(null); setGuestQuote(true); }}>Request a quotation</button>
            <p className="tiny muted mb-0" style={{ textAlign: "center" }}>
              No account needed. <Link href="/login?next=/gift-box">Sign in</Link> to save boxes and track orders.
            </p>
          </>
        )}
      </aside>
    </div>
  );
}
