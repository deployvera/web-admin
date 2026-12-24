import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KIND_LABEL, canAdopt, displayNameOrUndefined, resourceStatusTone, safeResourceLink, typeBadge, userOptionLabel, EXISTING_RESOURCE_LABEL, EXISTING_RESOURCE_HINT, ADMIN_USER_SUFFIX, adoptUserOptions, defaultOwnerId } from "../../app/admin/adopt-resources.ts";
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
  assert.match(readFileSync("app/admin/routes.ts", "utf8"), /route\("adopt", "admin\/adopt\.tsx"\)/);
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
  assert.match(readFileSync("app/clientarea/deployments/detail-summary.tsx", "utf8"), /item\.adopted \? <span/);
  assert.match(readFileSync("app/clientarea/deployments/detail-settings-tab.tsx", "utf8"), /access\.delete && !item\.adopted && \(\s*<Panel[\s\S]*?onClick=\{onDelete\}/);
  for (const lang of ["tr", "en", "de", "fr", "zh"]) assert.ok(EXISTING_RESOURCE_LABEL[lang] && EXISTING_RESOURCE_HINT[lang]);
  assert.match(readFileSync("app/api/client.ts", "utf8"), /adopted\?: boolean/);
});

test("owner picker lists active users incl. admins, sorted, admin labelled, current admin preselected", () => {
  const users = [
    { id: "u2", email: "zeynep@x.com", name: "Zeynep", surname: "Aydın", role: "user", status: "ACTIVE" },
    { id: "u1", email: "ali@x.com", name: null, surname: null, role: "admin", status: "ACTIVE" },
    { id: "u3", email: "old@x.com", name: "Old", surname: null, role: "user", status: "SUSPENDED" },
    { id: "u4", email: "bora@x.com", name: "Bora", surname: null, role: "admin", status: "ACTIVE" },
  ];
  const options = adoptUserOptions(users, ADMIN_USER_SUFFIX.tr);
  assert.deepEqual(options.map((o) => o.id), ["u1", "u4", "u2"]);
  assert.match(options[0].label, /\(yönetici\)$/);
  assert.doesNotMatch(options[2].label, /yönetici/);
  assert.equal(defaultOwnerId(options, "u4"), "u4");
  assert.equal(defaultOwnerId(options, "nope"), "");
  assert.equal(defaultOwnerId(options, undefined), "");
  for (const lang of ["tr", "en", "de", "fr", "zh"]) assert.ok(ADMIN_USER_SUFFIX[lang]);
  const page = readFileSync("app/admin/adopt.tsx", "utf8");
  assert.doesNotMatch(page, /role !== "admin"/);
});
