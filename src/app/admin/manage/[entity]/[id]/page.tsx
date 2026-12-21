import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ENTITIES } from "@/lib/admin/entities";
import { EntityForm } from "@/components/admin/entity-form";
import { deleteEntity } from "@/app/actions/admin-entities";

type P = Promise<{ entity: string; id: string }>;
type SP = Promise<Record<string, string | undefined>>;

export default async function EntityEdit({ params, searchParams }: { params: P; searchParams: SP }) {
  await requireStaff();
  const { entity, id } = await params;
  const sp = await searchParams;
  const def = ENTITIES[entity];
  if (!def) notFound();
  const db = await createClient();
  const row = id === "new" ? null : (await db.from(def.table).select("*").eq("id", id).maybeSingle()).data;
  if (id !== "new" && !row) notFound();
  // Load every dropdown's options at the same time.
  const refFields = def.fields.filter((x) => x.type === "ref");
  const refLists = await Promise.all(refFields.map((f) => {
    let q = db.from(f.ref!.table).select(`id, ${f.ref!.label}`).order(f.ref!.label);
    if (f.ref!.filter) q = q.eq(f.ref!.filter[0], f.ref!.filter[1]);
    return q;
  }));
  const refOptions: Record<string, { id: string; label: string }[]> = Object.fromEntries(refFields.map((f, i) => [
    f.name,
    ((refLists[i].data ?? []) as unknown as Record<string, string>[]).map((r) => ({ id: r.id, label: r[f.ref!.label] })),
  ]));
  const publicPath = row && def.publicPath ? def.publicPath(row) : null;
  return (
    <div className="stack" style={{ maxWidth: 980 }}>
      <Link href={`/admin/manage/${entity}`} className="small">← {def.title}</Link>
      <div className="row row--between">
        <h1 className="mb-0">{row ? String(row.name ?? row.title ?? row.origin_city ?? def.singular) : `New ${def.singular}`}</h1>
        {publicPath && <Link href={publicPath} className="small" target="_blank">View on site ↗</Link>}
      </div>
      {def.description && <p className="muted mb-0">{def.description}</p>}
      {sp.saved && <div className="notice notice--success">Saved.</div>}
      {sp.error && <div className="notice notice--error">{sp.error}</div>}
      <EntityForm entity={entity} def={{ fields: def.fields }} row={row} refOptions={refOptions} />
      {entity === "vendors" && row && <Link className="btn btn--outline btn--sm" href={`/admin/vendors/${row.id}`}>Open vendor workspace (products, quotes, scorecard, documents) →</Link>}
      {row && (
        <form action={deleteEntity}>
          <input type="hidden" name="__entity" value={entity} />
          <input type="hidden" name="__id" value={String(row.id)} />
          <ConfirmButton className="linkish small" style={{ color: "var(--danger)" }} message={`Delete this ${def.singular} permanently? This can't be undone.`}>Delete this {def.singular}</ConfirmButton>
        </form>
      )}
    </div>
  );
}
