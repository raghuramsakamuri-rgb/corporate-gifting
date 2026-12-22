import { test } from "node:test";
import assert from "node:assert/strict";
import { seoPages } from "../src/lib/seo-pages";
import { occasions } from "../src/lib/occasions";
import { OCCASIONS } from "../src/lib/site";

const slugs = new Set(seoPages.map((p) => p.slug));

test("gift guides link only to guides and enquiry occasions that exist", () => {
  assert.equal(slugs.size, seoPages.length, "duplicate slug");
  for (const p of seoPages) {
    for (const r of p.related) assert.ok(slugs.has(r) && r !== p.slug, `${p.slug} → ${r}`);
    if (p.enquiryOccasion) assert.ok(OCCASIONS.includes(p.enquiryOccasion), `${p.slug}: ${p.enquiryOccasion}`);
  }
  for (const o of occasions) if (o.guide) assert.ok(slugs.has(o.guide), `${o.slug} → ${o.guide}`);
});

test("gift guide titles and descriptions fit in a Google result", () => {
  for (const p of seoPages) {
    assert.ok(`${p.title} · ARV Gifting & Co`.length <= 70, `${p.slug} title`);
    assert.ok(p.description.length <= 160, `${p.slug} description is ${p.description.length}`);
  }
});
