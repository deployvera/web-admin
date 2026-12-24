import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isInternalBlockedPath, isInternalOnlyPath } from "../../app/lib/internal-access.ts";
import {
  parseAccessRange, zoneLabel, zoneRank, isAccessEmpty, formatCount, formatPct, probableUserText, barPercent, projectDisplayName, layoutFlows, countryName,
} from "../../app/shared/access-map.ts";

const pick = (value) => value.tr;

const nav = readFileSync("app/admin/admin-nav.ts", "utf8");

test("nav: access map is an Internal-only admin entry with all five locales", () => {
  const line = nav.split("\n").find((l) => l.includes('to: "/tiramisu/access"'));
  assert.ok(line, "nav entry exists");
  assert.match(line, /internalOnly: true/);
  assert.match(line, /label: ACCESS_LABEL/);
  const label = /export const ACCESS_LABEL: Localized = \{([^}]*)\}/.exec(nav)?.[1] ?? "";
  for (const lang of ["tr", "en", "de", "fr", "zh"]) assert.match(label, new RegExp(`${lang}: "`), lang);
  assert.match(label, /tr: "Erişim haritası"/);
  assert.equal(isInternalOnlyPath("/tiramisu/access"), true);
  assert.equal(isInternalOnlyPath("/tiramisu/access/x"), true);
  assert.equal(isInternalBlockedPath("/tiramisu/access"), false, "visibleAdminNav(true) keeps it");
});

test("route is declared and the page uses the three admin endpoints", () => {
  assert.match(readFileSync("app/admin/routes.ts", "utf8"), /route\("access", "admin\/access\.tsx"\)/);
  const client = readFileSync("app/api/client.ts", "utf8");
  for (const path of ["/admin/access/summary?range=", "/admin/access/project/", "/admin/access/connections?range="]) assert.ok(client.includes(path), path);
  assert.match(readFileSync("app/admin/deployment-detail.tsx", "utf8"), /internalMode && <Card[^]*\/tiramisu\/access\?project=/);
});

test("range parsing falls back to 24h", () => {
  assert.equal(parseAccessRange("7d"), "7d");
  assert.equal(parseAccessRange("30d"), "30d");
  assert.equal(parseAccessRange("1y"), "24h");
  assert.equal(parseAccessRange(null), "24h");
});

test("zone labels: known zones are translated, custom zones keep the server label, order is local first", () => {
  assert.equal(zoneLabel("lan", "x", pick), "Şirket LAN");
  assert.equal(zoneLabel("internet", "x", (v) => v.en), "Internet");
  assert.equal(zoneLabel("custom:fabrika", "Fabrika", pick), "Fabrika");
  assert.ok(zoneRank("lan") < zoneRank("vpn") && zoneRank("vpn") < zoneRank("internal") && zoneRank("internal") < zoneRank("custom:x") && zoneRank("custom:x") < zoneRank("internet"));
});

test("empty state detection and number formatting", () => {
  assert.equal(isAccessEmpty(null), true);
  assert.equal(isAccessEmpty({ empty: true, totals: { requests: 0 } }), true);
  assert.equal(isAccessEmpty({ empty: false, totals: { requests: 3 } }), false);
  assert.equal(formatCount(1234567, "en"), "1,234,567");
  assert.equal(formatCount(NaN, "tr"), "0");
  assert.equal(formatPct(90.5), "90.5%");
  assert.equal(formatPct(100), "100%");
  assert.equal(formatPct(0), "0%");
  assert.equal(countryName("TR", "en"), "Türkiye");
  assert.equal(countryName("zz9", "en"), "");
  assert.equal(barPercent(0, 0), 0);
  assert.equal(barPercent(1, 100), 2);
  assert.equal(barPercent(100, 100), 100);
  assert.equal(projectDisplayName(null, "Diğer", "Other"), "Other");
  assert.equal(projectDisplayName("p1", "ERP", "Other"), "ERP");
});

test("probable users text: names first, e-mail fallback, +N overflow, null when none", () => {
  assert.equal(probableUserText([]), null);
  assert.equal(probableUserText(null), null);
  assert.equal(probableUserText([{ name: "Ali", email: "a@x", lastSeenAt: null }]), "Ali");
  assert.equal(probableUserText([{ name: null, email: "a@x.com", lastSeenAt: null }]), "a@x.com");
  assert.equal(probableUserText([{ name: "A" }, { name: "B" }, { name: "C" }]), "A, B +1");
});

const flows = [
  { source: "lan", zone: "lan", label: "Şirket LAN", country: null, projectId: "p1", projectName: "ERP", requests: 80 },
  { source: "lan", zone: "lan", label: "Şirket LAN", country: null, projectId: "p2", projectName: "n8n", requests: 20 },
  { source: "vpn", zone: "vpn", label: "VPN", country: null, projectId: "p1", projectName: "ERP", requests: 10 },
  { source: "internet:DE", zone: "internet", label: "İnternet", country: "DE", projectId: "p1", projectName: "ERP", requests: 5 },
  { source: "internet:US", zone: "internet", label: "İnternet", country: "US", projectId: null, projectName: "Diğer", requests: 3 },
];
const opts = { sourceLabel: (flow) => flow.label, otherLabel: "Diğer" };

test("flow layout: left zones ordered local-first, right projects by volume, thickness proportional, nothing overlaps", () => {
  const layout = layoutFlows(flows, opts);
  const left = layout.nodes.filter((n) => n.side === "left");
  const right = layout.nodes.filter((n) => n.side === "right");
  assert.deepEqual(left.map((n) => n.id), ["lan", "vpn", "internet:DE", "internet:US"]);
  assert.deepEqual(right.map((n) => n.id), ["p:p1", "p:p2", "p:other"]);
  assert.equal(left[0].value, 100); assert.equal(right[0].value, 95);
  for (const side of [left, right]) for (let i = 1; i < side.length; i += 1) assert.ok(side[i].y >= side[i - 1].y + side[i - 1].h, "no overlap");
  assert.equal(layout.links.length, 5);
  const big = layout.links.find((l) => l.id === "lan→p:p1");
  const small = layout.links.find((l) => l.id === "vpn→p:p1");
  assert.ok(big.width > small.width * 7 && big.width < small.width * 9, "80 vs 10 requests");
  assert.match(big.d, /^M[\d.]+,[\d.]+ C/);
  assert.ok(layout.height > 0);
  assert.equal(right.find((n) => n.id === "p:other").label, "Diğer");
});

test("flow layout: empty input yields no nodes; many countries fold into one 'other' source", () => {
  assert.deepEqual(layoutFlows([], opts).nodes, []);
  assert.deepEqual(layoutFlows([{ ...flows[0], requests: 0 }], opts).links, []);
  const many = Array.from({ length: 20 }, (_, i) => ({ source: `internet:C${i}`, zone: "internet", label: "İnternet", country: `C${i}`, projectId: "p1", projectName: "ERP", requests: 20 - i }));
  const layout = layoutFlows(many, { ...opts, maxSources: 5, otherLabel: "Diğer ülkeler" });
  const left = layout.nodes.filter((n) => n.side === "left");
  assert.equal(left.length, 5);
  assert.ok(left.some((n) => n.label === "Diğer ülkeler"));
  assert.equal(left.reduce((sum, n) => sum + n.value, 0), many.reduce((sum, f) => sum + f.requests, 0));
});
