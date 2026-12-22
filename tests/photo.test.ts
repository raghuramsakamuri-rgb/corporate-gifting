import test from "node:test";
import assert from "node:assert/strict";
import { photo } from "../src/lib/photo";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";

test("our photo hosts are routed through the watermark", () => {
  assert.equal(photo("https://images.unsplash.com/photo-12-ab?w=1200", 700, "product"), "/photos/v1/700/product/u/photo-12-ab.webp");
  assert.equal(photo("https://example.supabase.co/storage/v1/object/public/products/a b.jpg", 900), "/photos/v1/900/scene/s/products/a%20b.jpg.webp");
});
test("private files and other hosts are left alone", () => {
  for (const u of ["https://example.supabase.co/storage/v1/object/sign/x/a.jpg?token=1", "https://evil.test/photo-1", "/already/local.webp"]) assert.equal(photo(u), u);
});
