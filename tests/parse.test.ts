import { test } from "node:test";
import assert from "node:assert/strict";
import { friendlyDbError, withoutNulls } from "../src/lib/admin/parse";

test("withoutNulls drops blank fields so database defaults apply", () => {
  assert.deepEqual(withoutNulls({ a: 1, b: null, c: false, d: "" }), { a: 1, c: false, d: "" });
});

test("friendlyDbError explains safety rules and common errors", () => {
  assert.match(friendlyDbError({ code: "23514", message: 'violates check constraint "makers_publish_needs_consent"' }), /consented/);
  assert.equal(friendlyDbError({ code: "23502", message: 'null value in column "name" violates not-null' }, [{ name: "name", label: "Name" }]), "Name is required.");
  assert.match(friendlyDbError({ code: "23505", message: 'duplicate key value violates unique constraint "makers_slug_key"' }), /slug/);
  assert.equal(friendlyDbError({ message: "something else" }), "something else");
});
