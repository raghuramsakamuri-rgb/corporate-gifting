import Link from "next/link";
import { getCatalogue, getCategories, getCollections } from "@/lib/catalogue";
import { ProductGrid } from "@/components/product-card";
import { FilterSheet } from "@/components/filter-sheet";
import { PageHero } from "@/components/page-hero";
import { OCCASIONS } from "@/lib/site";

export const metadata = {
  title: "Corporate Gift Hampers & Gifts Catalogue",
  description: "Browse corporate gift hampers, dry fruit boxes, festive gifts and wedding favours. Filter by category, region, occasion or budget.",
};

type SP = Promise<Record<string, string | undefined>>;

export default async function CataloguePage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [products, categories, regions] = await Promise.all([
    getCatalogue({
      q: sp.q || undefined,
      category: sp.category || undefined,
      region: sp.region || undefined,
      occasion: sp.occasion || undefined,
      handmade: sp.handmade === "1",
      womenLed: sp.women === "1",
      team: sp.team === "1",
      maxPrice: sp.max ? Number(sp.max) : undefined,
      sort: (sp.sort as "featured") || "featured",
    }),
    getCategories(),
    getCollections("regional"),
  ]);
  const active = Object.entries(sp).filter(([, v]) => v).length;

  return (
    <>
      <PageHero compact eyebrow="The collection" title={<>A curated collection of <em>meaningful</em> things</>} lead="Every piece is chosen for its story, its maker or the experience it creates. Filter by region, craft, occasion or budget.">
        <div className="btn-row mt-1">
          <a href="/catalogue.pdf" className="btn btn--gold btn--sm" download>Download catalogue (PDF)</a>
          <a href="/occasions" className="btn btn--ghost-light btn--sm">Upcoming occasions</a>
        </div>
      </PageHero>
      <section className="section section--tight">
        <div className="container catalogue-layout">
          <FilterSheet active={active}>
          <form className="filters" method="get">
            <fieldset>
              <legend>Search</legend>
              <input type="search" name="q" defaultValue={sp.q} placeholder="Craft, product, material…" aria-label="Search" />
            </fieldset>
            <fieldset>
              <legend>Category</legend>
              <select name="category" defaultValue={sp.category ?? ""} aria-label="Category">
                <option value="">All categories</option>
                {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
              </select>
            </fieldset>
            <fieldset>
              <legend>Region · Stories from India</legend>
              <select name="region" defaultValue={sp.region ?? ""} aria-label="Region">
                <option value="">All regions</option>
                {regions.map((r) => <option key={r.id} value={r.slug}>{r.name}</option>)}
              </select>
            </fieldset>
            <fieldset>
              <legend>Occasion</legend>
              <select name="occasion" defaultValue={sp.occasion ?? ""} aria-label="Occasion">
                <option value="">Any occasion</option>
                {OCCASIONS.map((o) => <option key={o}>{o}</option>)}
              </select>
            </fieldset>
            <fieldset>
              <legend>Budget per item (₹)</legend>
              <input type="number" name="max" min={0} step={50} defaultValue={sp.max} placeholder="Up to…" aria-label="Maximum price" />
            </fieldset>
            <fieldset>
              <legend>Story</legend>
              <label><input type="checkbox" name="handmade" value="1" defaultChecked={sp.handmade === "1"} /> Handmade</label>
              <label><input type="checkbox" name="women" value="1" defaultChecked={sp.women === "1"} /> Women-led enterprise</label>
              <label><input type="checkbox" name="team" value="1" defaultChecked={sp.team === "1"} /> Team activity</label>
            </fieldset>
            <fieldset>
              <legend>Sort</legend>
              <select name="sort" defaultValue={sp.sort ?? "featured"} aria-label="Sort">
                <option value="featured">Featured</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
                <option value="new">Newest</option>
              </select>
            </fieldset>
            <button className="btn btn--sm btn--block">Apply filters</button>
            {active > 0 && <Link href="/catalogue" className="small center">Clear all</Link>}
          </form>
          </FilterSheet>
          <div>
            <p className="results-meta">{products.length} {products.length === 1 ? "piece" : "pieces"}</p>
            <ProductGrid products={products} empty={active ? "Nothing matches those filters yet — try widening them." : "The catalogue is being curated. Please check back soon, or send us an enquiry."} />
          </div>
        </div>
      </section>
    </>
  );
}
