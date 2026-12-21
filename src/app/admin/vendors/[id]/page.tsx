import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatINR, humanise } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import {
  addVendorNote, recordSupplierIssue, recordVendorPerformance, recordVendorQuote, removeVendorProduct, resolveSupplierIssue,
  saveVendorProduct, setVendorQuoteStatus, uploadVendorDocument,
} from "@/app/actions/admin-vendors";
import { logCommunication } from "@/app/actions/admin-ops";
import { DirectUpload } from "@/components/direct-upload";

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;
const DIMENSIONS = ["quality", "pricing", "reliability", "communication", "customisation", "capacity"] as const;
const DOC_KINDS = ["gst_certificate", "pan", "msme", "agreement", "bank_details", "catalogue", "certification", "other"];

export default async function VendorWorkspace({ params, searchParams }: { params: P; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const db = await createClient();
  const { data: v } = await db.from("vendors").select("*, makers(name, slug)").eq("id", id).maybeSingle();
  if (!v) notFound();
  const [card, docs, sourcing, quotes, perf, issues, notes, comms, products, orders] = await Promise.all([
    db.from("vendor_scorecards").select("*").eq("vendor_id", id).maybeSingle(),
    db.from("vendor_documents").select("*").eq("vendor_id", id).order("created_at", { ascending: false }),
    db.from("vendor_products").select("*, products(name, price_inr)").eq("vendor_id", id),
    db.from("vendor_quotes").select("*, products(name), orders(ref)").eq("vendor_id", id).order("created_at", { ascending: false }),
    db.from("vendor_performance").select("*, orders(ref)").eq("vendor_id", id).order("created_at", { ascending: false }).limit(20),
    db.from("supplier_issues").select("*, orders(ref), products(name)").eq("vendor_id", id).order("created_at", { ascending: false }),
    db.from("vendor_notes").select("*").eq("vendor_id", id).order("created_at", { ascending: false }),
    db.from("communications_log").select("*").eq("vendor_id", id).order("created_at", { ascending: false }).limit(30),
    db.from("products").select("id, name").order("name").limit(1000),
    db.from("orders").select("id, ref, title").order("created_at", { ascending: false }).limit(100),
  ]);
  const paths = [...(docs.data ?? []).map((d) => d.storage_path), ...(quotes.data ?? []).map((q) => q.document_path).filter(Boolean)] as string[];
  const signed = paths.length ? (await db.storage.from("vendor-files").createSignedUrls(paths, 3600)).data ?? [] : [];
  const url = (p: string) => signed.find((s) => s.path === p)?.signedUrl ?? null;
  const c = card.data;
  const maker = v.makers as { name: string; slug: string } | null;
  const today = new Date().toISOString().slice(0, 10);
  const productOptions = products.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>);
  const orderOptions = orders.data?.map((o) => <option key={o.id} value={o.id}>{o.ref} · {o.title}</option>);

  return (
    <div className="stack" style={{ "--gap": "1.75rem" } as React.CSSProperties}>
      <Link href="/admin/vendors" className="small">← Vendors</Link>
      <div className="row row--between">
        <div>
          <p className="eyebrow mb-0">Vendor · internal</p>
          <h1 className="mb-0">{v.name}</h1>
          <p className="small muted mb-0">{[v.company, v.city, v.state].filter(Boolean).join(" · ")}{maker && <> · public maker profile: <Link href={`/makers/${maker.slug}`}>{maker.name}</Link></>}</p>
        </div>
        <div className="row"><StatusBadge status={v.status} /><Link className="btn btn--outline btn--sm" href={`/admin/manage/vendors/${id}`}>Edit profile</Link></div>
      </div>
      {sp.error && <div className="notice notice--error" role="alert">{sp.error}</div>}
      {sp.ok && <div className="notice notice--success" role="status">{sp.ok}</div>}

      <div className="kpis">
        <div className="kpi"><strong>{c?.reviews ? `${c.overall}/5` : "—"}</strong><span>Overall score</span><span> · {c?.reviews ?? 0} reviews</span></div>
        <div className="kpi"><strong>{c?.on_time_pct != null ? `${c.on_time_pct}%` : "—"}</strong><span>On-time delivery</span></div>
        <div className="kpi"><strong>{c?.qc_pass_pct != null ? `${c.qc_pass_pct}%` : "—"}</strong><span>QC pass rate</span></div>
        <div className="kpi"><strong>{c?.open_issues ?? 0}</strong><span>Open issues</span><span> · {c?.total_issues ?? 0} total</span></div>
      </div>
      {c?.reviews ? <p className="small mb-0">{DIMENSIONS.map((d) => `${humanise(d)} ${c[d] ?? "—"}`).join(" · ")}</p> : null}

      <div className="two-col">
        <div className="card">
          <dl className="facts">
            <dt>Contact</dt><dd>{v.contact_person ?? "—"}{v.phone ? ` · ${v.phone}` : ""}{v.email ? ` · ${v.email}` : ""}</dd>
            <dt>Categories</dt><dd>{v.product_categories?.join(", ") || "—"}</dd>
            <dt>MOQ</dt><dd>{v.min_order_qty ?? "—"}</dd>
            <dt>Capacity / week</dt><dd>{v.production_capacity_per_week ?? "—"}</dd>
            <dt>Average lead days</dt><dd>{v.avg_lead_days ?? "—"}</dd>
            <dt>Payment terms</dt><dd>{v.payment_terms ?? "—"}</dd>
            <dt>Customisation</dt><dd>{v.customisation_capabilities ?? "—"}</dd>
          </dl>
        </div>
        <div className="stack">
          <p className="card__title mb-0">Documents</p>
          <ul className="small mb-0">{docs.data?.map((d) => (
            <li key={d.id}>{url(d.storage_path) ? <a href={url(d.storage_path)!} target="_blank" rel="noreferrer">{d.title}</a> : d.title} · {humanise(d.kind)}
              {d.expires_on && <> · {d.expires_on < today ? <span className="badge badge--danger">Expired {formatDate(d.expires_on)}</span> : `expires ${formatDate(d.expires_on)}`}</>}</li>
          ))}</ul>
          {!docs.data?.length && <p className="small muted mb-0">No documents uploaded.</p>}
          <form action={uploadVendorDocument} className="card stack">
            <input type="hidden" name="vendor_id" value={id} />
            <div className="grid grid--3">
              <div className="field"><label htmlFor="dk">Type</label><select id="dk" name="kind">{DOC_KINDS.map((k) => <option key={k} value={k}>{humanise(k)}</option>)}</select></div>
              <div className="field"><label htmlFor="dt">Title</label><input id="dt" name="title" /></div>
              <div className="field"><label htmlFor="de">Expires</label><input id="de" name="expires_on" type="date" /></div>
            </div>
            <DirectUpload bucket="vendor-files" folder={`${id}/documents`} name="file" label="File" accept="application/pdf,image/jpeg,image/png,image/webp" required />
            <div><button className="btn btn--outline btn--sm">Upload</button></div>
          </form>
        </div>
      </div>

      <section className="stack">
        <h2 className="mb-0">Products & costs</h2>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Product</th><th>SKU</th><th className="num">Unit cost</th><th className="num">Sells at</th><th className="num">Lead days</th><th className="num">MOQ</th><th className="num">Capacity/wk</th><th /></tr></thead>
          <tbody>
            {sourcing.data?.map((s) => {
              const p = s.products as { name: string; price_inr: number | null };
              return (
                <tr key={s.id} style={s.is_active ? undefined : { opacity: 0.5 }}>
                  <td>{p.name}{s.is_preferred && <span className="badge badge--dark" style={{ marginLeft: 6 }}>Preferred</span>}</td>
                  <td className="small">{s.vendor_sku ?? "—"}</td>
                  <td className="num">{formatINR(s.unit_cost_inr, true)}</td>
                  <td className="num">{formatINR(p.price_inr)}</td>
                  <td className="num">{s.lead_days ?? "—"}</td>
                  <td className="num">{s.min_order_qty ?? "—"}</td>
                  <td className="num">{s.capacity_per_week ?? "—"}</td>
                  <td><form action={removeVendorProduct}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="vendor_id" value={id} /><ConfirmButton message="Remove this product from the vendor?" className="link-btn small">Remove</ConfirmButton></form></td>
                </tr>
              );
            })}
            {!sourcing.data?.length && <tr><td colSpan={8} className="muted">No products linked.</td></tr>}
          </tbody>
        </table></div>
        <form action={saveVendorProduct} className="card filters">
          <input type="hidden" name="vendor_id" value={id} />
          <div className="field" style={{ flex: 2 }}><label htmlFor="sp">Product</label><select id="sp" name="product_id" required><option value="">Choose…</option>{productOptions}</select></div>
          <div className="field"><label htmlFor="ss">Vendor SKU</label><input id="ss" name="vendor_sku" /></div>
          <div className="field"><label htmlFor="sc">Unit cost ₹</label><input id="sc" name="unit_cost_inr" type="number" min="0" step="0.01" /></div>
          <div className="field"><label htmlFor="sl">Lead days</label><input id="sl" name="lead_days" type="number" min="0" /></div>
          <div className="field"><label htmlFor="sm">MOQ</label><input id="sm" name="min_order_qty" type="number" min="1" /></div>
          <div className="field"><label htmlFor="sw">Capacity/wk</label><input id="sw" name="capacity_per_week" type="number" min="1" /></div>
          <label className="check small"><input type="checkbox" name="is_preferred" /> Preferred</label>
          <label className="check small"><input type="checkbox" name="inactive" /> Inactive</label>
          <button className="btn btn--sm">Save</button>
        </form>
        <p className="tiny muted mb-0">Saving an existing product updates it. Lead days and capacity feed the delivery estimator (customers only ever see day counts).</p>
      </section>

      <section className="stack">
        <h2 className="mb-0">Quotes</h2>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Ref</th><th>Product</th><th className="num">Qty</th><th className="num">Unit cost</th><th className="num">Lead</th><th>Valid until</th><th>Status</th></tr></thead>
          <tbody>
            {quotes.data?.map((q) => (
              <tr key={q.id}>
                <td>{q.document_path && url(q.document_path) ? <a href={url(q.document_path)!} target="_blank" rel="noreferrer">{q.quote_ref ?? "View"}</a> : q.quote_ref ?? "—"}{q.orders && <div className="tiny muted">{(q.orders as { ref: string }).ref}</div>}</td>
                <td>{(q.products as { name: string } | null)?.name ?? "—"}</td>
                <td className="num">{q.qty ?? "—"}</td>
                <td className="num">{formatINR(q.unit_cost_inr, true)}</td>
                <td className="num">{q.lead_days ?? "—"}</td>
                <td>{formatDate(q.valid_until)}</td>
                <td>
                  <form action={setVendorQuoteStatus} className="row">
                    <input type="hidden" name="id" value={q.id} /><input type="hidden" name="vendor_id" value={id} />
                    <select name="status" defaultValue={q.status} aria-label="Quote status">{["requested", "received", "accepted", "rejected", "expired"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select>
                    <button className="link-btn small">Set</button>
                  </form>
                </td>
              </tr>
            ))}
            {!quotes.data?.length && <tr><td colSpan={7} className="muted">No quotes.</td></tr>}
          </tbody>
        </table></div>
        <details className="card">
          <summary><strong>+ Record a quote</strong></summary>
          <form action={recordVendorQuote} className="stack mt-1">
            <input type="hidden" name="vendor_id" value={id} />
            <div className="grid grid--3">
              <div className="field"><label>Product</label><select name="product_id"><option value="">—</option>{productOptions}</select></div>
              <div className="field"><label>For order</label><select name="order_id"><option value="">—</option>{orderOptions}</select></div>
              <div className="field"><label>Vendor’s reference</label><input name="quote_ref" /></div>
              <div className="field"><label>Qty</label><input name="qty" type="number" min="1" /></div>
              <div className="field"><label>Unit cost ₹</label><input name="unit_cost_inr" type="number" min="0" step="0.01" /></div>
              <div className="field"><label>Lead days</label><input name="lead_days" type="number" min="0" /></div>
              <div className="field"><label>Valid until</label><input name="valid_until" type="date" /></div>
              <div className="field"><label>Status</label><select name="status" defaultValue="received">{["requested", "received", "accepted", "rejected"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select></div>
              <DirectUpload bucket="vendor-files" folder={`${id}/quotes`} name="file" label="Quote document" accept="application/pdf,image/jpeg,image/png,image/webp" />
            </div>
            <div className="field"><label>Notes</label><input name="notes" /></div>
            <div><button className="btn btn--sm">Save quote</button></div>
          </form>
        </details>
      </section>

      <section className="two-col">
        <div className="stack">
          <h2 className="mb-0">Performance reviews</h2>
          <ul className="small">{perf.data?.map((p) => (
            <li key={p.id}>{formatDate(p.created_at)}{p.orders ? ` · ${(p.orders as { ref: string }).ref}` : ""} · {DIMENSIONS.filter((d) => p[d]).map((d) => `${humanise(d)} ${p[d]}`).join(", ")}
              {p.delivered_on_time !== null && <> · {p.delivered_on_time ? "on time" : <strong>late</strong>}</>}{p.notes && <div className="muted">{p.notes}</div>}</li>
          ))}</ul>
          <form action={recordVendorPerformance} className="card stack">
            <input type="hidden" name="vendor_id" value={id} />
            <div className="field"><label htmlFor="po">Order</label><select id="po" name="order_id"><option value="">—</option>{orderOptions}</select></div>
            <div className="grid grid--3">
              {DIMENSIONS.map((d) => (
                <div key={d} className="field"><label htmlFor={`pd-${d}`}>{humanise(d)}</label>
                  <select id={`pd-${d}`} name={d} defaultValue=""><option value="">—</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}</select>
                </div>
              ))}
            </div>
            <div className="field"><label htmlFor="pt">Delivered on time?</label><select id="pt" name="delivered_on_time" defaultValue=""><option value="">Not applicable</option><option value="yes">Yes</option><option value="no">No</option></select></div>
            <div className="field"><label htmlFor="pn">Notes</label><input id="pn" name="notes" /></div>
            <div><button className="btn btn--outline btn--sm">Record review</button></div>
          </form>
        </div>
        <div className="stack">
          <h2 className="mb-0">Supplier issues</h2>
          {issues.data?.map((i) => (
            <div key={i.id} className="card small stack" style={{ "--gap": ".35rem" } as React.CSSProperties}>
              <div className="row row--between"><span><strong>{humanise(i.category)}</strong> · {humanise(i.severity)}{i.orders ? ` · ${(i.orders as { ref: string }).ref}` : ""}</span><StatusBadge status={i.status} /></div>
              <p className="mb-0">{i.description}</p>
              {i.resolution && <p className="mb-0 muted">Resolution: {i.resolution}</p>}
              {i.status === "open" && (
                <form action={resolveSupplierIssue} className="row">
                  <input type="hidden" name="id" value={i.id} /><input type="hidden" name="vendor_id" value={id} />
                  <input name="resolution" placeholder="How was it resolved?" aria-label="Resolution" />
                  <button className="btn btn--ghost btn--sm">Resolve</button>
                </form>
              )}
            </div>
          ))}
          <form action={recordSupplierIssue} className="card stack">
            <input type="hidden" name="vendor_id" value={id} />
            <div className="grid grid--2">
              <div className="field"><label htmlFor="ic">Category</label><select id="ic" name="category">{["quality", "delay", "quantity", "communication", "pricing", "other"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select></div>
              <div className="field"><label htmlFor="is">Severity</label><select id="is" name="severity" defaultValue="medium">{["low", "medium", "high", "critical"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select></div>
              <div className="field"><label htmlFor="io">Order</label><select id="io" name="order_id"><option value="">—</option>{orderOptions}</select></div>
              <div className="field"><label htmlFor="ip">Product</label><select id="ip" name="product_id"><option value="">—</option>{productOptions}</select></div>
            </div>
            <div className="field"><label htmlFor="id">Description</label><textarea id="id" name="description" required style={{ minHeight: 60 }} /></div>
            <div><button className="btn btn--outline btn--sm">Record issue</button></div>
          </form>
        </div>
      </section>

      <section className="two-col">
        <div className="stack">
          <h2 className="mb-0">Notes</h2>
          <form action={addVendorNote} className="row"><input type="hidden" name="vendor_id" value={id} /><input name="body" placeholder="Add a note" aria-label="Note" style={{ flex: 1 }} /><button className="btn btn--outline btn--sm">Add</button></form>
          <ul className="small">{notes.data?.map((n) => <li key={n.id}><span className="muted">{formatDateTime(n.created_at)}</span> — {n.body}</li>)}</ul>
        </div>
        <div className="stack">
          <h2 className="mb-0">Communications</h2>
          <ul className="small">{comms.data?.map((m) => <li key={m.id}>{formatDateTime(m.created_at)} · {humanise(m.channel)} ({m.direction === "inbound" ? "in" : "out"}){m.recipient ? ` · ${m.recipient}` : ""}{m.subject ? ` · ${m.subject}` : ""}{m.body && <div className="muted">{m.body}</div>}</li>)}</ul>
          <form action={logCommunication} className="card stack">
            <input type="hidden" name="vendor_id" value={id} />
            <div className="grid grid--2">
              <div className="field"><label htmlFor="cc">Channel</label><select id="cc" name="channel">{["phone", "email", "whatsapp", "meeting", "other"].map((c) => <option key={c} value={c}>{humanise(c)}</option>)}</select></div>
              <div className="field"><label htmlFor="cd">Direction</label><select id="cd" name="direction"><option value="outbound">Outbound</option><option value="inbound">Inbound</option></select></div>
            </div>
            <div className="field"><label htmlFor="cs">Subject</label><input id="cs" name="subject" /></div>
            <div className="field"><label htmlFor="cb">Summary</label><textarea id="cb" name="body" style={{ minHeight: 60 }} /></div>
            <div><button className="btn btn--outline btn--sm">Log</button></div>
          </form>
        </div>
      </section>
    </div>
  );
}
