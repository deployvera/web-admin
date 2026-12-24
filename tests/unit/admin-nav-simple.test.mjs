import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const nav = readFileSync("app/admin/admin-nav.ts", "utf8");
const group = (id) => {
  const start = nav.indexOf(`id: "${id}"`);
  const next = nav.indexOf("\n  {\n    id:", start + 1);
  return nav.slice(start, next === -1 ? undefined : next);
};

test("analiz ve güvenlik ayrıntısı sayfaları yalnız kapalı Gelişmiş grubunda", () => {
  const advanced = group("advanced");
  assert.match(advanced, /collapsible: true/);
  for (const path of ["stats", "audience", "visitors", "product-journey", "logins", "active-customers"]) {
    assert.match(advanced, new RegExp(`to: "/tiramisu/${path}"`), path);
    for (const other of ["today", "customers", "system"]) assert.doesNotMatch(group(other), new RegExp(`to: "/tiramisu/${path}"`), `${path} in ${other}`);
  }
});

test("Bugün grubu günlük işleri tutar; ana sayfa analiz çekmez", () => {
  const today = group("today");
  for (const path of ["tickets", "abuse-signals", "invoices"]) assert.match(today, new RegExp(`to: "/tiramisu/${path}"`), path);
  const home = readFileSync("app/admin/overview.tsx", "utf8");
  for (const call of ["adminRevenue", "adminAudit", "adminFeedback", "adminAudience", "adminVisitorBehavior"]) assert.ok(!home.includes(call), call);
  assert.match(readFileSync("app/admin/routes.ts", "utf8"), /route\("stats", "admin\/stats\.tsx"\)/);
});

test("proje trafiği ve ziyaretçi IP'leri yalnız açılınca çekilir", () => {
  const page = readFileSync("app/admin/deployment-detail.tsx", "utf8");
  assert.match(page, /\{open && <TrafficReport/);
  assert.equal(page.match(/adminDeploymentTraffic/g)?.length, 1);
});
