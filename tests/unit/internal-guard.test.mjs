import test from "node:test";
import assert from "node:assert/strict";
import { internalGuard } from "../../app/lib/internal-guard.ts";
import { sanitizeBrandText } from "../../app/lib/brand-text.ts";
import { isInternalBlockedPath, isInternalOnlyPath } from "../../app/lib/internal-access.ts";

import { readFileSync } from "node:fs";

test("public pages redirect to /login in Internal mode", () => {
  for (const path of ["/", "/tr", "/en", "/de", "/docs", "/docs/tr/static-html", "/pricing", "/about", "/blog/x", "/legal", "/legal/privacy-policy", "/status", "/vercel-alternative", "/n8n-hosting", "/welcome", "/client-panel", "/unsubscribe", "/tools/compose-check", "/anything-else"]) {
    assert.deepEqual(internalGuard(path), { action: "redirect", to: "/login" }, path);
  }
});

test("machine files return 404", () => {
  for (const path of ["/sitemap.xml", "/llms.txt", "/llms-full.txt", "/docs/llms.txt", "/docs/platform.json", "/docs/tr/x.md"]) {
    assert.deepEqual(internalGuard(path), { action: "notfound" }, path);
  }
});

test("panel, admin and auth routes stay reachable", () => {
  for (const path of ["/login", "/login/", "/forgot-password", "/reset-password", "/clientarea", "/clientarea/services/1", "/tiramisu", "/tiramisu/pm2", "/api/health", "/robots.txt", "/__manifest", "/approve/abc", "/oauth/authorize", "/login.data", "/clientarea.data"]) {
    assert.deepEqual(internalGuard(path), { action: "allow" }, path);
  }
});

test("signup routes always redirect to /login (no escape flag)", () => {
  for (const path of ["/register", "/register/", "/signup", "/sign-up", "/verify-otp", "/register.data", "/signup.data", "/create-account"]) {
    assert.deepEqual(internalGuard(path), { action: "redirect", to: "/login" }, path);
  }
  const guard = readFileSync("app/lib/internal-guard.ts", "utf8");
  const mode = readFileSync("app/lib/internal-mode.ts", "utf8");
  const root = readFileSync("app/root.tsx", "utf8");
  assert.ok(!/selfSignup|SELF_SIGNUP/i.test(guard + mode + root + readFileSync("app/auth/login.tsx", "utf8")), "kayıt bayrağı kodda yok");
  assert.ok(!/SELF_SIGNUP/.test(readFileSync(".env.example", "utf8")));
});

test("login page: no sign-up link in Internal mode, shows the admin line in all 5 locales", () => {
  const login = readFileSync("app/auth/login.tsx", "utf8");
  const footer = login.slice(login.indexOf("footer={"), login.indexOf("{suspendedSupport ? ("));
  assert.match(footer, /internalMode \? \(/, "Internal dalı var");
  const internalBranch = footer.slice(footer.indexOf("internalMode ? ("), footer.indexOf(") : <>"));
  assert.ok(!/register|createAccount|noAccount|<Link/.test(internalBranch), "Internal dalında kayıt bağlantısı yok");
  assert.match(internalBranch, /tr: "Hesabı yöneticiniz açar\."/);
  for (const lang of ["tr", "en", "de", "fr", "zh"]) assert.match(internalBranch, new RegExp(`${lang}: "`), lang);
  const otp = readFileSync("app/auth/verify-otp.tsx", "utf8");
  assert.ok(!otp.includes('to={withNext("/register", next)}'), "OTP ekranında koşulsuz kayıt bağlantısı yok");
});

test("accounts page: Hesaplar nav entry, 5 locales, role + optional expiry + temporary password", () => {
  const nav = readFileSync("app/admin/admin-nav.ts", "utf8");
  const label = nav.match(/export const ACCOUNTS_LABEL: Localized = \{([\s\S]*?)\};/)[1];
  assert.match(label, /tr: "Hesaplar"/);
  for (const lang of ["tr", "en", "de", "fr", "zh"]) assert.match(label, new RegExp(`${lang}: "`), lang);
  assert.match(nav, /to: "\/tiramisu\/temporary-accounts"[^\n]*label: ACCOUNTS_LABEL[^\n]*internalOnly: true/);
  const page = readFileSync("app/admin/temporary-accounts.tsx", "utf8");
  for (const key of ["role", "noExpiry", "makePermanent", "reset", "passwordNote", "pending", "selfChange", "makeAdmin", "makeUser"]) {
    const entry = page.match(new RegExp(`  ${key}: \\{([^\\n]*)\\},\\n`))?.[1] ?? "";
    for (const lang of ["tr", "en", "de", "fr", "zh"]) assert.match(entry, new RegExp(`${lang}: "`), `${key}.${lang}`);
  }
  assert.match(page, /tr: "Geçici şifre oluştur"/);
  assert.match(page, /role,\n/);
  assert.match(page, /expiresAt: null/, "süresiz yapma");
});

test("look-alike prefixes are not treated as panel routes", () => {
  assert.deepEqual(internalGuard("/clientarea-info"), { action: "redirect", to: "/login" });
  assert.deepEqual(internalGuard("/tiramisu-x"), { action: "redirect", to: "/login" });
});

test("brand text removes product names only when active", () => {
  const text = "DeployVera hesabı, Veyra ile; docs.deployvera.com ve Vera.";
  const cleaned = sanitizeBrandText(text, "Internal Workspace", true);
  assert.equal(/deployvera|veyra|\bvera\b/i.test(cleaned), false, cleaned);
  assert.ok(cleaned.includes("Internal Workspace"));
  assert.equal(sanitizeBrandText(text, "Internal Workspace", false), text);
  assert.equal(sanitizeBrandText("Everaldo ve Severa", "X", true), "Everaldo ve Severa");
});

test("Internal-only admin pages are separate from blocked billing pages", () => {
  assert.equal(isInternalOnlyPath("/tiramisu/temporary-accounts"), true);
  assert.equal(isInternalOnlyPath("/tiramisu/pm2"), true);
  assert.equal(isInternalOnlyPath("/tiramisu/users"), false);
  assert.equal(isInternalBlockedPath("/tiramisu/pm2"), false);
  assert.equal(isInternalBlockedPath("/tiramisu/veyra"), true);
});
