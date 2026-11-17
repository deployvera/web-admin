import assert from "node:assert/strict";
import test from "node:test";
import * as m from "../../app/admin/mcp-approval.ts";
import { readFileSync } from "node:fs";

const ID = "apr_admin_AbCdEfGhIjKlMnOpQrStUv";
const future = new Date(Date.now() + 5 * 60_000).toISOString();
const past = new Date(Date.now() - 1000).toISOString();
const base = { id: ID, targetId: "3f2b8c1e-9d4a-4b7e-8c2d-1a2b3c4d5e6f", summary: "Redeploy deployment demo", status: "pending", expiresAt: future, payload: {} };

test("approval ids: only apr_admin_* (customer apr_* ids are not accepted here)", () => {
  assert.equal(m.isMcpApprovalId(ID), true);
  for (const bad of ["apr_AbCdEfGhIjKlMnOpQrStUv123", "apr_admin_short", "apr_admin_../../x", "", null, undefined, `${ID}/approve`, `${ID}\n`]) {
    assert.equal(m.isMcpApprovalId(bad), false, String(bad));
  }
});

test("every known action has a label and description in all five languages", () => {
    const info = m.mcpActionInfo(action);
    for (const field of [info.label, info.description]) {
      for (const lang of ["tr", "en", "de", "fr", "zh"]) assert.ok(field[lang]?.length > 1, `${action}.${lang}`);
    }
  }
  assert.equal(m.isKnownMcpAction("reply_ticket"), true);
  assert.equal(m.isKnownMcpAction("toString"), false, "prototype keys must not count as actions");
  assert.equal(m.isKnownMcpAction("delete_everything"), false);
  for (const [key, value] of Object.entries(m.mcpApprovalCopy)) {
    for (const lang of ["tr", "en", "de", "fr", "zh"]) assert.ok(value[lang]?.length > 0, `${key}.${lang}`);
  }
});

test("reply text is shown in full and verbatim; other actions have none", () => {
  const long = `${"a".repeat(3990)}\n<b>x</b>`;
  assert.equal(m.replyMessage({ action: "reply_ticket", payload: { message: long } }), long);
  assert.equal(m.replyMessage({ action: "reply_ticket", payload: {} }), "");
  assert.equal(m.replyMessage({ action: "redeploy_deployment", payload: { message: "x" } }), null);
});

test("canDecide: only pending, unexpired, known actions (reply needs a message)", () => {
  const now = Date.now();
  assert.equal(m.canDecide({ ...base, action: "redeploy_deployment" }, now), true);
  assert.equal(m.canDecide({ ...base, action: "redeploy_deployment", expiresAt: past }, now), false);
  for (const status of ["approved", "denied", "used", "expired", "weird"]) {
    assert.equal(m.canDecide({ ...base, action: "redeploy_deployment", status }, now), false, status);
  }
  assert.equal(m.canDecide({ ...base, action: "drop_database" }, now), false);
  assert.equal(m.canDecide({ ...base, action: "reply_ticket", payload: { message: "  " } }, now), false);
  assert.equal(m.canDecide({ ...base, action: "reply_ticket", payload: { message: "Merhaba" } }, now), true);
});

test("display state: override wins, expiry is derived from the clock", () => {
  const a = { ...base, action: "restart_deployment" };
  assert.equal(m.mcpApprovalState(a, null, Date.now()), "pending");
  assert.equal(m.mcpApprovalState(a, null, Date.now() + 10 * 60_000), "expired");
  assert.equal(m.mcpApprovalState(a, "approved", Date.now()), "approved");
  assert.equal(m.formatCountdown(61_000), "01:01");
});

test("reauth intents and requests target exactly the admin approval routes the API serves", () => {
  const source = readFileSync(new URL("../../app/api/client.ts", import.meta.url), "utf8");
  assert.match(source, /mcpApprovalApprove: \(id: string\) => intent\("POST", `\/admin\/mcp-approvals\/\$\{encodeURIComponent\(id\)\}\/approve`\)/);
  assert.match(source, /mcpApprovalDeny: \(id: string\) => intent\("POST", `\/admin\/mcp-approvals\/\$\{encodeURIComponent\(id\)\}\/deny`\)/);
  assert.match(source, /adminMcpApprovalDecide:[\s\S]*?reauth: true/);
});
