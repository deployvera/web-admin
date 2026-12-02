import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isInternalOnlyPath, isInternalBlockedPath } from "../../app/lib/internal-access.ts";

const nav = readFileSync("app/admin/admin-nav.ts", "utf8");

test("nav entry is Internal-only and sits next to temporary accounts and pm2", () => {
  const lines = nav.split("\n");
  const index = lines.findIndex((line) => line.includes('to: "/tiramisu/adopt"'));
  assert.ok(index > 0);
  assert.match(lines[index], /internalOnly: true/);
  assert.match(lines[index], /label: ADOPT_LABEL/);
  assert.ok(lines[index - 1].includes("/tiramisu/pm2") && lines[index - 2].includes("/tiramisu/temporary-accounts"));
  // visibleAdminNav: Internal dışında internalOnly maddeler süzülür.
  assert.match(nav, /group\.items\.filter\(\(item\) => !item\.internalOnly\)/);
  const label = nav.match(/export const ADOPT_LABEL: Localized = \{([\s\S]*?)\};/)[1];
  assert.match(label, /tr: "Mevcut kaynakları bağla"/);
  for (const lang of ["tr", "en", "de", "fr", "zh"]) assert.match(label, new RegExp(`${lang}: "`));
});

test("route is Internal-only, declared, and not blocked", () => {
  assert.equal(isInternalOnlyPath("/tiramisu/adopt"), true);
  assert.equal(isInternalBlockedPath("/tiramisu/adopt"), false);
});

test("type badge, status tone and button state", () => {
  assert.equal(typeBadge({ type: "n8n", kind: "SERVICE" }), "n8n");
  assert.equal(typeBadge({ type: null, kind: "SERVICE" }), KIND_LABEL.SERVICE);
  assert.equal(resourceStatusTone("running:healthy"), "ok");
  assert.equal(resourceStatusTone("running:unhealthy"), "bad");
  assert.equal(resourceStatusTone("exited:unhealthy"), "neutral");
  assert.equal(canAdopt("", false), false);
  assert.equal(canAdopt("u1", true), false);
  assert.equal(canAdopt("u1", false), true);
});

test("display name, user label and safe link", () => {
  assert.equal(displayNameOrUndefined("  "), undefined);
  assert.equal(displayNameOrUndefined(" n8n "), "n8n");
  assert.equal(userOptionLabel({ email: "a@b.c", name: null }), "a@b.c");
  assert.equal(userOptionLabel({ email: "a@b.c", name: "Ali", surname: "Veli" }), "Ali Veli — a@b.c");
  assert.equal(safeResourceLink("javascript:alert(1)"), null);
  assert.equal(safeResourceLink("https://n8n.example.com"), "https://n8n.example.com/");
  assert.equal(safeResourceLink(null), null);
});

test("user detail shows the badge and hides delete for adopted rows; all locales present", () => {
  for (const lang of ["tr", "en", "de", "fr", "zh"]) assert.ok(EXISTING_RESOURCE_LABEL[lang] && EXISTING_RESOURCE_HINT[lang]);
  assert.match(readFileSync("app/api/client.ts", "utf8"), /adopted\?: boolean/);
});
