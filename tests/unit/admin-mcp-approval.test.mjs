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
  for (const action of ["redeploy_deployment", "restart_deployment", "cancel_build", "reply_ticket", "send_upgrade_offer", "send_error_tracking_announcement", "nonsense"]) {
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

test("send_upgrade_offer: recipients and EN+TR preview are rendered from the payload; broken data cannot be approved", () => {
  const display = {
    sender: { from_name: "Yusuf Celal Çelik", from: "founder@example.com", reply_to: "founder@example.com" },
    recipients: [{ masked: "ab***@gmail.com", lang: "tr", country: "Turkey" }, { masked: "cd***@example.org", lang: "en", country: null }],
    skipped: { paid: 1, opted_out: 0 },
    preview: { en: { subject: "S", text: "Hi <b>x</b>" }, tr: { subject: "K", text: "Merhaba" } },
  };
  const a = { ...base, action: "send_upgrade_offer", payload: { user_ids: ["u1"], code: "TM40HZD7AM", display } };
  const d = m.offerDisplay(a);
  assert.deepEqual(d.sender, { fromName: "Yusuf Celal Çelik", from: "founder@example.com", replyTo: "founder@example.com" });
  assert.equal(d.recipients.length, 2);
  assert.equal(d.recipients[1].country, null);
  assert.deepEqual(d.skipped, [["paid", 1]]);
  assert.deepEqual(d.preview.map((p) => p.lang), ["en", "tr"]);
  assert.equal(d.preview[0].text, "Hi <b>x</b>", "verbatim plain text");
  assert.equal(m.canDecide(a, Date.now()), true);
  assert.equal(m.offerDisplay({ action: "reply_ticket", payload: {} }), null);
  for (const bad of [{ ...display, sender: undefined }, undefined, {}, { recipients: [], preview: display.preview }, { recipients: display.recipients, preview: { en: display.preview.en } }, "x", { recipients: "x", preview: 1 }]) {
    assert.equal(m.canDecide({ ...a, payload: { display: bad } }, Date.now()), false, JSON.stringify(bad));
  }
});
