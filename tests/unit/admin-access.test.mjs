import assert from "node:assert/strict";
import test from "node:test";
import { resolveAdminAccess } from "../../app/admin/access.ts";

  assert.equal(resolveAdminAccess({ mfaEnabled: false, unlocked: true }, true), "granted");
});

  assert.equal(resolveAdminAccess({ mfaEnabled: false, unlocked: false }, false), "needsMfa");
  assert.equal(resolveAdminAccess({ mfaEnabled: true, unlocked: true }, false), "granted");
});
