/* eslint-disable @next/next/no-img-element */
import { aiReady } from "@/lib/nav-sections";
import { photo, type PhotoStyle } from "@/lib/photo";
import Link from "next/link";
import { getCatalogue, getCollections, getMakers } from "@/lib/catalogue";
import { ProductGrid } from "@/components/product-card";
import { Arrow } from "@/components/brand";
import { OrderStory } from "@/components/order-story";
import { RiseText } from "@/components/rise-text";
import { Testimonials } from "@/components/testimonials";
import { upcomingOccasions, orderByDate } from "@/lib/occasions";
import { formatDate } from "@/lib/format";
import { festivals, PLAN_YEAR } from "@/lib/festivals";
import { ABOUT_LINE, brandFacts } from "@/lib/brand-facts";

// Royalty-free imagery carried over from the original brand website (Unsplash licence).
const img = (id: string, style: PhotoStyle, w: 700 | 900 = 700) => photo(`https://images.unsplash.com/photo-${id}`, w, style);

const orderSteps = [
  { title: "Chosen for your occasion", text: "Tell us who the gifts are for, how many and your budget. We put the contents together with you and line up the suppliers.", src: img("1695568181310-41f4133d1279", "hero", 900), alt: "Barfi with silver leaf arranged around a bowl of almonds" },
  { title: "Made yours", text: "Your logo, names, message and packaging are agreed before anything is made.", src: img("1669994814741-fa5a07c97c67", "hero", 900), alt: "A navy gift box tied with silver ribbon" },
  { title: "Checked and packed", text: "We check quantity and quality when stock arrives, and again before packing.", src: img("1699788201352-c700fd34a38c", "hero", 900), alt: "A person in an apron holding a wrapped gift box" },
  { title: "Delivered on a date we can keep", text: "Our team commits to a delivery date only after checking it can be met. Then you follow it to the doorstep.", src: img("1544639044-4f142ceb6a2b", "hero", 900), alt: "Two hands holding out a wrapped gift" },
];

export default async function Home() {
  const [handmade, featured, experiential, makers, regions] = await Promise.all([
    getCatalogue({ handmade: true, limit: 4, sort: "featured" }),
    getCatalogue({ limit: 4, sort: "featured" }),
    getCatalogue({ group: "beyond_the_ordinary", limit: 4, sort: "featured" }),
    getMakers(),
    getCollections("regional"),
  ]);

  // Until there are handmade pieces to show, lead with the featured gifts and wording that is true of them.
  const hasHandmade = handmade.length > 0;

  return (
    <>
      {/* Hero */}
      <section className="hero">
        <div className="container hero__grid">
          <div>
            <p className="eyebrow">Corporate · Events · Weddings</p>
            <h1>
              <RiseText>Offer a <em>story</em>, not just a catalogue.</RiseText>
            </h1>
            <p className="lead">
              Curated hampers and gift boxes for your team, clients and guests, personalised with your branding and message. Tell us the occasion and
              budget, then follow your order from packing to doorstep.
            </p>
            <div className="btn-row">
              <Link href="/enquire" className="btn">Get a free quote <Arrow /></Link>
              <Link href="/catalogue" className="btn btn--outline">Explore the collection</Link>
            </div>
          </div>
          <div className="hero__visual">
            <div className="hero__img hero__img--main"><img src={img("1608755728617-aefab37d2edd", "hero", 900)} alt="A premium gift box with ribbon" /></div>
            <div className="hero__img hero__img--a"><img src={img("1577083753695-e010191bacb5", "scene")} alt="Lit diyas" /></div>
            <div className="hero__img hero__img--b"><img src={img("1695568181363-af5c78f4d059", "product")} alt="Indian sweets on a brass platter" /></div>
          </div>
        </div>
      </section>

      {/* 1. Gifting with a story */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">Gifting with a story</p>
            <h2>Every Gift Has a Story. Let Yours Be Meaningful.</h2>
            <p className="lead">
              {hasHandmade
                ? "Artisan-made and regionally inspired pieces, each with the maker, craft and place behind it — printed on a story card that travels in the box."
                : "Curated hampers and gift boxes for festivals, teams and clients, tailored to your quantity, budget and branding."}
            </p>
          </div>
          <ProductGrid swipe products={hasHandmade ? handmade : featured} />
          <p className="mt-2"><Link href={hasHandmade ? "/catalogue?handmade=1" : "/catalogue"} className="link-arrow">{hasHandmade ? "See all handmade gifts" : "See the full catalogue"} <Arrow /></Link></p>
        </div>
      </section>

      {/* Stories from India strip */}
      <section className="section section--paper section--tight">
        <div className="container">
          <div className="row row--between mb-2">
            <div>
              <p className="eyebrow">Stories from India</p>
              <h2 className="mb-0">Region-themed gifting</h2>
            </div>
            <Link href="/stories-from-india" className="link-arrow">All regions <Arrow /></Link>
          </div>
          <div className="grid grid--4 swipe">
            {regions.slice(0, 8).map((r) => (
              <Link key={r.id} href={`/stories-from-india/${r.slug}`} className="region-card">
                {r.hero_image_url && <img src={photo(r.hero_image_url, 700, "tile")} alt="" loading="lazy" />}
                <div>
                  <h3>{r.name}</h3>
                  <p>{r.tagline}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Beyond the Ordinary — appears once there are experiential gifts to show */}
      {experiential.length > 0 && (
      <section className="section">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">Beyond the Ordinary</p>
            <h2>Not Just Gifts. Experiences Worth Remembering.</h2>
            <p className="lead">Puzzles, games, art and DIY kits that people open, play, make and share — for onboarding, team days, retreats and celebrations.</p>
          </div>
          <ProductGrid swipe products={experiential} />
          <p className="mt-2"><Link href="/beyond-the-ordinary" className="link-arrow">Explore experiential gifting <Arrow /></Link></p>
        </div>
      </section>
      )}

      {/* 3. Intelligence Meets Imagination — appears once the AI consultant is connected */}
      {aiReady() && (
      <section className="section section--band">
        <div className="container split">
          <div>
            <p className="eyebrow">Intelligence meets imagination</p>
            <h2>Your Ideas. Our Creativity. AI-Powered Gifting.</h2>
            <p className="lead">
              Tell our gifting consultant about your company, occasion, people and budget. It proposes three distinct concepts built only from products we
              actually stock — priced from our live catalogue, with packaging, personalisation and a delivery feasibility check — then refines them with you.
            </p>
            <div className="btn-row">
              <Link href="/consultant" className="btn">Start a gifting brief <Arrow /></Link>
            </div>
          </div>
          <div className="card">
            <p className="small muted">Example brief</p>
            <p style={{ fontFamily: "var(--font-display)", fontSize: "1.2rem" }}>
              “500 welcome kits for a technology company, ₹1,500 per employee. Creative, useful and memorable.”
            </p>
            <ul className="checklist mb-0">
              <li><span>A creative productivity kit</span></li>
              <li><span>An Indian contemporary lifestyle kit</span></li>
              <li><span>An experiential puzzle and art kit</span></li>
            </ul>
          </div>
        </div>
      </section>
      )}

      {/* 4. Crafted by People — appears once the first maker profile is published */}
      {makers.length > 0 && (
      <section className="section">
        <div className="container">
          <div className="section-head section-head--center">
            <p className="eyebrow">Crafted by people. Chosen with purpose.</p>
            <h2>Meet the makers behind the gifts</h2>
            <p className="lead">Every maker profile is published with their consent, and impact information appears only once we&apos;ve verified it.</p>
          </div>
            <div className="grid grid--3">
              {makers.slice(0, 6).map((m) => (
                <Link key={m.id} href={`/makers/${m.slug}`} className="card card-link maker-card">
                  {m.photo_url ? <img className="avatar" src={photo(m.photo_url, 160)} alt={m.name} /> : <span className="avatar">{m.name[0]}</span>}
                  <div>
                    <h3 className="mb-0" style={{ fontSize: "1.2rem" }}>{m.name}</h3>
                    <p className="small muted mb-0">{[m.craft_specialisation, m.state].filter(Boolean).join(" · ")}</p>
                  </div>
                </Link>
              ))}
            </div>
        </div>
      </section>
      )}

      {/* 5. Every Step, Made Visible */}
      <section className="section section--paper">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">Every step, made visible</p>
            <h2>Know where your gifts are, every step of the way</h2>
            <p className="lead">Follow your order from your dashboard, with photos as your boxes come together.</p>
          </div>
          <OrderStory steps={orderSteps} />
          <p className="philosophy">Your gifting, delivered when it matters.</p>
        </div>
      </section>

      {/* 6. Made for Every Occasion */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">Made for every occasion</p>
            <h2>Corporate gifting, events and weddings</h2>
          </div>
          <div className="occasion-tiles swipe">
            <Link href="/enquire" className="occasion-tile">
              <img src={img("1513885045260-6b3086b24c17", "tile")} alt="" />
              <h3>Corporate gifting</h3>
              <p>Onboarding, festive, client and leadership gifting at any scale.</p>
            </Link>
            <Link href="/events" className="occasion-tile">
              <img src={img("1773828755374-0ee802d9f44b", "tile")} alt="" />
              <h3>Events & conferences</h3>
              <p>Delegate kits, speaker gifts and custom event souvenirs.</p>
            </Link>
            <Link href="/weddings" className="occasion-tile">
              <img src={img("1745573673416-66e829644ae9", "tile")} alt="" />
              <h3>Weddings & celebrations</h3>
              <p>Welcome hampers, guest kits and personalised return gifts.</p>
            </Link>
          </div>
        </div>
      </section>

      <section className="section section--band">
        <div className="container split">
          <div>
            <p className="eyebrow">Yearly gifting plan {PLAN_YEAR}</p>
            <h2>One plan. Every festival.</h2>
            <p className="lead">Choose your festivals once. We plan the gifts with you at the start of the year, then deliver for each one.</p>
            <div className="btn-row"><Link href="/yearly-plan" className="btn">Plan my year <Arrow /></Link></div>
          </div>
          <ul className="plan-dates">
            {["sankranti-pongal", "holi", "ugadi", "raksha-bandhan", "ganesh-chaturthi", "diwali"].map((s) => festivals.find((f) => f.slug === s)!).map((f) => (
              <li key={f.slug}><span>{formatDate(f.date, { day: "numeric", month: "short" })}</span>{f.name}</li>
            ))}
          </ul>
        </div>
      </section>

      {upcomingOccasions().length > 0 && (
        <section className="section section--tight">
          <div className="container">
            <div className="section-head">
              <p className="eyebrow">Coming up</p>
              <h2>Plan your next gifting occasion</h2>
            </div>
            <div className="coming-up">
              {upcomingOccasions().slice(0, 3).map((o) => {
                const by = orderByDate(o);
                return (
                  <Link key={o.slug} href={`/occasions#${o.slug}`} className="card card-link coming-up__card">
                    <span className="eyebrow">{o.when}</span>
                    <strong>{o.name}</strong>
                    <span className="small muted">{by ? `Order by ${formatDate(by)}` : "Short on time? Ask us"}</span>
                  </Link>
                );
              })}
            </div>
            <p className="mt-1 mb-0"><Link href="/occasions">See all upcoming occasions →</Link></p>
          </div>
        </section>
      )}

      <Testimonials />

      <section className="section">
        <div className="container split glance-split">
          <div>
            <p className="eyebrow">At a glance</p>
            <h2>What is ARV Gifting &amp; Co?</h2>
            <p className="lead">{ABOUT_LINE}</p>
            <p className="mb-0"><Link href="/about" className="link-arrow">More about us <Arrow /></Link></p>
          </div>
          <dl className="glance">
            {brandFacts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.text}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>Have a brief already? <em>Let&apos;s talk.</em></h2>
              <p>Share your requirements and our team will come back with curated options and a quotation.</p>
            </div>
            <div className="btn-row">
              <Link href="/enquire" className="btn">Send an enquiry</Link>
              <Link href="/gift-box" className="btn btn--outline">Build your own box</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
