import assert from "node:assert/strict";
import test from "node:test";
import { bandTone, channelLabel, conversionLine, formatPct, funnelLabel, growthCopy, measurementNotice, reasonLabel, signalLabel } from "../../app/admin/growth-report.ts";

const LANGS = ["tr", "en", "de", "fr", "zh"];

test("every copy key, label and notice exists in all five languages and is non-empty", () => {
  for (const lang of LANGS) {
    const c = growthCopy(lang);
    for (const [key, value] of Object.entries(c)) assert.ok(value && value.length > 0, `${lang}.${key}`);
    for (const key of ["realVisitors", "signups", "quality", "activated", "limitOrDomain", "paid"]) assert.ok(funnelLabel(key, lang));
    for (const r of ["EMAIL_UNVERIFIED", "DISPOSABLE_EMAIL", "SAME_SUBNET_3PLUS", "BULK_EMAIL_DOMAIN", "ABUSE_SIGNAL", "TEST_ACCOUNT"]) assert.notEqual(reasonLabel(r, lang), r, `${lang}.${r}`);
    for (const sg of ["BOT_UA", "CRAWL_PATHS_ONLY", "API_ONLY", "HIGH_RATE", "UNKNOWN_SINGLE_PATH", "DATACENTER_NO_ENGAGEMENT"]) assert.notEqual(signalLabel(sg, lang), sg, `${lang}.${sg}`);
    for (const ch of ["x", "linkedin", "google", "ai_assistant", "mcp_directory", "other_referral", "direct", "unknown"]) assert.ok(channelLabel(ch, lang));
  }
  assert.equal(reasonLabel("NEW_CODE", "tr"), "NEW_CODE", "unknown API code falls back to the raw code");
  assert.equal(growthCopy("xx").title, growthCopy("en").title, "unknown language falls back to English");
});

test("conversion tooltip states per-IP estimate; main rate is the real one with raw alongside", () => {
  assert.match(growthCopy("tr").conversionHint, /IP başına; aynı kişi birden çok IP kullanabilir, tahmindir/);
  const line = conversionLine({ rawPct: 2.9, realPct: 10, qualityPct: 5 });
  assert.deepEqual(line, { main: "%10", raw: "%2.9", quality: "%5" });
  assert.equal(formatPct(null), "—");
});

test("band tones", () => {
  assert.equal(bandTone("good"), "success");
  assert.equal(bandTone("weak"), "danger");
  assert.equal(bandTone("insufficient"), "muted");
  assert.equal(bandTone(null), "muted");
});

test("behaviour page notice: off, empty after policy update with consent count, ok", () => {
  const m = { enabled: true, policyUpdatedOn: "2026-12-08", policyVersion: "measurement-2026-12-08", accountConsentCurrent: 3, accountConsentNeedsRenewal: 41, accountsWithAnyChoice: 44, lastEventAt: null, events: 0, sessions: 0 };
  const off = measurementNotice(m, false, false, "tr");
  assert.equal(off.kind, "off");
  assert.match(off.text, /VISITOR_BEHAVIOR_ENABLED/);
  const empty = measurementNotice(m, true, false, "tr");
  assert.equal(empty.kind, "empty");
  assert.match(empty.text, /2026-12-08 tarihinde güncellendi/);
  assert.match(empty.text, /onay veren hesaplı kullanıcı: 3/);
  assert.match(empty.text, /yenilenmesi gereken: 41/);
  for (const lang of LANGS) assert.doesNotMatch(measurementNotice(m, true, false, lang).text, /\{(date|n|m)\}/, lang);
  assert.equal(measurementNotice(m, true, true, "en").kind, "ok");
  assert.equal(measurementNotice({ ...m, lastEventAt: "2026-12-09T10:00:00Z" }, true, true, "en").lastEventAt, "2026-12-09T10:00:00Z");
  assert.doesNotMatch(measurementNotice(null, true, false, "de").text, /\{n\}/, "missing status still renders without placeholders");
});
