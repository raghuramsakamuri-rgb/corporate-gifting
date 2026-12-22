import assert from "node:assert/strict";
import { test } from "node:test";
import { festivals, openFestivals, pickedDates } from "../src/lib/festivals";

const now = new Date("2026-12-22T06:00:00Z");
const from = (o: Record<string, string>) => (k: string) => o[k] ?? "";

test("festivals are in date order and close once they are near", () => {
  assert.deepEqual(festivals.map((f) => f.date), festivals.map((f) => f.date).sort());
  assert.equal(new Set(festivals.map((f) => f.slug)).size, festivals.length);
  assert.equal(openFestivals(now).length, festivals.length);
  assert.ok(!openFestivals(new Date("2027-01-10T06:00:00Z")).some((f) => f.slug === "sankranti-pongal"));
});

test("picked festivals and own dates become one schedule", () => {
  const { rows, error } = pickedDates(from({ own_name_1: "Founder's day", own_date_1: "2027-06-01" }), ["diwali", "holi", "nonsense"], now);
  assert.equal(error, null);
  assert.deepEqual(rows.map((r) => r.name), ["Holi", "Founder's day", "Diwali"]);
  assert.equal(rows[2].order_by, "2027-08-30");
});

test("incomplete, past, repeated or empty choices are refused", () => {
  assert.ok(pickedDates(from({}), [], now).error);
  assert.ok(pickedDates(from({ own_name_1: "Founder's day" }), ["holi"], now).error);
  assert.ok(pickedDates(from({ own_name_1: "X", own_date_1: "2026-01-01" }), [], now).error);
  assert.ok(pickedDates(from({ own_name_1: "X", own_date_1: "2027-02-31" }), [], now).error);
  assert.ok(pickedDates(from({ own_name_1: "diwali", own_date_1: "2027-10-30" }), ["diwali"], now).error);
});
