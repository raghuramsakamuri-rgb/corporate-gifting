/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, humanise } from "@/lib/format";
import { buildJourney, Journey } from "@/components/journey";
import { StatusBadge } from "@/components/status-badge";
import { ActionForm } from "@/components/action-form";
import { requestReorder, uploadRecipients } from "@/app/actions/account";
import { TEMPLATE_HEADERS } from "@/lib/recipients";
import type { DeliveryCommitment, Milestone, MilestoneDefinition } from "@/lib/types";

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;

export default async function OrderJourneyPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  await requireUser();
  const db = await createClient();
  const { data: order } = await db.from("orders").select("*").eq("id", id).maybeSingle();
  if (!order) notFound(); // RLS: only the customer's own organisation's orders

  const [milestones, defs, commitments, shipments, updates, documents, items, uploads, canRecipients] = await Promise.all([
    db.from("order_fulfilment_milestones").select("*").eq("order_id", id),
    db.from("milestone_definitions").select("*").order("position"),
    db.from("delivery_commitments").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    db.from("shipments").select("*, shipment_updates(*)").eq("order_id", id).order("created_at"),
    db.from("order_updates").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    db.from("order_documents").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    db.from("order_items").select("description, qty").eq("order_id", id).order("sort_order"),
    db.from("recipient_uploads").select("id, file_name, row_count, status, retention_until, created_at").eq("order_id", id).order("created_at", { ascending: false }),
    order.org_id ? db.rpc("can_manage_recipients", { p_org: order.org_id }) : Promise.resolve({ data: false }),
  ]);

  const stages = buildJourney((milestones.data ?? []) as Milestone[], (defs.data ?? []) as MilestoneDefinition[]);
  const current = stages.find((s) => s.status === "current");
  const commitmentList = (commitments.data ?? []) as DeliveryCommitment[];
  const live = commitmentList.find((c) => ["committed", "met", "missed"].includes(c.status));
  const estimate = commitmentList.find((c) => c.status === "estimate");
  const latest = updates.data?.[0];

  // Signed URLs for evidence photos & documents (storage RLS re-checks access).
  const paths = [
    ...(updates.data ?? []).flatMap((u) => ((u.media ?? []) as { path: string }[]).map((m) => m.path)),
    ...(documents.data ?? []).map((d) => d.storage_path),
    ...(shipments.data ?? []).map((s) => s.proof_of_delivery_path).filter(Boolean),
  ];
  const signed = paths.length ? (await db.storage.from("order-files").createSignedUrls(paths, 3600)).data ?? [] : [];
  const url = (p: string) => signed.find((s) => s.path === p)?.signedUrl ?? null;

  return (
    <div className="stack" style={{ "--gap": "1.75rem" } as React.CSSProperties}>
      <div>
        <Link href="/account/orders" className="small">← All orders</Link>
        <div className="row row--between">
          <div>
            <p className="eyebrow mb-0">{order.ref}</p>
            <h1 className="mb-0">{order.title}</h1>
          </div>
          <div className="row"><StatusBadge status={order.status} />{order.is_delayed && <span className="badge badge--warning">Running late</span>}</div>
        </div>
      </div>
      {sp.error && <div className="notice notice--error">Something went wrong. Please try again.</div>}

      <div className="two-col">
        <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
          <div className="commitment">
            {live ? (
              <>
                <small>{live.is_guaranteed ? "Guaranteed delivery date" : "Committed delivery date"}</small>
                <strong>{formatDate(live.committed_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</strong>
                <small>
                  {live.status === "met" ? "Delivered on time." : live.status === "missed" ? "We missed this date — our team has been in touch." : live.is_guaranteed ? "Our team has verified every step and committed to this date." : "Agreed with you after checking feasibility."}
                  {live.customer_message ? ` ${live.customer_message}` : ""}
                </small>
              </>
            ) : (
              <>
                <small>Delivery date</small>
                <strong>Being confirmed</strong>
                <small>{estimate?.estimated_date ? `Current estimate: ${formatDate(estimate.estimated_date)}. ` : ""}Our team confirms a date once sourcing and production are checked.</small>
              </>
            )}
          </div>

          <div className="card">
            <div className="row row--between"><p className="card__title mb-0">Your order journey</p>{current && <span className="small muted">{current.started ? "Now" : "Next"}: <strong>{current.label}</strong></span>}</div>
            <div className="mt-1"><Journey stages={stages} /></div>
          </div>

          <div className="card">
            <p className="card__title">Updates</p>
            {updates.data?.length ? (
              <ol className="timeline">
                {updates.data.map((u) => (
                  <li key={u.id}>
                    <h3>{u.title}</h3>
                    <p className="tiny muted">{formatDateTime(u.created_at)}{u.milestone_code ? ` · ${humanise(u.milestone_code)}` : ""}</p>
                    {u.body && <p>{u.body}</p>}
                    {((u.media ?? []) as { path: string; kind: string; caption?: string }[]).length > 0 && (
                      <div className="pdp__thumbs mt-1">
                        {(u.media as { path: string; kind: string; caption?: string }[]).map((m) => {
                          const src = url(m.path);
                          return src ? <a key={m.path} href={src} target="_blank" rel="noreferrer"><img src={src} alt={m.caption ?? humanise(m.kind)} title={m.caption ?? humanise(m.kind)} style={{ borderRadius: 10, aspectRatio: "1", objectFit: "cover" }} /></a> : null;
                        })}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            ) : <p className="small muted mb-0">Updates and photos from our studio will appear here as your order progresses.</p>}
          </div>
        </div>

        <aside className="stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
          {latest && <div className="card card--paper"><p className="card__title">Latest update</p><strong>{latest.title}</strong><p className="tiny muted mb-0">{formatDateTime(latest.created_at)}</p></div>}

          <div className="card">
            <p className="card__title">Delivery tracking</p>
            {shipments.data?.length ? shipments.data.map((s) => (
              <div key={s.id} className="box-line" style={{ gridTemplateColumns: "1fr" }}>
                <div className="row row--between"><strong className="small">{s.destination_label ?? "Shipment"}</strong><StatusBadge status={s.status} /></div>
                <dl className="facts small">
                  {s.courier && (<><dt>Courier</dt><dd>{s.courier}</dd></>)}
                  {s.shipment_ref && (<><dt>Shipment ID</dt><dd>{s.shipment_ref}</dd></>)}
                  {s.dispatch_date && (<><dt>Dispatched</dt><dd>{formatDate(s.dispatch_date)}</dd></>)}
                  {s.expected_delivery_date && (<><dt>Expected</dt><dd>{formatDate(s.expected_delivery_date)}</dd></>)}
                  {s.actual_delivery_date && (<><dt>Delivered</dt><dd>{formatDate(s.actual_delivery_date)}</dd></>)}
                </dl>
                {s.shipment_updates?.length ? (
                  <ul className="tiny muted mb-0">
                    {[...s.shipment_updates].sort((a: { occurred_at: string }, b: { occurred_at: string }) => b.occurred_at.localeCompare(a.occurred_at)).slice(0, 5).map((u: { id: string; occurred_at: string; status: string; location: string | null; note: string | null }) => (
                      <li key={u.id}>{formatDateTime(u.occurred_at)} · {humanise(u.status)}{u.location ? ` · ${u.location}` : ""}{u.note ? ` — ${u.note}` : ""}</li>
                    ))}
                  </ul>
                ) : null}
                <div className="row">
                  {s.tracking_url && <a className="small" href={s.tracking_url} target="_blank" rel="noreferrer">Track with courier →</a>}
                  {s.proof_of_delivery_path && url(s.proof_of_delivery_path) && <a className="small" href={url(s.proof_of_delivery_path)!} target="_blank" rel="noreferrer">Proof of delivery</a>}
                </div>
              </div>
            )) : <p className="small muted mb-0">Tracking details appear once your gifts are dispatched.</p>}
          </div>

          <div className="card">
            <p className="card__title">Documents</p>
            {documents.data?.length ? (
              <ul className="small mb-0">{documents.data.map((d) => <li key={d.id}>{url(d.storage_path) ? <a href={url(d.storage_path)!} target="_blank" rel="noreferrer">{d.title}</a> : d.title} <span className="muted">· {humanise(d.kind)}</span></li>)}</ul>
            ) : <p className="small muted mb-0">No documents shared yet.</p>}
          </div>

          {items.data?.length ? (
            <div className="card"><p className="card__title">What&apos;s in the order</p><ul className="small mb-0">{items.data.map((i, n) => <li key={n}>{i.description} × {Number(i.qty)}</li>)}</ul></div>
          ) : null}

          {canRecipients.data ? (
            <div className="card">
              <p className="card__title">Recipients & personalisation</p>
              <p className="small muted">Upload a spreadsheet (CSV or Excel) with one row per recipient. Columns: {TEMPLATE_HEADERS.join(", ")}. We check every row before saving anything.</p>
              <ActionForm action={uploadRecipients} submit="Validate & upload">
                <input type="hidden" name="order_id" value={order.id} />
                <input type="file" name="file" accept=".csv,.xlsx" required />
              </ActionForm>
              {uploads.data?.length ? (
                <ul className="small mt-1 mb-0">{uploads.data.map((u) => <li key={u.id}>{u.file_name} · {u.row_count} rows · <StatusBadge status={u.status} /> {u.status === "accepted" && <span className="tiny muted">kept until {formatDate(u.retention_until)}</span>}</li>)}</ul>
              ) : null}
            </div>
          ) : !order.org_id ? (
            <div className="card">
              <p className="card__title">Recipients & personalisation</p>
              <p className="small muted mb-0">To upload a recipient list (names, addresses, messages), first <Link href="/account">set up your organisation</Link>. This order will move into it automatically.</p>
            </div>
          ) : null}

          {order.status === "delivered" && (
            <div className="card">
              <p className="card__title">Order again</p>
              <form action={requestReorder} className="stack" style={{ "--gap": "0.6rem" } as React.CSSProperties}>
                <input type="hidden" name="order_id" value={order.id} />
                <div className="field"><label htmlFor="rq">Quantity</label><input id="rq" name="quantity" type="number" min={1} defaultValue={order.recipient_count ?? undefined} /></div>
                <div className="field"><label htmlFor="rd">Needed by</label><input id="rd" name="required_by" type="date" /></div>
                <button className="btn btn--sm">Request a reorder</button>
              </form>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
