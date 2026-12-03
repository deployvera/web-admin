import assert from "node:assert/strict";
import test from "node:test";

const { countryTotals, matchesProject, projectAddresses, projectsInCountry, shadeLevel } = await import("../../app/admin/project-geo.ts");

const project = (id, countries, extra = {}) => ({ deployment_id: id, project_name: id, domain: null, custom_domain: null, user_email: `${id}@ornek.test`, top_countries: countries, ...extra });
const c = (country_code, requests, unique_ips = 1) => ({ country_code, country_name: country_code, requests, unique_ips });
const projects = [project("a", [c("TR", 100, 5), c("DE", 10)]), project("b", [c("TR", 20, 2), c("??", 3)])];

test("countryTotals tüm projeleri toplar, seçili projeye süzer", () => {
  const all = countryTotals(projects, null);
  assert.deepEqual(all.map((r) => [r.code, r.requests, r.projects]), [["TR", 120, 2], ["DE", 10, 1], ["??", 3, 1]]);
  assert.deepEqual(countryTotals(projects, "b").map((r) => r.code), ["TR", "??"]);
});

test("projectAddresses özel alan adını önce verir, tekrarı ve şemayı ayıklar", () => {
  assert.deepEqual(projectAddresses({ custom_domain: "https://shop.ornek.test/", domain: "a.deployvera.app, shop.ornek.test" }), ["https://shop.ornek.test", "https://a.deployvera.app"]);
  assert.deepEqual(projectAddresses({ custom_domain: null, domain: "" }), []);
});

test("projectsInCountry ve matchesProject süzer", () => {
  assert.deepEqual(projectsInCountry(projects, "DE").map((p) => p.deployment_id), ["a"]);
  assert.equal(projectsInCountry(projects, null).length, 2);
  assert.ok(matchesProject(projects[1], "B@ORNEK"));
  assert.ok(!matchesProject(projects[1], "yok"));
});

test("shadeLevel 0–5 arasında, sıfır trafik boyanmaz", () => {
  assert.equal(shadeLevel(0, 100), 0);
  assert.equal(shadeLevel(100, 100), 5);
  assert.ok(shadeLevel(1, 100000) >= 1);
});
