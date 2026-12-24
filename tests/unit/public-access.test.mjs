import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PUBLIC_LABEL_PATTERN, RESERVED_PUBLIC_LABELS, checkPublicLabel, defaultPublicLabel, publicHostFor, publicUrlFor, publicUrlFromHost,
  fill, publicAccessCopy, publicAccessErrorText, pageCopy,
} from "../../app/shared/public-access.ts";
import { isInternalBlockedPath, isInternalOnlyPath } from "../../app/lib/internal-access.ts";

const LANGS = ["tr", "en", "de", "fr", "zh"];
const walkCopy = (value, path, out) => {
  if (value && typeof value === "object" && "tr" in value) out.push([path, value]);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walkCopy(v, `${path}.${k}`, out);
  return out;
};

test("label check mirrors the API rule (pattern, reserved, empty = default)", () => {
  for (const ok of ["a", "erp", "erp-api", "a1", `a${"b".repeat(38)}c`]) assert.equal(checkPublicLabel(ok), "ok", ok);
  assert.equal(checkPublicLabel(" ERP "), "ok");
  assert.equal(checkPublicLabel(""), "empty");
  assert.equal(checkPublicLabel("   "), "empty");
  for (const bad of ["-a", "a-", "a_b", "a.b", "ğ", "x".repeat(41)]) assert.equal(checkPublicLabel(bad), "invalid", bad);
  for (const word of RESERVED_PUBLIC_LABELS) assert.equal(checkPublicLabel(word), "reserved", word);
  assert.ok(PUBLIC_LABEL_PATTERN.test("abc"));
});

test("reserved labels stay in sync with the API list", () => {
  assert.deepEqual([...RESERVED_PUBLIC_LABELS], ["workspace", "api", "panel", "www", "admin", "mail", "coolify", "traefik"]);
});

test("default label comes from the internal address, falls back to the name", () => {
  assert.equal(defaultPublicLabel("http://erp-api.workspace.example.com", "x"), "erp-api");
  assert.equal(defaultPublicLabel("http://erp-api.workspace.example.com/", "x"), "erp-api");
  assert.equal(defaultPublicLabel(null, "Stok Takip"), "stok-takip");
  assert.equal(defaultPublicLabel("not a url", "Çağrı Ğüneş"), "cagri-gunes");
  assert.equal(defaultPublicLabel(null, "!!!"), "app");
});

test("public URL uses app.example.com over https by default", () => {
  assert.equal(publicHostFor("Erp"), "erp.app.example.com");
  assert.equal(publicUrlFor("erp"), "https://erp.app.example.com");
  assert.equal(publicUrlFromHost("erp.app.example.com"), "https://erp.app.example.com");
  assert.equal(publicUrlFromHost(null), null);
  assert.equal(publicUrlFromHost("evil.com/x"), null);
  assert.equal(publicUrlFromHost("javascript:alert(1)"), null);
});

test("copy exists in all 5 locales and never names the public product", () => {
  const entries = [...walkCopy(publicAccessCopy, "copy", []), ...walkCopy(pageCopy, "page", [])];
  assert.ok(entries.length > 20);
  for (const [path, value] of entries) {
    for (const lang of LANGS) {
      assert.ok(typeof value[lang] === "string" && value[lang].trim(), `${path}.${lang}`);
      assert.doesNotMatch(value[lang], /deployvera|veyra|\bvera\b/i, `${path}.${lang}`);
      assert.doesNotMatch(value[lang], /₺|\$|€|trial|deneme|price|fiyat/i, `${path}.${lang}`);
    }
  }
  assert.equal(publicAccessCopy.closed.tr, "Dış ağa kapalı. Yalnızca yöneticiler açabilir.");
  assert.equal(pageCopy.title.tr, "Dış ağa açık uygulamalar");
  assert.equal(publicAccessCopy.title.tr, "Dış ağ erişimi");
  assert.equal(publicAccessCopy.openButton.tr, "Dış ağa aç");
  assert.equal(publicAccessCopy.closeButton.tr, "Dış ağa kapat");
});

test("fill substitutes placeholders and error codes map to copy", () => {
  assert.equal(fill(publicAccessCopy.confirmOpen.en, { url: "https://x.app.example.com" }).includes("https://x.app.example.com"), true);
  for (const lang of LANGS) assert.ok(publicAccessCopy.confirmOpen[lang].includes("{url}"), lang);
  for (const code of ["PUBLIC_SUBDOMAIN_INVALID", "PUBLIC_SUBDOMAIN_RESERVED", "PUBLIC_SUBDOMAIN_TAKEN", "PUBLIC_EXPOSURE_UNSUPPORTED", "PUBLIC_EXPOSURE_ADMIN_ONLY"]) {
    assert.ok(publicAccessErrorText(code), code);
  }
  assert.equal(publicAccessErrorText("OTHER"), null);
  assert.equal(publicAccessErrorText(undefined), null);
});

test("nav entry, route and path rules", () => {
  const nav = readFileSync("app/admin/admin-nav.ts", "utf8");
  const line = nav.split("\n").find((l) => l.includes('to: "/tiramisu/public-apps"'));
  assert.ok(line);
  assert.match(line, /internalOnly: true/);
  assert.match(line, /label: PUBLIC_APPS_LABEL/);
  const label = nav.match(/export const PUBLIC_APPS_LABEL: Localized = \{([\s\S]*?)\};/)[1];
  assert.match(label, /tr: "Dış ağa açık uygulamalar"/);
  for (const lang of LANGS) assert.match(label, new RegExp(`${lang}: "`));
  assert.match(readFileSync("app/admin/routes.ts", "utf8"), /route\("public-apps", "admin\/public-apps\.tsx"\)/);
  assert.equal(isInternalOnlyPath("/tiramisu/public-apps"), true);
  assert.equal(isInternalBlockedPath("/tiramisu/public-apps"), false);
  // Özel alan adı sayfaları Dahili kurulumda kapalı
  assert.equal(isInternalBlockedPath("/clientarea/domains"), true);
  assert.equal(isInternalBlockedPath("/clientarea/domains/connect"), true);
});

test("deployment detail: admin card is Internal-gated, user sees the read-only line, custom-domain card is hidden in Internal", () => {
  const admin = readFileSync("app/admin/deployment-detail.tsx", "utf8");
  assert.match(admin, /\{internalMode && <PublicAccessCard /);
  const user = readFileSync("app/clientarea/deployments/detail-access-tab.tsx", "utf8");
  assert.match(user, /internalMode \? \(\s*<PublicAccessLine/);
  assert.match(user, /!internalMode && item\.coolify_resource_kind !== "SERVICE" && item\.build_pack !== "dockercompose"/); // doğrudan port
  assert.match(user, /\{!internalMode && item\.coolify_resource_kind !== "SERVICE" && \(/); // erişim modu düğmesi
  const api = readFileSync("app/api/client.ts", "utf8");
  assert.match(api, /adminSetPublicAccess[\s\S]*?reauth: true/);
  assert.match(api, /deploymentPublicAccess: \(id: string\) => intent\("POST", `\/admin\/deployments\/\$\{encodeURIComponent\(id\)\}\/public`\)/);
});
