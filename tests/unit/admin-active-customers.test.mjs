import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { activeCopy, buildEmailDraft, draftLang, filterCustomers, countryOptions, ACTIVE_NAV_LABEL } from "../../app/admin/active-customers.ts";

const row = (o = {}) => ({ userId: "u1", name: "Ayşe Yılmaz", email: "ayse@acme.io", countryCode: "TR", projectNames: ["shop-api"], ...o });

test("draft language follows country: TR Turkish, everything else English", () => {
  assert.equal(draftLang("tr"), "tr");
  assert.equal(draftLang("DE"), "en");
  assert.equal(draftLang(null), "en");
});

test("draft fills first name and project; discount sentence only with a code", () => {
  const withCode = buildEmailDraft(row(), "LAUNCH50");
  assert.match(withCode.text, /Merhaba Ayşe,/);
  assert.match(withCode.text, /shop-api/);
  assert.match(withCode.text, /%50 indirim var, kod: LAUNCH50/);
  assert.match(withCode.text, /ilk kurulumu birlikte yapalım/);
  const noCode = buildEmailDraft(row(), null);
  assert.ok(!/%50|kod:/i.test(noCode.text), "kod yoksa indirim cümlesi yok");
  assert.ok(!/\{ad\}|\{proje\}|undefined|null/.test(noCode.text));
  const en = buildEmailDraft(row({ countryCode: "DE", name: null, projectNames: [] }), "X1");
  assert.equal(en.lang, "en");
  assert.match(en.text, /^Hi,/);
  assert.match(en.text, /50% launch discount[^\n]*X1/);
  assert.ok(!buildEmailDraft(row({ countryCode: "DE" }), "  ").text.includes("50%"));
});

test("search and country filter", () => {
  const rows = [row(), row({ userId: "u2", email: "bob@foo.dev", name: "Bob", countryCode: "DE", projectNames: ["blog"] })];
  assert.equal(filterCustomers(rows, "BLOG", "").length, 1);
  assert.equal(filterCustomers(rows, "", "tr")[0].userId, "u1");
  assert.deepEqual(countryOptions(rows), ["DE", "TR"]);
});

test("all five locales have identical copy keys and the page is wired (route, nav, api, no export)", () => {
  const keys = Object.keys(activeCopy("en")).sort();
  for (const lang of ["tr", "en", "de", "fr", "zh"]) {
    assert.deepEqual(Object.keys(activeCopy(lang)).sort(), keys, lang);
    assert.ok(ACTIVE_NAV_LABEL[lang] && activeCopy(lang).window(7) && activeCopy(lang).live(2));
  }
  assert.match(readFileSync(new URL("../../app/admin/routes.ts", import.meta.url), "utf8"), /active-customers\.tsx/);
  assert.match(readFileSync(new URL("../../app/admin/admin-nav.ts", import.meta.url), "utf8"), /\/tiramisu\/active-customers/);
  const page = readFileSync(new URL("../../app/admin/active-customers.tsx", import.meta.url), "utf8");
  assert.ok(!/csv|download|mailto:/i.test(page), "CSV dışa aktarım ve toplu gönderim yok");
});
