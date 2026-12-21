import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ENTITIES } from "@/lib/admin/entities";
import { humanise } from "@/lib/format";

type P = Promise<{ entity: string }>;

export default async function EntityList({ params }: { params: P }) {
  await requireStaff();
  const { entity } = await params;
  const def = ENTITIES[entity];
  if (!def) notFound();
  const db = await createClient();
  // Fetch the rows and every linked list at the same time.
  const refFields = def.fields.filter((x) => x.type === "ref" && def.list.includes(x.name));
  const [{ data: rows }, ...refLists] = await Promise.all([
    db.from(def.table).select("*").order(def.order).limit(500),
    ...refFields.map((f) => db.from(f.ref!.table).select(`id, ${f.ref!.label}`)),
  ]);
  const refs: Record<string, Map<string, string>> = Object.fromEntries(refFields.map((f, i) => [
    f.name,
    new Map(((refLists[i].data ?? []) as unknown as Record<string, string>[]).map((r) => [r.id, r[f.ref!.label]])),
  ]));
  const cell = (name: string, v: unknown) => {
    if (refs[name]) return refs[name].get(String(v)) ?? "—";
    if (typeof v === "boolean") return v ? "Yes" : "—";
    if (Array.isArray(v)) return v.join(", ");
    return v === null || v === undefined || v === "" ? "—" : humanise(String(v)) === String(v) ? String(v) : String(v);
  };
  return (
    <div className="stack">
      <div className="row row--between">
        <h1 className="mb-0">{def.title}</h1>
        <Link className="btn btn--sm" href={`/admin/manage/${entity}/new`}>Add {def.singular}</Link>
      </div>
      {def.description && <p className="muted mb-0">{def.description}</p>}
      <div className="table-wrap"><table className="table">
        <thead><tr>{def.list.map((c) => <th key={c}>{def.fields.find((f) => f.name === c)?.label ?? c}</th>)}</tr></thead>
        <tbody>
          {(rows ?? []).map((r: Record<string, unknown>) => (
            <tr key={String(r.id)}>
              {def.list.map((c, i) => <td key={c}>{i === 0 ? <Link href={`/admin/manage/${entity}/${r.id}`}>{cell(c, r[c])}</Link> : cell(c, r[c])}</td>)}
            </tr>
          ))}
          {!rows?.length && <tr><td colSpan={def.list.length} className="muted">Nothing here yet.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
