import assert from "node:assert/strict";
import test from "node:test";
import { summarizeLoad, topCpuConsumers } from "../../app/admin/load-summary.ts";

test("load per vCPU maps to ok / busy / overloaded", () => {
  assert.equal(summarizeLoad([1, 1, 1], 6).level, "ok");
  assert.equal(summarizeLoad([4.5, 4, 4], 6).level, "busy");
  assert.equal(summarizeLoad([17.3, 18.4, 15.8], 6).level, "overloaded");
});

test("perCpu is the 1-minute load divided by vCPU count", () => {
  assert.equal(summarizeLoad([6, 3, 3], 6).perCpu, 1);
  assert.equal(summarizeLoad([3, 3, 3], 4).perCpu, 0.75);
});

test("missing load or vCPU count is reported as unknown, never as ok", () => {
  assert.equal(summarizeLoad([], 6).level, "unknown");
  assert.equal(summarizeLoad([null, null, null], 6).level, "unknown");
  assert.equal(summarizeLoad([2, 2, 2], null).level, "unknown");
  assert.equal(summarizeLoad([2, 2, 2], 0).level, "unknown");
  assert.equal(summarizeLoad([2, 2, 2], null).perCpu, null);
});

test("trend compares the 1-minute load with the 15-minute load", () => {
  assert.equal(summarizeLoad([12, 8, 5], 6).trend, "rising");
  assert.equal(summarizeLoad([6.8, 12.9, 14.4], 6).trend, "falling");
  assert.equal(summarizeLoad([5, 5.2, 5.1], 6).trend, "steady");
  assert.equal(summarizeLoad([5, 5], 6).trend, "unknown");
  assert.equal(summarizeLoad([0, 1, 0], 6).trend, "unknown", "15 dk sıfırsa oran anlamsız");
});

const row = (name, cpu, mem, email = "a@x.io") => ({ name, user_email: email, current: { cpuPercent: cpu, memoryMb: mem } });

test("topCpuConsumers merges projects and platform containers, highest CPU first", () => {
  const top = topCpuConsumers({
    resources: [row("web", 8, 300), row("api", 20, 500, "b@x.io")],
    unmapped: [{ name: "coolify-helper", label: "Coolify yardımcı", cpuPercent: 35, memoryMb: 90 }, { name: "proxy", cpuPercent: 3, memoryMb: 50 }],
  });
  assert.deepEqual(top.map((c) => c.name), ["Coolify yardımcı", "api", "web", "proxy"]);
  assert.deepEqual(top.map((c) => c.kind), ["platform", "project", "project", "platform"]);
  assert.equal(top[1].owner, "b@x.io");
  assert.equal(top[0].owner, undefined);
});

test("topCpuConsumers skips idle and unmeasured rows and honours the limit", () => {
  const resources = Array.from({ length: 8 }, (_, i) => row(`p${i}`, i + 1, 10));
  resources.push(row("idle", 0, 10), row("nodata", null, null));
  const top = topCpuConsumers({ resources, unmapped: [] }, 3);
  assert.deepEqual(top.map((c) => c.name), ["p7", "p6", "p5"]);
});
