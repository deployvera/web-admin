import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { emailCopy, failureShare, kindLabel, pivotByKind } from "../../app/admin/email-delivery.ts";

const rows = [
  { kind: "otp", status: "SENT", last_24h: 8, last_7d: 40 },
  { kind: "otp", status: "FAILED", last_24h: 2, last_7d: 3 },
  { kind: "invoice_overdue", status: "SENT", last_24h: 1, last_7d: 5 },
  { kind: "newsletter", status: "SENT", last_24h: 0, last_7d: 9 },
];

test("pivot groups by kind per window and sorts failing kinds first", () => {
  const day = pivotByKind(rows, "last_24h");
  assert.deepEqual(day.map((row) => row.kind), ["otp", "invoice_overdue"]);
  assert.equal(day[0].total, 10);
  assert.equal(pivotByKind(rows, "last_7d").length, 3);
});

test("failure share ignores suppressed and queued rows", () => {
  assert.equal(failureShare({ SENT: 8, FAILED: 2, SKIPPED_SUPPRESSED: 50 }), 20);
  assert.equal(failureShare({}), 0);
});

test("all five locales have the full copy and the nav entry exists", () => {
  const keys = Object.keys(emailCopy("en")).sort();
  for (const lang of ["tr", "en", "de", "fr", "zh"]) {
    assert.deepEqual(Object.keys(emailCopy(lang)).sort(), keys, lang);
    assert.match(emailCopy(lang).spike(3, 10), /30/);
    assert.ok(kindLabel("otp", lang));
  }
  assert.equal(kindLabel("unknown_kind", "tr"), "unknown_kind");
  assert.match(readFileSync(new URL("../../app/admin/admin-nav.ts", import.meta.url), "utf8"), /to: "\/tiramisu\/emails"/);
  assert.match(readFileSync(new URL("../../app/admin/routes.ts", import.meta.url), "utf8"), /route\("emails", "admin\/emails.tsx"\)/);
});
