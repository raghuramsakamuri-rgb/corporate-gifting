/* eslint-disable @next/next/no-img-element */
import { photo } from "@/lib/photo";
import { notFound } from "next/navigation";
import { getCatalogue, getMaker } from "@/lib/catalogue";
import { ProductGrid } from "@/components/product-card";
import { formatDate, humanise } from "@/lib/format";

type P = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: P }) {
  const m = await getMaker((await params).slug);
  return { title: m?.name ?? "Maker" };
}

export default async function MakerPage({ params }: { params: P }) {
  const m = await getMaker((await params).slug);
  if (!m) notFound();
  const products = await getCatalogue({ maker: m.slug });
  const stories = (m.maker_stories ?? []).filter((s) => s.is_published).sort((a, b) => a.sort_order - b.sort_order);
  return (
    <>
      <section className="section section--paper section--pattern">
        <div className="container split">
          <div>
            <p className="eyebrow">{humanise(m.maker_type)}{m.state ? ` · ${[m.city, m.state].filter(Boolean).join(", ")}` : ""}</p>
            <h1 style={{ color: "var(--maroon-800)" }}>{m.name}</h1>
            {m.craft_specialisation && <p className="lead"><strong>{m.craft_specialisation}</strong></p>}
            {m.background_story && <div className="prose"><p>{m.background_story}</p></div>}
            <div className="row">{m.women_led && <span className="badge">Women-led</span>}</div>
          </div>
          <div className="frame frame--arch" style={{ aspectRatio: "4/5", background: "var(--paper)" }}>
            {m.photo_url ? <img src={photo(m.photo_url, 900)} alt={m.name} /> : <div style={{ height: "100%", display: "grid", placeItems: "center", fontFamily: "var(--font-display)", fontSize: "5rem", color: "var(--maroon-700)" }}>{m.name[0]}</div>}
          </div>
        </div>
      </section>
      <section className="section section--tight">
        <div className="container two-col">
          <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
            {stories.map((s) => (
              <article key={s.id}>
                <h2 style={{ fontSize: "1.6rem" }}>{s.title}</h2>
                {s.media_url && <img src={photo(s.media_url, 900)} alt="" className="frame mb-1" />}
                <div className="prose"><p>{s.body}</p></div>
              </article>
            ))}
          </div>
          <aside className="stack">
            {m.organisation_details && <div className="card"><p className="card__title">About the organisation</p><p className="small mb-0">{m.organisation_details}</p></div>}
            {m.impact_verified_at && m.impact_summary && (
              <div className="card card--paper">
                <p className="card__title">Verified impact</p>
                <p className="small">{m.impact_summary}</p>
                <p className="tiny muted mb-0">Verified {formatDate(m.impact_verified_at)}{m.impact_source ? ` · Source: ${m.impact_source}` : ""}</p>
              </div>
            )}
          </aside>
        </div>
      </section>
      <section className="section section--paper section--tight">
        <div className="container">
          <h2>Pieces by {m.name}</h2>
          <ProductGrid products={products} empty="No pieces from this maker are listed right now." />
        </div>
      </section>
    </>
  );
}
