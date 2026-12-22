import { test } from "node:test";
import assert from "node:assert/strict";
import { hashInviteToken, inviteExpiry, inviteState, isTeamRole, newInviteToken, roleLabel } from "../src/lib/team";

test("invite links are long, unique and stored only as a hash", () => {
  const a = newInviteToken();
  assert.ok(a.length >= 43);
  assert.notEqual(a, newInviteToken());
  assert.match(hashInviteToken(a), /^[0-9a-f]{64}$/);
  assert.equal(hashInviteToken(a), hashInviteToken(a));
});

test("invites expire after 7 days and work once", () => {
  const now = new Date("2026-12-22T10:00:00Z");
  const expires_at = inviteExpiry(now);
  assert.equal(expires_at, "2026-12-29T10:00:00.000Z");
  assert.equal(inviteState({ accepted_at: null, expires_at }, now), "open");
  assert.equal(inviteState({ accepted_at: null, expires_at }, new Date(expires_at)), "expired");
  assert.equal(inviteState({ accepted_at: now.toISOString(), expires_at }, now), "accepted");
});

test("only staff and owner are team roles", () => {
  assert.equal(isTeamRole("customer"), false);
  assert.equal(isTeamRole("admin"), true);
  assert.equal(roleLabel("admin"), "Owner");
});
