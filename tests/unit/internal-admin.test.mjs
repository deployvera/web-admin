import test from "node:test";
import assert from "node:assert/strict";

const now = Date.parse("2026-12-02T12:00:00Z");

test("expiry labels count remaining days", () => {
  assert.equal(daysLeft("2026-12-14T12:00:00Z", now), 12);
  assert.equal(expiryLabel("2026-12-14T12:00:00Z", now).tr, "12 gün kaldı");
  assert.equal(expiryLabel("2026-12-01T12:00:00Z", now).tr, "süresi doldu");
  assert.equal(expiryLabel("2026-12-03T00:00:00Z", now).en, "1 day left");
});

test("status tones", () => {
  assert.equal(accountStatusTone("ACTIVE"), "ok");
  assert.equal(accountStatusTone("EXPIRED"), "warn");
  assert.equal(accountStatusTone("DISABLED"), "neutral");
  assert.equal(pm2StatusTone("online"), "ok");
  assert.equal(pm2StatusTone("errored"), "bad");
  assert.equal(pm2StatusTone("stopped"), "neutral");
});

test("pm2 formatting", () => {
  assert.equal(formatUptime(0), "—");
  assert.equal(formatUptime(90_000), "1dk");
  assert.equal(formatUptime(3_700_000), "1s 1dk");
  assert.equal(formatMemoryMb(104_857_600), "100");
  assert.ok(endOfDayIso("2026-12-31"));
  assert.equal(endOfDayIso("nope"), null);
});
