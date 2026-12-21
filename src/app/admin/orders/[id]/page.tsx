import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatINR, humanise } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { EstimateView } from "@/components/estimate-view";
import { DirectUpload } from "@/components/direct-upload";
import type { EstimateResult } from "@/lib/fulfilment/estimate";
import {
  addShipmentUpdate, closeCommitment, commitDelivery, logCommunication, postOrderUpdate, recordDelay, recordQualityCheck,
  resolveDelay, runOrderEstimate, saveShipment, updateMilestone, updateOrderStatus, uploadOrderDocument,
} from "@/app/actions/admin-ops";

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;
type Media = { path: string; kind: string; caption?: string };
const SHIPMENT_STATUSES = ["pending", "dispatched", "in_transit", "out_for_delivery", "delivered", "exception", "returned"];
const DOC_KINDS = ["invoice", "proforma", "quotation", "dispatch", "proof_of_delivery", "qc_report", "artwork", "other"];
const CHECKS: [string, string][] = [
  ["stock_confirmed", "Stock confirmed for every item"],
  ["vendor_confirmed", "Vendors confirmed lead times in writing"],
  ["personalisation_capacity", "Personalisation capacity reserved"],
  ["packaging_capacity", "Packaging capacity reserved"],
  ["courier_confirmed", "Courier confirmed pickup and transit"],
];

export default async function AdminOrder({ params, searchParams }: { params: P; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const db = await createClient();
  const { data: o } = await db.from("orders").select("*, order_items(*), quotations(id, ref)").eq("id", id).maybeSingle();
  if (!o) notFound();
  const [milestones, defs, commitments, delays, shipments, updates, documents, qcs, comms, uploads, vendors] = await Promise.all([
    db.from("order_fulfilment_milestones").select("*").eq("order_id", id).order("position"),
    db.from("milestone_definitions").select("code, label, customer_label").order("position"),
    db.from("delivery_commitments").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    db.from("order_delay_events").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    db.from("shipments").select("*, shipment_updates(*)").eq("order_id", id).order("created_at"),
    db.from("order_updates").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    db.from("order_documents").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    db.from("quality_checks").select("*, products(name), vendors(name)").eq("order_id", id).order("checked_at", { ascending: false }),
    db.from("communications_log").select("*").eq("order_id", id).order("created_at", { ascending: false }).limit(50),
    db.from("recipient_uploads").select("id, file_name, row_count, valid_count, error_count, status, retention_until, created_at").eq("order_id", id).order("created_at", { ascending: false }),
    db.from("vendors").select("id, name").order("name"),
  ]);
  const label = new Map((defs.data ?? []).map((d) => [d.code, d.label]));
  const live = commitments.data?.find((c) => c.status === "committed");
  const latestEstimate = commitments.data?.find((c) => c.estimate_breakdown);
  const items = (o.order_items ?? []) as { id: string; product_id: string | null; description: string; qty: number; unit_price: number }[];

  const paths = [
    ...(updates.data ?? []).flatMap((u) => ((u.media ?? []) as Media[]).map((m) => m.path)),
    ...(documents.data ?? []).map((d) => d.storage_path),
    ...(shipments.data ?? []).map((s) => s.proof_of_delivery_path).filter(Boolean),
    ...(qcs.data ?? []).flatMap((q) => q.photo_paths ?? []),
  ] as string[];
  const signed = paths.length ? (await db.storage.from("order-files").createSignedUrls(paths, 3600)).data ?? [] : [];
  const url = (p: string) => signed.find((s) => s.path === p)?.signedUrl ?? null;
  const quote = o.quotations as { id: string; ref: string } | null;

  return (
    <div className="stack" style={{ "--gap": "1.75rem" } as React.CSSProperties}>
      <Link href="/admin/orders" className="small">← Orders</Link>
      <div className="row row--between">
        <div>
          <p className="eyebrow mb-0">{o.ref}{quote && <> · from <Link href={`/admin/quotations/${quote.id}`}>{quote.ref}</Link></>}</p>
          <h1 className="mb-0">{o.title}</h1>
          <p className="small muted mb-0">{o.recipient_count != null ? `${o.recipient_count} gifts` : "Gift count not set"} · {o.destination_count} destination(s) · {o.requested_by ? `requested by ${formatDate(o.requested_by)}` : "no requested date"} · {formatINR(o.total, true)}</p>
        </div>
        <div className="row">{o.is_delayed && <span className="badge badge--danger">Delayed</span>}<StatusBadge status={o.status} /></div>
      </div>
      {sp.error && <div className="notice notice--error" role="alert">{sp.error}</div>}
      {sp.ok && <div className="notice notice--success" role="status">{sp.ok}</div>}

      <form action={updateOrderStatus} className="card filters">
        <input type="hidden" name="order_id" value={id} />
        <div className="field"><label htmlFor="os">Order status</label>
          <select id="os" name="status" defaultValue={o.status}>{["confirmed", "in_progress", "dispatched", "delivered", "on_hold", "cancelled"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select>
          <span className="hint">Updates automatically from milestones unless on hold or cancelled.</span>
        </div>
        <div className="field"><label htmlFor="dc">Dispatch city</label><input id="dc" name="dispatch_city" defaultValue={o.dispatch_city ?? ""} /></div>
        <div className="field" style={{ flex: 2 }}><label htmlFor="dl">Delivery location(s)</label><input id="dl" name="delivery_location" defaultValue={o.delivery_location ?? ""} placeholder="City, State; City, State" /></div>
        <button className="btn btn--outline btn--sm">Save</button>
      </form>

      {/* Delivery assurance */}
      <section className="stack">
        <h2 className="mb-0">Delivery assurance</h2>
        <div className="two-col">
          <div className="card stack">
            {live ? (
              <div className={`notice ${live.is_guaranteed ? "notice--success" : "notice--info"}`}>
                {live.is_guaranteed ? "Guaranteed" : "Committed"} delivery: <strong>{formatDate(live.committed_date)}</strong>
                {live.is_guaranteed && <> · accepted {formatDateTime(live.accepted_at)}</>}
                {live.customer_message && <div className="small mt-1">Customer told: “{live.customer_message}”</div>}
                <form action={closeCommitment} className="row mt-1">
                  <input type="hidden" name="id" value={live.id} /><input type="hidden" name="order_id" value={id} />
                  <button name="outcome" value="met" className="btn btn--outline btn--sm">Mark met</button>
                  <button name="outcome" value="missed" className="btn btn--ghost btn--sm">Mark missed</button>
                </form>
              </div>
            ) : <p className="small mb-0">No delivery date committed yet. Customers see estimates labelled as estimates only.</p>}
            {latestEstimate?.estimate_breakdown && <EstimateView result={latestEstimate.estimate_breakdown as EstimateResult} />}
            <form action={runOrderEstimate}><input type="hidden" name="order_id" value={id} /><button className="btn btn--outline btn--sm">Run estimator</button></form>
          </div>
          <form action={commitDelivery} className="card stack">
            <p className="card__title mb-0">{live ? "Revise commitment" : "Commit a delivery date"}</p>
            <input type="hidden" name="order_id" value={id} />
            <div className="field"><label htmlFor="cd">Date</label><input id="cd" name="committed_date" type="date" required defaultValue={live?.committed_date ?? latestEstimate?.estimated_date ?? ""} /></div>
            <fieldset className="checks"><legend className="small">Feasibility checks</legend>
              {CHECKS.map(([k, l]) => <label key={k} className="check small"><input type="checkbox" name={k} /> {l}</label>)}
            </fieldset>
            <label className="check small"><input type="checkbox" name="guarantee" /> Mark as guaranteed (all checks required)</label>
            <label className="check small"><input type="checkbox" name="accept_guarantee" /> I accept responsibility for guaranteeing this date</label>
            {live && <div className="field"><label htmlFor="rr">Reason for revision</label><input id="rr" name="revision_reason" /></div>}
            <div className="field"><label htmlFor="cm">Message to customer</label><textarea id="cm" name="customer_message" style={{ minHeight: 70 }} /></div>
            <label className="check small"><input type="checkbox" name="notify" defaultChecked /> Notify customer</label>
            <button className="btn btn--sm">Commit date</button>
          </form>
        </div>
      </section>

      {/* Milestones */}
      <section className="stack">
        <h2 className="mb-0">Fulfilment milestones</h2>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Stage</th><th>Status</th><th>Planned</th><th>Delayed</th><th>Note for customer</th><th>Notify</th><th /></tr></thead>
          <tbody>
            {milestones.data?.map((m) => (
              <tr key={m.id}>
                <td>{label.get(m.code) ?? m.code}{m.completed_at && <div className="tiny muted">Done {formatDateTime(m.completed_at)}</div>}</td>
                <td colSpan={6}>
                  <form action={updateMilestone} className="row" style={{ flexWrap: "wrap" }}>
                    <input type="hidden" name="id" value={m.id} /><input type="hidden" name="order_id" value={id} /><input type="hidden" name="code" value={m.code} />
                    <select name="status" defaultValue={m.status} aria-label="Status">{["pending", "in_progress", "completed", "skipped"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select>
                    <input type="date" name="planned_date" defaultValue={m.planned_date ?? ""} aria-label="Planned date" />
                    <label className="check small"><input type="checkbox" name="is_delayed" defaultChecked={m.is_delayed} /> Delayed</label>
                    <input name="customer_note" defaultValue={m.customer_note ?? ""} placeholder="Optional" aria-label="Customer note" style={{ minWidth: 180 }} />
                    <label className="check small"><input type="checkbox" name="notify" /> Email</label>
                    <button className="btn btn--outline btn--sm">Save</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>

      {/* Delays */}
      <section className="stack">
        <h2 className="mb-0">Delays</h2>
        <div className="two-col">
          <div className="stack">
            {delays.data?.map((d) => (
              <div key={d.id} className="card small">
                <div className="row row--between"><strong>{label.get(d.milestone_code ?? "") ?? "General"}</strong>{d.resolved_at ? <span className="badge badge--success">Resolved</span> : <span className="badge badge--danger">Open</span>}</div>
                <p className="mb-0">{d.reason}</p>
                <p className="tiny muted mb-0">{formatDateTime(d.created_at)} · {d.previous_date ? `was ${formatDate(d.previous_date)}` : ""}{d.new_expected_date ? ` → now ${formatDate(d.new_expected_date)}` : ""} · {d.is_significant ? (d.customer_notified ? "customer notified" : "significant, customer not notified") : "internal"}</p>
                {!d.resolved_at && <form action={resolveDelay}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="order_id" value={id} /><button className="link-btn small">Mark resolved</button></form>}
              </div>
            ))}
            {!delays.data?.length && <p className="small muted">No delays recorded.</p>}
          </div>
          <form action={recordDelay} className="card stack">
            <p className="card__title mb-0">Flag a delay</p>
            <input type="hidden" name="order_id" value={id} />
            <div className="field"><label htmlFor="dm">Stage</label><select id="dm" name="milestone_code"><option value="">General</option>{defs.data?.map((d) => <option key={d.code} value={d.code}>{d.label}</option>)}</select></div>
            <div className="field"><label htmlFor="dr">Reason (internal)</label><textarea id="dr" name="reason" required style={{ minHeight: 70 }} /></div>
            <div className="field"><label htmlFor="dn">New expected delivery</label><input id="dn" name="new_expected_date" type="date" /></div>
            <label className="check small"><input type="checkbox" name="is_significant" /> Significant — affects the customer’s date</label>
            <label className="check small"><input type="checkbox" name="notify" /> Notify customer (significant only)</label>
            <div className="field"><label htmlFor="dcm">Message to customer</label><textarea id="dcm" name="customer_message" style={{ minHeight: 60 }} placeholder="Leave blank for a standard apology with the new date" /></div>
            <button className="btn btn--sm">Record delay</button>
            <p className="tiny muted mb-0">Record a revised commitment above too if you are changing the committed date.</p>
          </form>
        </div>
      </section>

      {/* Shipments */}
      <section className="stack">
        <h2 className="mb-0">Shipments</h2>
        {[...(shipments.data ?? []), null].map((s) => (
          <details key={s?.id ?? "new"} className="card" open={!s && !shipments.data?.length}>
            <summary className="row row--between">
              <span>{s ? <><strong>{s.destination_label ?? "Shipment"}</strong> · {s.courier ?? "courier tbc"} {s.shipment_ref ?? ""}</> : <strong>+ Add shipment</strong>}</span>
              {s && <StatusBadge status={s.status} />}
            </summary>
            <form action={saveShipment} className="stack mt-1">
              <input type="hidden" name="order_id" value={id} /><input type="hidden" name="id" value={s?.id ?? ""} />
              <div className="grid grid--3">
                <div className="field"><label>Destination</label><input name="destination_label" defaultValue={s?.destination_label ?? ""} /></div>
                <div className="field"><label>Courier</label><input name="courier" defaultValue={s?.courier ?? ""} /></div>
                <div className="field"><label>AWB / shipment ID</label><input name="shipment_ref" defaultValue={s?.shipment_ref ?? ""} /></div>
                <div className="field"><label>Tracking link</label><input name="tracking_url" type="url" defaultValue={s?.tracking_url ?? ""} /></div>
                <div className="field"><label>Parcels</label><input name="parcel_count" type="number" min="1" defaultValue={s?.parcel_count ?? ""} /></div>
                <div className="field"><label>Status</label><select name="status" defaultValue={s?.status ?? "pending"}>{SHIPMENT_STATUSES.map((x) => <option key={x} value={x}>{humanise(x)}</option>)}</select></div>
                <div className="field"><label>Dispatch date</label><input name="dispatch_date" type="date" defaultValue={s?.dispatch_date ?? ""} /></div>
                <div className="field"><label>Expected delivery</label><input name="expected_delivery_date" type="date" defaultValue={s?.expected_delivery_date ?? ""} /></div>
                <div className="field"><label>Delivered on</label><input name="actual_delivery_date" type="date" defaultValue={s?.actual_delivery_date ?? ""} /></div>
                <div>
                  <DirectUpload bucket="order-files" folder={`${id}/proof-of-delivery`} name="pod" label="Proof of delivery" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" />
                  {s?.proof_of_delivery_path && url(s.proof_of_delivery_path) && <a className="hint" href={url(s.proof_of_delivery_path)!} target="_blank" rel="noreferrer">View current</a>}
                </div>
                <div className="field"><label>Location (for status change)</label><input name="location" /></div>
                <div className="field"><label>Note</label><input name="note" /></div>
              </div>
              <label className="check small"><input type="checkbox" name="notify" defaultChecked /> Notify customer on dispatch / out for delivery / delivered</label>
              <div><button className="btn btn--sm">Save shipment</button></div>
            </form>
            {s && (
              <div className="stack mt-1">
                <ul className="small mb-0">{((s.shipment_updates ?? []) as { id: string; status: string; location: string | null; note: string | null; occurred_at: string }[])
                  .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
                  .map((u) => <li key={u.id}>{formatDateTime(u.occurred_at)} — {humanise(u.status)}{u.location ? `, ${u.location}` : ""}{u.note ? ` · ${u.note}` : ""}</li>)}</ul>
                <form action={addShipmentUpdate} className="row" style={{ flexWrap: "wrap" }}>
                  <input type="hidden" name="order_id" value={id} /><input type="hidden" name="shipment_id" value={s.id} />
                  <select name="status" aria-label="Tracking event" defaultValue="in_transit" required>{SHIPMENT_STATUSES.filter((x) => x !== "pending").map((x) => <option key={x} value={x}>{humanise(x)}</option>)}</select>
                  <input name="location" placeholder="Location" aria-label="Location" />
                  <input name="note" placeholder="Note" aria-label="Note" />
                  <button className="btn btn--ghost btn--sm">Add tracking event</button>
                </form>
              </div>
            )}
          </details>
        ))}
      </section>

      {/* Updates & evidence */}
      <section className="stack">
        <h2 className="mb-0">Progress updates & evidence</h2>
        <div className="two-col">
          <div className="stack">
            {updates.data?.map((u) => (
              <div key={u.id} className="card small stack" style={{ "--gap": ".4rem" } as React.CSSProperties}>
                <div className="row row--between"><strong>{u.title}</strong><span className={`badge ${u.visibility === "customer" ? "badge--info" : "badge--muted"}`}>{u.visibility === "customer" ? "Customer" : "Internal"}</span></div>
                {u.body && <p className="mb-0">{u.body}</p>}
                {((u.media ?? []) as Media[]).length > 0 && (
                  <div className="thumbs">{(u.media as Media[]).map((m) => {
                    const href = url(m.path);
                    if (!href) return null;
                    return m.kind === "image"
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <a key={m.path} href={href} target="_blank" rel="noreferrer"><img src={href} alt={m.caption ?? u.title} /></a>
                      : <a key={m.path} href={href} target="_blank" rel="noreferrer">Document</a>;
                  })}</div>
                )}
                <span className="tiny muted">{label.get(u.milestone_code ?? "") ?? ""} · {formatDateTime(u.created_at)}</span>
              </div>
            ))}
            {!updates.data?.length && <p className="small muted">No updates yet.</p>}
          </div>
          <form action={postOrderUpdate} className="card stack">
            <p className="card__title mb-0">Post an update</p>
            <input type="hidden" name="order_id" value={id} />
            <div className="field"><label htmlFor="ut">Title</label><input id="ut" name="title" required placeholder="e.g. Personalisation underway" /></div>
            <div className="field"><label htmlFor="ub">Details</label><textarea id="ub" name="body" style={{ minHeight: 70 }} /></div>
            <div className="field"><label htmlFor="um">Stage</label><select id="um" name="milestone_code"><option value="">—</option>{defs.data?.map((d) => <option key={d.code} value={d.code}>{d.label}</option>)}</select></div>
            <DirectUpload bucket="order-files" folder={`${id}/updates`} name="photos" label="Photos / files (max 12, 10 MB each)" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" multiple maxFiles={12} />
            <div className="field"><label htmlFor="uc">Photo caption</label><input id="uc" name="caption" /></div>
            <div className="field"><label htmlFor="uv">Visible to</label><select id="uv" name="visibility"><option value="customer">Customer</option><option value="internal">Internal only</option></select></div>
            <label className="check small"><input type="checkbox" name="notify" /> Notify customer</label>
            <button className="btn btn--sm">Post update</button>
          </form>
        </div>
      </section>

      {/* Documents & QC */}
      <section className="two-col">
        <div className="stack">
          <h2 className="mb-0">Documents</h2>
          <ul className="small">{documents.data?.map((d) => <li key={d.id}>{url(d.storage_path) ? <a href={url(d.storage_path)!} target="_blank" rel="noreferrer">{d.title}</a> : d.title} · {humanise(d.kind)} · {d.visible_to_customer ? "customer can see" : "internal"}</li>)}</ul>
          <form action={uploadOrderDocument} className="card stack">
            <input type="hidden" name="order_id" value={id} />
            <div className="grid grid--2">
              <div className="field"><label htmlFor="dk">Type</label><select id="dk" name="kind">{DOC_KINDS.map((k) => <option key={k} value={k}>{humanise(k)}</option>)}</select></div>
              <div className="field"><label htmlFor="dt">Title</label><input id="dt" name="title" /></div>
            </div>
            <DirectUpload bucket="order-files" folder={`${id}/documents`} name="file" label="File" accept="application/pdf,image/jpeg,image/png,image/webp" required />
            <label className="check small"><input type="checkbox" name="visible_to_customer" /> Visible to customer</label>
            <div><button className="btn btn--outline btn--sm">Upload</button></div>
          </form>
        </div>
        <div className="stack">
          <h2 className="mb-0">Quality checks</h2>
          <ul className="small">{qcs.data?.map((q) => (
            <li key={q.id}>{humanise(q.stage)} · <strong>{humanise(q.result)}</strong>{q.products ? ` · ${(q.products as { name: string }).name}` : ""}{q.vendors ? ` · ${(q.vendors as { name: string }).name}` : ""} · {q.defects_found} defects{q.sample_size ? ` / ${q.sample_size}` : ""} · {formatDate(q.checked_at)}
              {q.notes && <div className="muted">{q.notes}</div>}
              {(q.photo_paths ?? []).length > 0 && <div className="thumbs">{(q.photo_paths as string[]).map((p) => url(p) && (
                // eslint-disable-next-line @next/next/no-img-element
                <a key={p} href={url(p)!} target="_blank" rel="noreferrer"><img src={url(p)!} alt="QC evidence" /></a>))}</div>}
            </li>
          ))}</ul>
          <form action={recordQualityCheck} className="card stack">
            <input type="hidden" name="order_id" value={id} />
            <div className="grid grid--2">
              <div className="field"><label htmlFor="qs">Stage</label><select id="qs" name="stage">{["incoming", "personalisation", "packaging", "final"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select></div>
              <div className="field"><label htmlFor="qr">Result</label><select id="qr" name="result">{["pass", "conditional", "fail"].map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</select></div>
              <div className="field"><label htmlFor="qp">Product</label><select id="qp" name="product_id"><option value="">—</option>{items.filter((i) => i.product_id).map((i) => <option key={i.id} value={i.product_id!}>{i.description}</option>)}</select></div>
              <div className="field"><label htmlFor="qv">Vendor</label><select id="qv" name="vendor_id"><option value="">—</option>{vendors.data?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></div>
              <div className="field"><label htmlFor="qz">Sample size</label><input id="qz" name="sample_size" type="number" min="0" /></div>
              <div className="field"><label htmlFor="qd">Defects found</label><input id="qd" name="defects_found" type="number" min="0" defaultValue={0} /></div>
            </div>
            <div className="field"><label htmlFor="qn">Notes</label><textarea id="qn" name="notes" style={{ minHeight: 60 }} /></div>
            <DirectUpload bucket="order-files" folder={`${id}/qc`} name="photos" label="QC photos (max 8)" accept="image/jpeg,image/png,image/webp,image/heic" multiple maxFiles={8} />
            <div><button className="btn btn--outline btn--sm">Record check</button></div>
          </form>
        </div>
      </section>

      {/* Items, recipients, comms */}
      <section className="two-col">
        <div className="stack">
          <h2 className="mb-0">Items</h2>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Unit</th></tr></thead>
            <tbody>{items.map((i) => <tr key={i.id}><td>{i.description}</td><td className="num">{i.qty}</td><td className="num">{formatINR(i.unit_price, true)}</td></tr>)}</tbody>
          </table></div>
          <h2 className="mb-0">Recipient lists</h2>
          {uploads.data?.length ? (
            <ul className="small">{uploads.data.map((u) => <li key={u.id}>{u.file_name} · {u.valid_count}/{u.row_count} valid{u.error_count ? `, ${u.error_count} errors` : ""} · <StatusBadge status={u.status} /> · kept until {formatDate(u.retention_until)}</li>)}</ul>
          ) : <p className="small muted">The customer hasn’t uploaded a recipient list.</p>}
          <p className="tiny muted">Recipient addresses are visible to staff and the ordering organisation’s recipient managers only, and are purged after the retention date.</p>
        </div>
        <div className="stack">
          <h2 className="mb-0">Communications</h2>
          <ul className="small">{comms.data?.map((c) => (
            <li key={c.id}>{formatDateTime(c.created_at)} · {humanise(c.channel)} ({c.direction === "inbound" ? "in" : "out"}){c.recipient ? ` · ${c.recipient}` : ""} · <StatusBadge status={c.status} />{c.subject ? ` · ${c.subject}` : ""}{c.body && <div className="muted">{c.body}</div>}</li>
          ))}</ul>
          {!comms.data?.length && <p className="small muted">Nothing logged yet.</p>}
          <form action={logCommunication} className="card stack">
            <input type="hidden" name="order_id" value={id} />
            <div className="grid grid--2">
              <div className="field"><label htmlFor="cc">Channel</label><select id="cc" name="channel">{["phone", "email", "whatsapp", "meeting", "portal", "other"].map((c) => <option key={c} value={c}>{humanise(c)}</option>)}</select></div>
              <div className="field"><label htmlFor="cdir">Direction</label><select id="cdir" name="direction"><option value="outbound">Outbound</option><option value="inbound">Inbound</option></select></div>
            </div>
            <div className="field"><label htmlFor="cr">With</label><input id="cr" name="recipient" /></div>
            <div className="field"><label htmlFor="cs">Subject</label><input id="cs" name="subject" /></div>
            <div className="field"><label htmlFor="cb">Summary</label><textarea id="cb" name="body" style={{ minHeight: 60 }} /></div>
            <div><button className="btn btn--outline btn--sm">Log</button></div>
          </form>
        </div>
      </section>
    </div>
  );
}
