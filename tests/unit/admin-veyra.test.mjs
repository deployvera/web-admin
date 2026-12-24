import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { veyraCopy, VEYRA_NAV_LABEL } from "../../app/admin/veyra.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("every Veyra admin string exists in all five locales", () => {
  for (const [key, value] of Object.entries({ ...veyraCopy, nav: VEYRA_NAV_LABEL })) {
    for (const lang of ["tr", "en", "de", "fr", "zh"]) {
      assert.ok(typeof value[lang] === "string" && value[lang].length >= 2, `${key}.${lang}`);
    }
  }
});

test("route, nav entry and gated API calls exist", () => {
  assert.match(read("../../app/admin/routes.ts"), /route\("veyra", "admin\/veyra\.tsx"\)/);
  assert.match(read("../../app/admin/admin-nav.ts"), /to: "\/tiramisu\/veyra"/);
  const client = read("../../app/api/client.ts");
  assert.match(client, /adminVeyraStatus:[^\n]*"\/admin\/veyra", \{ auth: true, unlock: true \}/);
  assert.match(client, /adminVeyraOpen:[^\n]*method: "POST"[^\n]*unlock: true/);
});

test("the page asks for re-auth before minting the link and never renders the URL", () => {
  const page = read("../../app/admin/veyra.tsx");
  assert.ok(page.indexOf("ensureReauth()") < page.indexOf("api.adminVeyraOpen()"));
  assert.doesNotMatch(page, /\{url\}/);
});
