import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

// Kurucu kararı: admin'de şifre yalnız değişiklikte sorulur, görüntülemede asla.
test("admin görüntüleme bileşenleri şifre sormaz", async () => {
  for (const file of ["runtime-logs", "deployment-builds", "database-logs", "pm2", "deployment-detail", "user-detail", "ticket-detail"]) {
    assert.doesNotMatch(await read(`app/admin/${file}.tsx`), /ensureReauth\(\)/, file);
  }
});

// Kurucu kararı (2026-12-16): destek yanıtı ve talep durumu da şifre sormaz; yalnız yönetim kilidi yeter.
test("talep yanıtı ve durum değişikliği şifre sormaz", async () => {
  const detail = await read("app/admin/ticket-detail.tsx");
  assert.doesNotMatch(detail, /ensureReauth/);
  const client = await read("app/api/client.ts");
  for (const fn of ["adminReplyTicket", "adminSetTicketStatus"]) {
    const start = client.indexOf(`  ${fn}: `);
    assert.ok(start > 0, fn);
    assert.doesNotMatch(client.slice(start, client.indexOf("}),", start)), /reauth: true/, fn);
  }
});
