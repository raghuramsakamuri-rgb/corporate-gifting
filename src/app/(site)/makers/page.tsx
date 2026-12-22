/* eslint-disable @next/next/no-img-element */
import { photo } from "@/lib/photo";
import Link from "next/link";
import { getMakers } from "@/lib/catalogue";
import { PageHero } from "@/components/page-hero";

export const metadata = {
  title: "The Makers Behind Our Gifts",
  description: "Meet the artisans and small enterprises behind our gifts. Every profile is published with the maker\u2019s consent.",
};

export default async function MakersPage() {
  const makers = await getMakers();
  return (
    <>
      <PageHero eyebrow="Crafted by people. Chosen with purpose." title={<>The <em>makers</em> behind the gifts</>} lead="Artisans, family workshops, cooperatives and enterprises we work with. Profiles are published with each maker's consent." />
      <section className="section">
        <div className="container">
          {makers.length ? (
            <div className="grid grid--3">
              {makers.map((m) => (
                <Link key={m.id} href={`/makers/${m.slug}`} className="card card-link stack">
                  <div className="maker-card">
                    {m.photo_url ? <img className="avatar" src={photo(m.photo_url, 160)} alt={m.name} /> : <span className="avatar">{m.name[0]}</span>}
                    <div>
                      <h3 className="mb-0" style={{ fontSize: "1.25rem" }}>{m.name}</h3>
                      <span className="small muted">{[m.city, m.state].filter(Boolean).join(", ")}</span>
                    </div>
                  </div>
                  {m.craft_specialisation && <p className="small mb-0"><strong>{m.craft_specialisation}</strong></p>}
                  {m.women_led && <span className="badge" style={{ justifySelf: "start" }}>Women-led</span>}
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">We&apos;re onboarding our first makers. Their profiles will appear here once they&apos;ve agreed to share their story.</div>
          )}
        </div>
      </section>
    </>
  );
}
