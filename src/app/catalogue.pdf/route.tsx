/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> is not an HTML image */
import { Document, Page, View, Text, Image, Link, StyleSheet, Font, renderToBuffer } from "@react-pdf/renderer";
import { getCatalogue } from "@/lib/catalogue";
import { photo } from "@/lib/photo";
import { parsePhotoPath, watermarked } from "@/lib/watermark";
import { site } from "@/lib/site";
import { env } from "@/lib/env";
import type { CatalogueProduct } from "@/lib/types";

/**
 * GET /catalogue.pdf — a printable catalogue of every published product, built
 * from live data so it is never out of date. Built-in PDF fonts have no rupee
 * glyph, so prices are written as "Rs.".
 */
export const dynamic = "force-dynamic";

// Keep words whole: no automatic hyphenation.
Font.registerHyphenationCallback((word) => [word]);

const C = { maroon: "#5a1a2d", maroonDark: "#3a0f1d", gold: "#c8963e", goldLight: "#e6c88a", ink: "#241a17", soft: "#5b4d47", line: "#e8dccb", paper: "#faf5ec" };

const s = StyleSheet.create({
  page: { padding: 36, fontFamily: "Helvetica", fontSize: 9.5, color: C.ink, backgroundColor: "#fffdf9" },
  cover: { backgroundColor: C.maroonDark, color: "#fff", padding: 56, justifyContent: "space-between" },
  mark: { width: 42, height: 42, backgroundColor: C.maroon, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  diamond: { width: 16, height: 16, backgroundColor: C.goldLight, transform: "rotate(45deg)" },
  coverBrand: { fontFamily: "Times-Roman", fontSize: 40, marginTop: 28 },
  coverTag: { fontSize: 10, letterSpacing: 3, color: C.goldLight, marginTop: 8, textTransform: "uppercase" },
  coverLead: { fontFamily: "Times-Italic", fontSize: 20, marginTop: 36, lineHeight: 1.35, color: "#f6ead0" },
  coverMeta: { fontSize: 10, color: "#f6ead0", lineHeight: 1.6 },
  h1: { fontFamily: "Times-Roman", fontSize: 22, color: C.maroon, marginBottom: 4 },
  eyebrow: { fontSize: 7.5, letterSpacing: 2, textTransform: "uppercase", color: C.gold, marginBottom: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  card: { width: "48.5%", borderWidth: 1, borderColor: C.line, borderRadius: 6, overflow: "hidden", backgroundColor: "#fff" },
  img: { width: "100%", height: 118, objectFit: "cover" },
  body: { padding: 10 },
  name: { fontFamily: "Times-Roman", fontSize: 14, color: C.maroon, marginBottom: 3 },
  desc: { color: C.soft, marginBottom: 5 },
  meta: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6 },
  price: { color: C.gold, fontFamily: "Helvetica-Bold" },
  small: { fontSize: 8, color: C.soft },
  footer: { position: "absolute", bottom: 18, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: C.soft },
  step: { flexDirection: "row", marginBottom: 8 },
  stepN: { width: 26, fontFamily: "Times-Roman", fontSize: 14, color: C.gold },
});

const price = (p: CatalogueProduct) =>
  p.price_inr === null ? "Price on request" : `Rs. ${Number(p.price_inr).toLocaleString("en-IN")} + GST`;
/** Watermarked photo bytes for each product, keyed by id. A photo that can't be loaded is left out. */
async function loadPhotos(products: CatalogueProduct[]) {
  const found = await Promise.all(products.map(async (p) => {
    const spec = p.image_url ? parsePhotoPath(photo(p.image_url, 700, "product", "jpg").split("/").slice(2)) : null;
    return [p.id, spec ? await watermarked(spec).catch(() => null) : null] as const;
  }));
  return new Map(found);
}

const pairs = <T,>(xs: T[]) => xs.reduce<T[][]>((acc, x, i) => (i % 2 ? acc[acc.length - 1].push(x) : acc.push([x]), acc), []);

function Footer() {
  return (
    <View style={s.footer} fixed>
      <Text>{site.brand} · {env.siteUrl.replace(/^https?:\/\//, "")}</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

function CatalogueDoc({ products, photos }: { products: CatalogueProduct[]; photos: Map<string, Buffer | null> }) {
  const groups = new Map<string, CatalogueProduct[]>();
  for (const p of products) {
    const k = p.category_name ?? "More gifts";
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const contact = [site.phone && `Phone / WhatsApp: ${site.phone}`, site.email && `Email: ${site.email}`, site.city, env.siteUrl.replace(/^https?:\/\//, "")].filter(Boolean);
  const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return (
    <Document title={`${site.brand} — Gift catalogue`} author={site.brand} subject="Corporate, event and wedding gifting catalogue">
      <Page size="A4" style={[s.page, s.cover]}>
        <View>
          <View style={s.mark}><View style={s.diamond} /></View>
          <Text style={s.coverBrand}>{site.brand}</Text>
          <Text style={s.coverTag}>Gifting with a story</Text>
          <Text style={s.coverLead}>{site.tagline}{"\n"}{site.promise}</Text>
        </View>
        <View>
          <Text style={[s.coverTag, { marginBottom: 8 }]}>Gift catalogue · {today}</Text>
          <Text style={s.coverMeta}>Corporate gifting · Events · Weddings{"\n"}{contact.join("\n")}</Text>
        </View>
      </Page>

      {[...groups.entries()].map(([group, items]) => (
        <Page key={group} size="A4" style={s.page}>
          <Text style={s.eyebrow}>The collection</Text>
          <Text style={[s.h1, { marginBottom: 14 }]}>{group}</Text>
          {pairs(items).map((pair) => (
            <View key={pair[0].id} style={s.row} wrap={false}>
              {pair.map((p) => (
                <View key={p.id} style={s.card}>
                  {photos.get(p.id) ? <Image style={s.img} src={{ data: photos.get(p.id)!, format: "jpg" }} /> : <View style={[s.img, { backgroundColor: C.paper }]} />}
                  <View style={s.body}>
                    <Link src={`${env.siteUrl}/products/${p.slug}`} style={{ textDecoration: "none" }}><Text style={s.name}>{p.name}</Text></Link>
                    {p.short_description ? <Text style={s.desc}>{p.short_description}</Text> : null}
                    {p.occasions.length > 0 && <Text style={[s.small, { marginBottom: 6 }]}>Good for: {p.occasions.slice(0, 3).join(", ")}</Text>}
                    <View style={s.meta}>
                      <Text style={s.price}>{price(p)}</Text>
                      <Text style={s.small}>{p.min_order_qty > 1 ? `Min. ${p.min_order_qty}` : p.stock_status === "made_to_order" ? "Made to order" : ""}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          ))}
          <Footer />
        </Page>
      ))}

      <Page size="A4" style={s.page}>
        <Text style={s.eyebrow}>How it works</Text>
        <Text style={[s.h1, { marginBottom: 16 }]}>From brief to doorstep</Text>
        {[
          ["Share your brief", "Occasion, number of gifts, budget per gift, delivery locations and date."],
          ["Get curated options", "We propose boxes from this catalogue or design a bespoke hamper, with a clear quotation."],
          ["Personalise", "Logo, brand colours, names, messages and story cards — every box can be personalised."],
          ["Quality checked & packed", "Every item is checked on arrival and again before packing."],
          ["Delivered & tracked", "To one office or to every recipient across India, tracked in your account."],
        ].map(([t, d], i) => (
          <View key={t} style={s.step}>
            <Text style={s.stepN}>{String(i + 1).padStart(2, "0")}</Text>
            <View style={{ flex: 1 }}><Text style={{ fontFamily: "Helvetica-Bold", color: C.maroon, marginBottom: 2 }}>{t}</Text><Text style={s.desc}>{d}</Text></View>
          </View>
        ))}
        <View style={{ marginTop: 18, padding: 16, backgroundColor: C.paper, borderRadius: 6 }}>
          <Text style={[s.name, { fontSize: 16 }]}>Request a quotation</Text>
          <Text style={s.desc}>Prices are before GST and delivery. Every order is quoted individually based on quantity, contents, packaging and personalisation.</Text>
          {contact.map((c) => <Text key={c} style={{ marginBottom: 2 }}>{c}</Text>)}
          <Link src={`${env.siteUrl}/enquire`} style={{ color: C.maroon, marginTop: 6 }}>{`${env.siteUrl.replace(/^https?:\/\//, "")}/enquire`}</Link>
        </View>
        <Footer />
      </Page>
    </Document>
  );
}

export async function GET() {
  const products = await getCatalogue({ sort: "featured" });
  const pdf = await renderToBuffer(<CatalogueDoc products={products} photos={await loadPhotos(products)} />);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="ARV-Gifting-and-Co-catalogue.pdf"`,
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
