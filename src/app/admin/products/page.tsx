import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatINR, humanise } from "@/lib/format";

type SP = Promise<Record<string, string | undefined>>;

export default async function AdminProducts({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const db = await createClient();
  let q = db.from("products").select("id, slug, name, price_inr, stock_status, is_published, is_featured, categories(name), makers(name), product_stories(product_id), story_cards(id), product_images(url, sort_order)").order("name");
  if (sp.q) q = q.ilike("name", `%${sp.q.replace(/[%_]/g, "")}%`);
  if (sp.status === "draft") q = q.eq("is_published", false);
  if (sp.status === "published") q = q.eq("is_published", true);
  const { data } = await q.limit(500);
  return (
    <div className="stack">
      <div className="row row--between">
        <h1 className="mb-0">Products</h1>
        <Link className="btn btn--sm" href="/admin/products/new">Add product</Link>
      </div>
      <form className="filters">
        <div className="field"><label htmlFor="q">Search</label><input id="q" name="q" defaultValue={sp.q ?? ""} /></div>
        <div className="field"><label htmlFor="s">Status</label><select id="s" name="status" defaultValue={sp.status ?? ""}><option value="">All</option><option value="published">Published</option><option value="draft">Draft</option></select></div>
        <button className="btn btn--outline btn--sm">Filter</button>
      </form>
      <div className="table-wrap"><table className="table">
        <thead><tr><th /><th>Product</th><th>Category</th><th>Maker</th><th className="num">Price</th><th>Stock</th><th>Story</th><th>Status</th></tr></thead>
        <tbody>
          {data?.map((p) => {
            const img = ((p.product_images ?? []) as { url: string; sort_order: number }[]).sort((a, b) => a.sort_order - b.sort_order)[0];
            const hasStory = Array.isArray(p.product_stories) ? p.product_stories.length > 0 : Boolean(p.product_stories);
            const hasCard = Array.isArray(p.story_cards) ? p.story_cards.length > 0 : Boolean(p.story_cards);
            return (
              <tr key={p.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <td style={{ width: 56 }}>{img ? <img src={img.url} alt="" width={48} height={48} style={{ objectFit: "cover", borderRadius: 6 }} /> : <span className="badge badge--warning">No image</span>}</td>
                <td><Link href={`/admin/products/${p.id}`}>{p.name}</Link>{p.is_featured && <span className="badge badge--dark" style={{ marginLeft: 6 }}>Featured</span>}</td>
                <td className="small">{(p.categories as unknown as { name: string } | null)?.name ?? "—"}</td>
                <td className="small">{(p.makers as unknown as { name: string } | null)?.name ?? "—"}</td>
                <td className="num">{formatINR(p.price_inr)}</td>
                <td className="small">{humanise(p.stock_status)}</td>
                <td className="small">{hasStory ? "Story" : "—"}{hasCard ? " · card" : ""}</td>
                <td>{p.is_published ? <span className="badge badge--success">Published</span> : <span className="badge badge--muted">Draft</span>}</td>
              </tr>
            );
          })}
          {!data?.length && <tr><td colSpan={8} className="muted">No products yet. <Link href="/admin/products/new">Add the first one</Link>.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
