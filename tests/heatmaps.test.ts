import { test } from "node:test";
import assert from "node:assert/strict";
import { findPlaces, heatLevel, STATES, tallyPlaces } from "../src/lib/places";
import { activitySchema } from "../src/lib/activity";

test("places are understood as customers type them", () => {
  assert.deepEqual(findPlaces("Bangalore, Karnataka"), { states: ["KA"], cities: ["Bengaluru"] });
  assert.deepEqual(findPlaces("Navi Mumbai").cities, ["Navi Mumbai"]);
  assert.deepEqual(findPlaces("Greater Noida, UP").cities, ["Greater Noida"]);
  assert.deepEqual(new Set(findPlaces("chennai; HYDERABAD / new delhi").states), new Set(["TN", "TG", "DL"]));
  assert.deepEqual(findPlaces("Hosur, TN").states, ["TN"]);
  assert.deepEqual(findPlaces("follow up later"), { states: [], cities: [] });
  assert.deepEqual(findPlaces("Dubai"), { states: [], cities: [] });
});

test("each enquiry counts once per state; blanks and unknowns are kept apart", () => {
  const t = tallyPlaces(["Bengaluru; Mysuru", "Bangalore", "", "Dubai"]);
  assert.equal(t.states.KA, 2);
  assert.deepEqual(t.cities[0], ["Bengaluru", 2]);
  assert.equal(t.blank, 1);
  assert.equal(t.unknown, 1);
});

test("the state grid has all 36 states and territories, none overlapping", () => {
  assert.equal(STATES.length, 36);
  assert.equal(new Set(STATES.map(([, , c, r]) => `${c},${r}`)).size, 36);
});

test("heat levels run from 0 to 5", () => {
  assert.deepEqual([heatLevel(0, 10), heatLevel(1, 10), heatLevel(10, 10), heatLevel(0, 0)], [0, 1, 5, 0]);
});

test("page activity accepts only what our own page script sends", () => {
  const ok = { path: "/gifts/diwali", device: "phone", view: true, reached: [1, 2], clicks: [{ t: "#main>section:nth-of-type(2)>a:nth-of-type(1)", x: 3, y: 19 }] };
  assert.ok(activitySchema.safeParse(ok).success);
  assert.ok(activitySchema.safeParse({ ...ok, clicks: [{ t: "body>nav:nth-of-type(1)>a:nth-of-type(2)", x: 1, y: 1 }] }).success);
  assert.ok(!activitySchema.safeParse({ ...ok, path: "/a?email=x@y.z" }).success);
  assert.ok(!activitySchema.safeParse({ ...ok, clicks: [{ t: "<script>", x: 1, y: 1 }] }).success);
  assert.ok(!activitySchema.safeParse({ ...ok, clicks: [{ t: "#main", x: 20, y: 1 }] }).success);
});
