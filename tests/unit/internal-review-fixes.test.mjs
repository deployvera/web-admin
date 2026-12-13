import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");
const { internalManifest } = await import("../../app/lib/internal-manifest.ts");

test("manifest adı yapılandırılan markadan gelir", () => {
  assert.deepEqual([internalManifest("Internal Workspace").name, internalManifest("Internal Workspace").short_name], ["Internal Workspace", "Workspace"]);
  assert.deepEqual([internalManifest("Kurum Lab").name, internalManifest("Kurum Lab").short_name], ["Kurum Lab", "Kurum Lab"]);
  assert.equal(internalManifest("Çok Uzun Kurum Çalıştayı").short_name, "Çok");
  assert.equal(internalManifest("  ").name, "Internal Workspace");
});

test("manifest rotası bağlı ve Workspace korumasından geçer", async () => {
  assert.match(await read("app/routes.ts"), /route\("internal\.webmanifest", "publication\/internal-manifest\.ts"\)/);
  assert.match(await read("app/root.tsx"), /href: "\/internal\.webmanifest"/);
  assert.match(await read("app/lib/internal-guard.ts"), /"\/internal\.webmanifest"/);
});

test("Workspace CSP, VITE_API_URL yokken varsayılan API portunu üretimde de açar", async () => {
  const root = await read("app/root.tsx");
  assert.match(root, /else if \(internalMode && !configuredApi\) \{\n\s*connectSources\.push\(internalDefaultApiSource\(\)\);/);
});

test("marka değişimi şablona uygulanır, {değişken} kullanıcı verisine uygulanmaz", async () => {
  const context = await read("app/i18n/context.tsx");
  assert.match(context, /let text = brandText\(texts\[key\]/);
  assert.doesNotMatch(context, /return brandText\(text\);/);
});

test("Workspace hesap ve PM2 işlemleri işleme bağlı doğrulama ister, loglar şifre sormaz", async () => {
  const client = await read("app/api/client.ts");
  for (const fn of ["adminCreateInternalAccount", "adminUpdateInternalAccount", "adminResetInternalAccountPassword", "adminPm2Action"]) {
    const line = client.split("\n").findIndex((l) => l.includes(`${fn}:`));
    assert.match(client.split("\n")[line + 1], /reauth: true/, fn);
  }
  const accounts = await read("app/admin/temporary-accounts.tsx");
  assert.equal((accounts.match(/ensureReauth\(adminActionIntent\.internalAccount(Update|Reset|Create)\(/g) ?? []).length, 6);
  const pm2 = await read("app/admin/pm2.tsx");
  assert.match(pm2, /ensureReauth\(adminActionIntent\.pm2Action\(item\.name, action\)\)/);
  assert.match(pm2, /useApi\(\(\) => api\.adminPm2Logs\(/);
  assert.doesNotMatch(pm2, /ensureReauth\(\)/, "görüntüleme şifre sormamalı");
});
