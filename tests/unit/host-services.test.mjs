import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  HOST_SERVICES_NAV_ITEM, HOST_SERVICES_PATH, HOST_SERVICES_TITLE, availableActions, hasNoItems, hostServiceKey, needsConfirm, statusTone,
} from "../../app/clientarea/host-services/host-services.ts";
import { register } from "node:module";

// pm2-owners.ts uzantısız içe aktarım kullanır; Node'un çözümleyicisine ".ts" tamamlayan bir kanca eklenir.
register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    try { return await next(specifier, context); }
    catch (error) { if (specifier.startsWith(".")) return next(specifier + ".ts", context); throw error; }
  }
`));
const {
  BULK_LABEL, NO_OWNER_LABEL, bulkConfirmMessage, bulkItemCount, canBulkAssign, hostOffersKind, ownerSelectOptions, ownerValue,
} = await import("../../app/admin/pm2-owners.ts");

const LANGS = ["tr", "en", "de", "fr", "zh"];
const complete = (label) => LANGS.every((lang) => typeof label[lang] === "string" && label[lang].length > 0);

test("Sunucu servislerim: yol, başlık ve nav girdisi tutarlı, 5 dilde", () => {
  assert.equal(HOST_SERVICES_PATH, "/clientarea/host-services");
  assert.equal(HOST_SERVICES_TITLE.tr, "Sunucu servislerim");
  assert.equal(HOST_SERVICES_NAV_ITEM.to, HOST_SERVICES_PATH);
  assert.ok(complete(HOST_SERVICES_NAV_ITEM.copy));
});

test("rota kayıtlı; nav girdisi yalnız Internal kenar çubuğuna eklenir", () => {
  const routes = readFileSync("app/routes.ts", "utf8");
  assert.match(routes, /route\("host-services", "clientarea\/host-services\/host-services\.tsx"\)/);
  const layout = readFileSync("app/clientarea/clientarea-layout.tsx", "utf8");
  const nav = layout.slice(layout.indexOf("const NAV_SECTIONS"), layout.indexOf("const INTERNAL_NAV_SECTIONS"));
  assert.ok(!nav.includes("host-services") && !nav.includes("HOST_SERVICES"), "herkese açık navigasyonda görünmez");
  const internal = layout.slice(layout.indexOf("const INTERNAL_NAV_SECTIONS"), layout.indexOf("const INTERNAL_BLOCKED_PATHS"));
  assert.match(internal, /HOST_SERVICES_NAV_ITEM/);
  assert.match(layout, /\(internalMode \? INTERNAL_NAV_SECTIONS : NAV_SECTIONS\)/);
});

test("eylemler: pm2 → restart/reload/toggle, winsvc → reload yok, bilinmeyen durum → eylem yok", () => {
  assert.deepEqual(availableActions({ kind: "pm2", status: "online" }), ["restart", "reload", "stop"]);
  assert.deepEqual(availableActions({ kind: "pm2", status: "stopped" }), ["restart", "reload", "start"]);
  assert.deepEqual(availableActions({ kind: "winsvc", status: "Running" }), ["restart", "stop"]);
  assert.deepEqual(availableActions({ kind: "winsvc", status: "Stopped" }), ["restart", "start"]);
  assert.deepEqual(availableActions({ kind: "pm2", status: "unknown" }), []);
  assert.equal(needsConfirm("restart"), true);
  assert.equal(needsConfirm("stop"), true);
  assert.equal(needsConfirm("start"), false);
  assert.equal(needsConfirm("reload"), false);
});

test("durum tonu ve boş durum", () => {
  assert.equal(statusTone("online"), "ok");
  assert.equal(statusTone("Running"), "ok");
  assert.equal(statusTone("errored"), "bad");
  assert.equal(statusTone("unknown"), "unknown");
  assert.equal(statusTone("stopped"), "neutral");
  assert.equal(hostServiceKey("workspace", { kind: "winsvc", name: "X" }), "workspace:winsvc:X");
  assert.equal(hasNoItems([]), true);
  assert.equal(hasNoItems([{ items: [] }]), true);
  assert.equal(hasNoItems([{ items: [{}] }]), false);
  const page = readFileSync("app/clientarea/host-services/host-services.tsx", "utf8");
  assert.match(page, /Size atanmış sunucu servisi yok\./);
});

test("yönetici sahip seçici: sahibi yok etiketi, ACTIVE kullanıcılar, (yönetici) eki, bilinmeyen mevcut sahip eklenir", () => {
  assert.equal(NO_OWNER_LABEL.tr, "Sahibi yok");
  assert.ok(complete(NO_OWNER_LABEL));
  assert.equal(BULK_LABEL.pm2.tr, "Tüm PM2 süreçlerini ata…");
  assert.equal(BULK_LABEL.winsvc.tr, "Tüm Windows servislerini ata…");
  assert.ok(complete(BULK_LABEL.pm2) && complete(BULK_LABEL.winsvc));
  const users = [
    { id: "u2", email: "b@example.com", name: "Bora", role: "user", status: "ACTIVE" },
    { id: "u1", email: "a@example.com", name: "Ada", role: "admin", status: "ACTIVE" },
    { id: "u3", email: "c@example.com", name: "Can", role: "user", status: "SUSPENDED" },
  ];
  const options = ownerSelectOptions(users, "yönetici", null);
  assert.deepEqual(options.map((o) => o.id), ["u1", "u2"]);
  assert.match(options[0].label, /\(yönetici\)$/);
  const withGone = ownerSelectOptions(users, "yönetici", { id: "u3", name: "Can", email: "c@example.com" });
  assert.equal(withGone.at(-1).id, "u3");
  assert.equal(ownerValue({ owner: { id: "u1", name: null, email: null } }), "u1");
  assert.equal(ownerValue({ owner: null }), "");
  assert.equal(ownerValue({}), "");
});

test("toplu atama: sayım, etkinlik koşulu, makinenin sunduğu türler, onay metni", () => {
  const items = [{ kind: "pm2", name: "a" }, { name: "legacy" }, { kind: "winsvc", name: "S" }];
  assert.equal(bulkItemCount(items, "pm2"), 2);
  assert.equal(bulkItemCount(items, "winsvc"), 1);
  assert.equal(canBulkAssign("u1", 2, false), true);
  assert.equal(canBulkAssign("", 2, false), false);
  assert.equal(canBulkAssign("u1", 0, false), false);
  assert.equal(canBulkAssign("u1", 2, true), false);
  assert.equal(hostOffersKind(["pm2"], "winsvc"), false);
  assert.equal(hostOffersKind(["pm2", "winsvc"], "winsvc"), true);
  assert.equal(hostOffersKind(undefined, "pm2"), true);
  assert.ok(complete(bulkConfirmMessage("pm2", 3, "Ada", "Workspace")));
  assert.match(bulkConfirmMessage("winsvc", 3, "Ada", "Workspace").tr, /3 Windows servisi Ada/);
  const page = readFileSync("app/admin/pm2.tsx", "utf8");
  assert.match(page, /adminPm2BulkOwner/);
  assert.match(page, /adminPm2SetOwner/);
  assert.match(page, /confirmAction\(pick\(bulkConfirmMessage/);
});

test("API istemcisi: sahiplik ve kullanıcı uçları doğru yol ve yöntemle", () => {
  const client = readFileSync("app/api/client.ts", "utf8");
  assert.match(client, /"\/admin\/pm2\/owner", \{ method: "PUT", body: \{ host, kind, name, user_id: userId \}/);
  assert.match(client, /"\/admin\/pm2\/owner\/bulk", \{ method: "POST", body: \{ host, kind, user_id: userId \}/);
  assert.match(client, /"\/my\/host-services", \{ auth: true \}/);
  assert.match(client, /"\/my\/host-services\/action", \{ method: "POST", body: \{ host, kind, name, action \}/);
  assert.match(client, /\/my\/host-services\/logs\?host=/);
  const errors = readFileSync("app/api/errors.ts", "utf8");
  assert.match(errors, /HOST_SERVICE_NOT_FOUND/);
  assert.match(errors, /USER_NOT_ACTIVE/);
});

test("sunucu servisi kartları: durum rozeti, grup durumu ve değer biçimleri", async () => {
  const { STATUS_PILL, groupTone, formatMemory, formatCpu, formatUptime } = await import("../../app/clientarea/host-services/host-services.ts");
  for (const pill of Object.values(STATUS_PILL)) assert.ok(complete(pill.label));
  assert.equal(STATUS_PILL.ok.tone, "green");
  assert.equal(groupTone(["stopped", "online"]), "ok");
  assert.equal(groupTone(["unknown", "unknown"]), "unknown");
  assert.equal(groupTone(["errored", "stopped"]), "bad");
  assert.equal(groupTone(["Stopped"]), "neutral");
  assert.equal(formatMemory(150 * 1024 * 1024), "150 MB");
  assert.equal(formatMemory(1.5 * 1024 ** 3), "1.5 GB");
  assert.equal(formatMemory(null), "—");
  assert.equal(formatCpu(12.34), "12.3%");
  assert.equal(formatCpu(undefined), "—");
  assert.equal(formatUptime(90 * 60_000), "1sa 30dk");
  assert.equal(formatUptime(26 * 3600_000), "1g 2sa");
  const { UPTIME_UNITS } = await import("../../app/clientarea/host-services/host-services.ts");
  assert.equal(formatUptime(90 * 60_000, UPTIME_UNITS.en), "1h 30m");
  assert.deepEqual(Object.keys(UPTIME_UNITS).sort(), [...LANGS].sort());
  assert.equal(formatUptime(0), "—");
});

test("dağıtım sayfası sunucu servislerini yalnız Dahili kurulumda kart olarak gösterir", () => {
  const page = readFileSync(new URL("../../app/clientarea/deployments/deployments.tsx", import.meta.url), "utf8");
  assert.match(page, /internalMode && filter === "all" && <HostServiceCards query=\{query\} \/>/);
  const cards = readFileSync(new URL("../../app/clientarea/host-services/host-service-cards.tsx", import.meta.url), "utf8");
  assert.match(cards, /api\.myHostServiceAction\(host\.id, item\.kind, item\.name, action\)/);
  assert.match(cards, /needsConfirm\(action\) && !\(await confirmAction/);
  assert.match(cards, /if \(!hosts\.length\) return null;/);
});
