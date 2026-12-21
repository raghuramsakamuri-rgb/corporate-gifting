import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatINR, humanise } from "@/lib/format";
import { EntityForm } from "@/components/admin/entity-form";
import { PRODUCT_SECTIONS, type SectionKey } from "@/lib/admin/products";
import { addProductImage, removeProductImage, saveProductSection, setGiftSetMembership, setProductCollections, setProductPersonalisation } from "@/app/actions/admin-products";
import { StoryCardPreview } from "@/components/story-card";
import { DirectUpload } from "@/components/direct-upload";

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;
type RefOptions = Record<string, { id: string; label: string }[]>;

async function loadRefs(db: Awaited<ReturnType<typeof createClient>>, key: SectionKey): Promise<RefOptions> {
  // Load every dropdown's options at the same time rather than one after another.
  const fields = PRODUCT_SECTIONS[key].fields.filter((x) => x.type === "ref");
  const lists = await Promise.all(fields.map(async (f) => {
    let q = db.from(f.ref!.table).select(`id, ${f.ref!.label}`).order(f.ref!.label);
    if (f.ref!.filter) q = q.eq(f.ref!.filter[0], f.ref!.filter[1]);
    const { data } = await q;
    return ((data ?? []) as unknown as Record<string, string>[]).map((r) => ({ id: r.id, label: r[f.ref!.label] }));
  }));
  return Object.fromEntries(fields.map((f, i) => [f.name, lists[i]]));
}

export default async function ProductEditor({ params, searchParams }: { params: P; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const db = await createClient();
  const isNew = id === "new";
  const [productRes, baseRefs] = await Promise.all([
    isNew ? Promise.resolve({ data: null }) : db.from("products").select("*, makers(name, slug, is_published)").eq("id", id).maybeSingle(),
    loadRefs(db, "base"),
  ]);
  const product = productRes.data;
  if (!isNew && !product) notFound();
  const saved = sp.saved ? <div className="notice notice--success" role="status">Saved.</div> : null;

  if (isNew || !product) {
    return (
      <div className="stack" style={{ maxWidth: 980 }}>
        <Link href="/admin/products" className="small">← Products</Link>
        <h1 className="mb-0">New product</h1>
        <p className="small muted mb-0">Save the basics first; story, images, story card and personalisation open once the product exists.</p>
        <EntityForm entity="product" def={PRODUCT_SECTIONS.base} row={null} refOptions={baseRefs} action={saveProductSection} hidden={{ __section: "base" }} />
      </div>
    );
  }

  const [story, experience, card, images, collections, memberships, options, links, sets, setItems, storyRefs, sourcing] = await Promise.all([
    db.from("product_stories").select("*").eq("product_id", id).maybeSingle(),
    db.from("product_experiences").select("*").eq("product_id", id).maybeSingle(),
    db.from("story_cards").select("*").eq("product_id", id).maybeSingle(),
    db.from("product_images").select("*").eq("product_id", id).order("sort_order"),
    db.from("collections").select("id, name, kind").order("kind").order("sort_order"),
    db.from("product_collections").select("collection_id").eq("product_id", id),
    db.from("personalisation_options").select("id, name, scope, price_inr, lead_days").eq("is_active", true).order("sort_order"),
    db.from("product_personalisation_options").select("*").eq("product_id", id),
    db.from("gift_sets").select("id, name").order("name"),
    db.from("gift_set_items").select("gift_set_id, qty").eq("product_id", id),
    loadRefs(db, "story"),
    db.from("sourcing_options").select("vendor_id, vendor_name, unit_cost_inr, lead_days, gross_margin_pct, is_preferred, is_active").eq("product_id", id),
  ]);
  const member = new Set((memberships.data ?? []).map((m) => m.collection_id));
  const linked = new Map((links.data ?? []).map((l) => [l.option_id, l]));
  const inSet = new Map((setItems.data ?? []).map((s) => [s.gift_set_id, s.qty]));
  const maker = product.makers as { name: string; slug: string; is_published: boolean } | null;
  const section = (key: SectionKey, row: Record<string, unknown> | null, refs: RefOptions = {}) => (
    <section id={key} className="stack">
      <h2 className="mb-0">{PRODUCT_SECTIONS[key].title}</h2>
      {PRODUCT_SECTIONS[key].description && <p className="small muted mb-0">{PRODUCT_SECTIONS[key].description}</p>}
      {sp.saved === key && saved}
      <EntityForm entity="product" def={PRODUCT_SECTIONS[key]} row={row ? { ...row, id: key === "base" ? id : "x" } : null} refOptions={refs} action={saveProductSection}
        hidden={key === "base" ? { __section: key } : { __section: key, product_id: id }} />
    </section>
  );

  return (
    <div className="stack" style={{ maxWidth: 1040, "--gap": "2rem" } as React.CSSProperties}>
      <Link href="/admin/products" className="small">← Products</Link>
      <div className="row row--between">
        <div><h1 className="mb-0">{product.name}</h1><p className="small muted mb-0">{formatINR(product.price_inr)} · {humanise(product.stock_status)} · {product.is_published ? "Published" : "Draft"}{maker && <> · maker {maker.name}{!maker.is_published && " (profile not published)"}</>}</p></div>
        {product.is_published && <Link href={`/products/${product.slug}`} target="_blank" className="small">View on site ↗</Link>}
      </div>
      <nav className="chips small">{["base", "images", "story", "story_card", "experience", "collections", "personalisation", "gift-sets", "sourcing"].map((k) => <a key={k} className="chip" href={`#${k}`}>{humanise(k === "base" ? "product" : k)}</a>)}</nav>
      {sp.error && <div className="notice notice--error" role="alert">{sp.error}</div>}

      {section("base", product, baseRefs)}

      <section id="images" className="stack">
        <h2 className="mb-0">Images</h2>
        <div className="thumbs">
          {images.data?.map((im) => (
            <figure key={im.id} className="stack" style={{ "--gap": ".25rem", margin: 0 } as React.CSSProperties}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.url} alt={im.alt} />
              <span className="tiny muted">{humanise(im.kind)} · {im.sort_order}</span>
              <form action={removeProductImage}><input type="hidden" name="id" value={im.id} /><input type="hidden" name="product_id" value={id} /><ConfirmButton message="Remove this image?" className="link-btn tiny">Remove</ConfirmButton></form>
            </figure>
          ))}
        </div>
        <form action={addProductImage} className="card filters">
          <input type="hidden" name="product_id" value={id} />
          <DirectUpload bucket="catalogue" folder={`products/${id}`} name="file" label="Upload" accept="image/jpeg,image/png,image/webp" maxMB={8} />
          <div className="field"><label htmlFor="iu">…or image URL</label><input id="iu" name="url" type="url" placeholder="https://" /></div>
          <div className="field"><label htmlFor="ia">Alt text</label><input id="ia" name="alt" required /></div>
          <div className="field"><label htmlFor="ik">Kind</label><select id="ik" name="kind">{["product", "detail", "in_use", "maker", "packaging"].map((k) => <option key={k} value={k}>{humanise(k)}</option>)}</select></div>
          <div className="field"><label htmlFor="io">Order</label><input id="io" name="sort_order" type="number" defaultValue={images.data?.length ?? 0} /></div>
          <button className="btn btn--outline btn--sm">Add image</button>
        </form>
        <p className="tiny muted mb-0">Use your own photography or images you are licensed to use. “Maker” images should only show people who have agreed to appear.</p>
      </section>

      {section("story", story.data, storyRefs)}

      <div className="two-col">
        {section("story_card", card.data ?? { include_qr: false, is_active: true, maker_name: maker?.name ?? null, heading: product.name })}
        {card.data && (
          <div className="stack">
            <p className="small muted mb-0">Preview (as shown in the gift box builder)</p>
            <StoryCardPreview card={card.data} makerSlug={maker?.is_published ? maker.slug : null} />
          </div>
        )}
      </div>

      {section("experience", experience.data)}

      <section id="collections" className="stack">
        <h2 className="mb-0">Collections</h2>
        <form action={setProductCollections} className="card stack">
          <input type="hidden" name="product_id" value={id} />
          {sp.saved === "collections" && saved}
          {["regional", "experiential", "occasion", "curated"].map((kind) => {
            const list = (collections.data ?? []).filter((c) => c.kind === kind);
            if (!list.length) return null;
            return (
              <fieldset key={kind} className="checks"><legend className="small"><strong>{humanise(kind)}</strong></legend>
                <div className="grid grid--3">{list.map((c) => <label key={c.id} className="check small"><input type="checkbox" name="collection_id" value={c.id} defaultChecked={member.has(c.id)} /> {c.name}</label>)}</div>
              </fieldset>
            );
          })}
          <div><button className="btn btn--sm">Save collections</button></div>
        </form>
      </section>

      <section id="personalisation" className="stack">
        <h2 className="mb-0">Personalisation options</h2>
        <form action={setProductPersonalisation} className="card stack">
          <input type="hidden" name="product_id" value={id} />
          {sp.saved === "personalisation" && saved}
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Offer</th><th>Option</th><th>Scope</th><th className="num">Default price</th><th>Price override ₹</th><th>Lead days override</th></tr></thead>
            <tbody>{options.data?.map((o) => {
              const l = linked.get(o.id);
              return (
                <tr key={o.id}>
                  <td><input type="checkbox" name="option_id" value={o.id} defaultChecked={Boolean(l)} aria-label={`Offer ${o.name}`} /></td>
                  <td>{o.name}</td><td className="small">{humanise(o.scope)}</td>
                  <td className="num">{o.price_inr === null ? "Quoted" : formatINR(o.price_inr, true)}</td>
                  <td><input name={`price_${o.id}`} type="number" min="0" step="0.01" defaultValue={l?.price_override ?? ""} style={{ width: 110 }} aria-label="Price override" /></td>
                  <td><input name={`lead_${o.id}`} type="number" min="0" defaultValue={l?.lead_days_override ?? ""} style={{ width: 90 }} aria-label="Lead days override" /></td>
                </tr>
              );
            })}</tbody>
          </table></div>
          <div><button className="btn btn--sm">Save personalisation</button></div>
        </form>
      </section>

      <section id="gift-sets" className="stack">
        <h2 className="mb-0">Gift sets</h2>
        <p className="small muted mb-0">Set a quantity to include this product in a curated set; 0 removes it. <Link href="/admin/manage/gift_sets">Manage gift sets</Link></p>
        <div className="stack" style={{ "--gap": ".5rem" } as React.CSSProperties}>
          {sets.data?.map((s) => (
            <form key={s.id} action={setGiftSetMembership} className="row">
              <input type="hidden" name="product_id" value={id} /><input type="hidden" name="gift_set_id" value={s.id} />
              <span style={{ minWidth: 240 }}>{s.name}</span>
              <input name="qty" type="number" min="0" defaultValue={inSet.get(s.id) ?? 0} style={{ width: 80 }} aria-label={`Quantity in ${s.name}`} />
              <button className="btn btn--ghost btn--sm">Set</button>
            </form>
          ))}
          {!sets.data?.length && <p className="small muted">No gift sets yet.</p>}
        </div>
      </section>

      <section id="sourcing" className="stack">
        <h2 className="mb-0">Sourcing (internal)</h2>
        {sourcing.data?.length ? (
          <ul className="small">{sourcing.data.map((s) => <li key={s.vendor_id}><Link href={`/admin/vendors/${s.vendor_id}`}>{s.vendor_name}</Link> · {formatINR(s.unit_cost_inr, true)} · {s.lead_days ?? "?"} days · margin {s.gross_margin_pct ?? "—"}%{s.is_preferred ? " · preferred" : ""}{!s.is_active ? " · inactive" : ""}</li>)}</ul>
        ) : <p className="small muted">No vendors linked. Add sourcing from a <Link href="/admin/vendors">vendor’s page</Link> so the estimator knows lead times.</p>}
      </section>
    </div>
  );
}
