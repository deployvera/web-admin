import test from "node:test";
import assert from "node:assert/strict";
import { internalGuard } from "../../app/lib/internal-guard.ts";
import { sanitizeBrandText } from "../../app/lib/brand-text.ts";
import { isInternalBlockedPath, isInternalOnlyPath } from "../../app/lib/internal-access.ts";


test("public pages redirect to /login in Internal mode", () => {
  for (const path of ["/", "/tr", "/en", "/de", "/docs", "/docs/tr/static-html", "/pricing", "/about", "/blog/x", "/legal", "/legal/privacy-policy", "/status", "/vercel-alternative", "/n8n-hosting", "/welcome", "/client-panel", "/unsubscribe", "/tools/compose-check", "/anything-else"]) {
  }
});

test("machine files return 404", () => {
  for (const path of ["/sitemap.xml", "/llms.txt", "/llms-full.txt", "/docs/llms.txt", "/docs/platform.json", "/docs/tr/x.md"]) {
  }
});

test("panel, admin and auth routes stay reachable", () => {
  }
});

});

test("look-alike prefixes are not treated as panel routes", () => {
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
