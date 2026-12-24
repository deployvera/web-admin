import assert from "node:assert/strict";
import test from "node:test";
import { isQuietTicket } from "../../app/admin/ticket-staleness.ts";

const NOW = Date.parse("2026-12-12T12:00:00Z");
const ago = (days) => new Date(NOW - days * 86_400_000).toISOString();

test("yanıtlanıp 7 gün sessiz kalan talep sessizdir", () => {
  assert.equal(isQuietTicket({ status: "WAITING_CUSTOMER", updated_at: ago(7) }, NOW), true);
  assert.equal(isQuietTicket({ status: "WAITING_CUSTOMER", updated_at: ago(6.9) }, NOW), false);
});

test("yanıt bekleyen ve kapalı talepler hiçbir zaman sessiz sayılmaz", () => {
  assert.equal(isQuietTicket({ status: "WAITING_SUPPORT", updated_at: ago(30) }, NOW), false);
  assert.equal(isQuietTicket({ status: "CLOSED", updated_at: ago(30) }, NOW), false);
});

test("geçersiz tarih sessiz sayılmaz", () => {
  assert.equal(isQuietTicket({ status: "WAITING_CUSTOMER", updated_at: "bozuk" }, NOW), false);
});
