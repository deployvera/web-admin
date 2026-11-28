import assert from "node:assert/strict";
import test from "node:test";
import { MAX_REFRESH_RECHECKS, freshnessNote, reportAgeMinutes, shouldRecheck } from "../../app/admin/report-freshness.ts";

const NOW = Date.parse("2026-11-28T12:00:00.000Z");
const LANGS = ["tr", "en", "de", "fr", "zh"];

test("age is whole minutes since generatedAt and never negative", () => {
  assert.equal(reportAgeMinutes("2026-11-28T11:48:10.000Z", NOW), 11);
  assert.equal(reportAgeMinutes("2026-11-28T12:00:30.000Z", NOW), 0);
});

test("missing or unparseable generatedAt gives no age and no note", () => {
  assert.equal(reportAgeMinutes(undefined, NOW), null);
  assert.equal(reportAgeMinutes("not a date", NOW), null);
  assert.equal(freshnessNote({}, NOW, "tr"), null);
  assert.equal(freshnessNote({ generatedAt: "not a date", refreshing: true }, NOW, "tr"), null);
});

test("a report prepared under a minute ago shows no note", () => {
  assert.equal(freshnessNote({ generatedAt: "2026-11-28T11:59:40.000Z", refreshing: false }, NOW, "tr"), null);
});

test("pages that poll often raise the age threshold so the usual short lag is not noted", () => {
  const twoMinutes = { generatedAt: "2026-11-28T11:58:00.000Z", refreshing: true };
  assert.equal(freshnessNote(twoMinutes, NOW, "tr", { minAgeMinutes: 3 }), null);
  assert.notEqual(freshnessNote(twoMinutes, NOW, "tr"), null);
  const old = { generatedAt: "2026-11-28T11:40:00.000Z", refreshing: true };
  assert.equal(
    freshnessNote(old, NOW, "tr", { minAgeMinutes: 3 }),
    "Veri 20 dk önce hazırlandı. Yenisi hazırlanıyor; hazır olunca kendiliğinden güncellenir.",
  );
});

test("an older report states its age in minutes, then hours", () => {
  assert.equal(freshnessNote({ generatedAt: "2026-11-28T11:48:00.000Z", refreshing: false }, NOW, "tr"), "Veri 12 dk önce hazırlandı.");
  assert.equal(freshnessNote({ generatedAt: "2026-11-28T08:30:00.000Z", refreshing: false }, NOW, "tr"), "Veri 3 sa önce hazırlandı.");
  assert.equal(freshnessNote({ generatedAt: "2026-11-28T11:48:00.000Z", refreshing: false }, NOW, "en"), "Data prepared 12 min ago.");
});

test("a stale report being refreshed says the new one will appear on its own", () => {
  const note = freshnessNote({ generatedAt: "2026-11-28T08:30:00.000Z", refreshing: true }, NOW, "tr");
  assert.equal(note, "Veri 3 sa önce hazırlandı. Yenisi hazırlanıyor; hazır olunca kendiliğinden güncellenir.");
});

test("every language produces a non-empty note for both states", () => {
  for (const lang of LANGS) {
    for (const refreshing of [false, true]) {
      const note = freshnessNote({ generatedAt: "2026-11-28T10:00:00.000Z", refreshing }, NOW, lang);
      assert.ok(note && note.length > 0, `${lang} refreshing=${refreshing}`);
    }
  }
});

test("quick recheck runs only while a refresh is pending and within its budget", () => {
  assert.equal(shouldRecheck(true, 0), true);
  assert.equal(shouldRecheck(true, MAX_REFRESH_RECHECKS - 1), true);
  assert.equal(shouldRecheck(true, MAX_REFRESH_RECHECKS), false);
  assert.equal(shouldRecheck(false, 0), false);
  assert.equal(shouldRecheck(undefined, 0), false);
});
