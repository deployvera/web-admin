import assert from "node:assert/strict";
import test from "node:test";
import { resolveAdminAccess } from "../../app/admin/access.ts";

test("Internal admin uses the password lock without requiring MFA setup", () => {
  assert.equal(resolveAdminAccess({ mfaEnabled: false, unlocked: false }, true), "locked");
  assert.equal(resolveAdminAccess({ mfaEnabled: false, unlocked: true }, true), "granted");
});

test("normal mode still requires MFA and its separate admin lock", () => {
  assert.equal(resolveAdminAccess({ mfaEnabled: false, unlocked: false }, false), "needsMfa");
  assert.equal(resolveAdminAccess({ mfaEnabled: true, unlocked: false }, false), "locked");
  assert.equal(resolveAdminAccess({ mfaEnabled: true, unlocked: true }, false), "granted");
});
