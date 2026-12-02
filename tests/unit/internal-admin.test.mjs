import test from "node:test";
import assert from "node:assert/strict";
import { accountStatusTone, daysLeft, endOfDayIso, expiryLabel, formatMemoryMb, formatUptime, pm2StatusTone, winsvcStatusTone, itemKind, itemKey, itemTone, itemRunning, itemActions, actionNeedsConfirm } from "../../app/admin/internal-admin.ts";

const now = Date.parse("2026-12-02T12:00:00Z");

test("expiry labels count remaining days", () => {
  assert.equal(daysLeft("2026-12-14T12:00:00Z", now), 12);
  assert.equal(expiryLabel("2026-12-14T12:00:00Z", now).tr, "12 gün kaldı");
  assert.equal(expiryLabel("2026-12-01T12:00:00Z", now).tr, "süresi doldu");
  assert.equal(expiryLabel("2026-12-03T00:00:00Z", now).en, "1 day left");
});

test("permanent accounts have no expiry", () => {
  assert.equal(expiryLabel(null, now).tr, "Süresiz");
  assert.equal(expiryLabel(null, now).zh, "永久");
  assert.equal(daysLeft(null, now), Infinity);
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

const pm2Item = { name: "api", pmId: 1, status: "online", cpu: 1, memoryBytes: 1, uptimeMs: 1, restarts: 0, mode: "fork", instances: 1 };
const svcRunning = { kind: "winsvc", name: "InternalBridge", displayName: "Internal", status: "Running", startType: "Automatic" };
const svcStopped = { ...svcRunning, status: "Stopped" };

test("host items: kind defaults to pm2 (old bridges send no kind), keys never collide across kinds", () => {
  assert.equal(itemKind(pm2Item), "pm2");
  assert.equal(itemKind(svcRunning), "winsvc");
  assert.notEqual(itemKey(pm2Item), itemKey({ ...svcRunning, name: "api" }));
  assert.equal(itemKey(svcRunning), "winsvc:InternalBridge");
});

test("windows service status tone and running state", () => {
  assert.equal(winsvcStatusTone("Running"), "ok");
  assert.equal(winsvcStatusTone("Stopped"), "neutral");
  assert.equal(winsvcStatusTone("StopPending"), "neutral");
  assert.equal(itemTone(svcRunning), "ok");
  assert.equal(itemTone(pm2Item), "ok");
  assert.equal(itemTone({ ...pm2Item, status: "errored" }), "bad");
  assert.equal(itemRunning(svcRunning), true);
  assert.equal(itemRunning(svcStopped), false);
  assert.equal(itemRunning({ ...pm2Item, status: "stopped" }), false);
});

test("row actions: pm2 has reload, Windows services do not; stop/start follow state", () => {
  assert.deepEqual(itemActions(pm2Item), ["restart", "reload", "stop"]);
  assert.deepEqual(itemActions({ ...pm2Item, status: "stopped" }), ["restart", "reload", "start"]);
  assert.deepEqual(itemActions(svcRunning), ["restart", "stop"]);
  assert.deepEqual(itemActions(svcStopped), ["restart", "start"]);
  assert.equal(actionNeedsConfirm("restart"), true);
  assert.equal(actionNeedsConfirm("stop"), true);
  assert.equal(actionNeedsConfirm("start"), false);
  assert.equal(actionNeedsConfirm("reload"), false);
});
