import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { abuseCopy, countOpenQuarantines, sortSignals, ABUSE_CLASSIFICATIONS } from "../../app/admin/abuse-signals.ts";

test("badge counts only open block/quarantine events", () => {
  assert.equal(countOpenQuarantines([
    { status: "OPEN", level: "block" }, { status: "OPEN", level: "quarantine" },
    { status: "OPEN", level: "warn" }, { status: "RELEASED", level: "block" },
  ]), 2);
  assert.equal(countOpenQuarantines(null), 0);
});

test("signals sort by severity then newest first", () => {
  const rows = [
    { level: "warn", created_at: "2026-11-22T10:00:00Z" },
    { level: "quarantine", created_at: "2026-11-20T10:00:00Z" },
    { level: "block", created_at: "2026-11-19T10:00:00Z" },
    { level: "quarantine", created_at: "2026-11-21T10:00:00Z" },
  ];
  assert.deepEqual(sortSignals(rows).map((r) => r.created_at.slice(8, 10) + r.level[0]), ["19b", "21q", "20q", "22w"]);
});

test("all five locales have the full copy, labels and levels; route and nav exist", () => {
  const keys = Object.keys(abuseCopy("en")).sort();
  for (const lang of ["tr", "en", "de", "fr", "zh"]) {
    const c = abuseCopy(lang);
    assert.deepEqual(Object.keys(c).sort(), keys, lang);
    for (const k of keys) if (typeof c[k] === "string") assert.ok(c[k], `${lang}.${k}`);
    for (const label of ABUSE_CLASSIFICATIONS) assert.ok(c.label(label));
    assert.match(c.badgeTitle(3), /3/);
  }
  assert.equal(abuseCopy("tr").label("MALICIOUS_SUSPECTED"), "KÖTÜ NİYET");
  assert.equal(abuseCopy("tr").label("COMPROMISE_SUSPECTED"), "ELE GEÇİRİLME");
  assert.equal(abuseCopy("tr").label("UNDETERMINED"), "BELİRSİZ");
  assert.match(readFileSync(new URL("../../app/admin/admin-nav.ts", import.meta.url), "utf8"), /to: "\/tiramisu\/abuse-signals"/);
  assert.match(readFileSync(new URL("../../app/admin/routes.ts", import.meta.url), "utf8"), /route\("abuse-signals", "admin\/abuse-signals.tsx"\)/);
});
