import { test } from "node:test";
import assert from "node:assert/strict";
import { brandFacts, brandGraph, HOME_DESCRIPTION, HOME_TITLE } from "../src/lib/brand-facts";
import { site } from "../src/lib/site";

test("the home page title leads with the brand and fits in a Google result", () => {
  assert.ok(HOME_TITLE.startsWith(site.brand));
  assert.ok(HOME_TITLE.length <= 60, `title is ${HOME_TITLE.length}`);
  assert.ok(HOME_DESCRIPTION.length <= 160, `description is ${HOME_DESCRIPTION.length}`);
});

test("structured data gives Google the site name and a PNG logo", () => {
  const [website, org] = brandGraph()["@graph"] as Record<string, unknown>[];
  assert.equal(website["@type"], "WebSite");
  assert.equal(website.name, site.brand);
  assert.match(String(website.url), /^https?:\/\/[^/]+\/$/, "must be the home page address");
  assert.deepEqual(website.publisher, { "@id": org["@id"] });
  assert.match(String(org.logo), /\.png$/);
});

test("every business fact has an answer", () => {
  for (const f of brandFacts) assert.ok(f.label && f.text.length > 10, f.label);
});
