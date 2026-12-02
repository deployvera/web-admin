import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(tsx?|mjs)$/.test(name) ? [path] : [];
  });
}

test("admin pages never use the throwing useAuth (admin is not wrapped in RequireSession)", () => {
  for (const file of files("app/admin")) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /import\s*\{[^}]*\buseAuth\b[^}]*\}\s*from\s*["'][^"']*api\/auth["']/, `${file} imports useAuth`);
    assert.doesNotMatch(source, /\buseAuth\s*\(/, `${file} calls useAuth()`);
  }
});
