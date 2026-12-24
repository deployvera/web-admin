import assert from "node:assert/strict";
import test from "node:test";
import { copyDraftText, isUsableEmail, mailtoHref, mailtoSubject, MAILTO_BODY_MAX } from "../../app/admin/active-customers-mailto.ts";

const trDraft = { lang: "tr", text: "Merhaba Ayşe,\n\nDeployVera'da shop-api projenizin canlıda çalıştığını gördüm.\n\nSevgiler," };
const enDraft = { lang: "en", text: "Hi,\n\nNice work.\n\nBest," };

const decodeBody = (href) => {
  const q = href.slice(href.indexOf("?") + 1);
  const params = Object.fromEntries(q.split("&").map((kv) => {
    const i = kv.indexOf("=");
    return [kv.slice(0, i), decodeURIComponent(kv.slice(i + 1))];
  }));
  return params;
};

test("isUsableEmail accepts full addresses and rejects masked or empty values", () => {
  assert.equal(isUsableEmail("ayse@acme.io"), true);
  assert.equal(isUsableEmail("yu****@site.com"), false, "maske yıldızı");
  assert.equal(isUsableEmail("********2233"), false);
  assert.equal(isUsableEmail(""), false);
  assert.equal(isUsableEmail(null), false);
  assert.equal(isUsableEmail("a b@x.io"), false, "boşluk");
});

test("mailto has the address, subject and body; special characters are percent-encoded", () => {
  const href = mailtoHref("ayse+test@acme.io", trDraft);
  assert.ok(href.startsWith("mailto:ayse%2Btest@acme.io?"), href);
  const { subject, body } = decodeBody(href);
  assert.equal(subject, "DeployVera projeniz hakkında");
  assert.equal(body, trDraft.text.replace(/\n/g, "\r\n"));
  assert.ok(href.includes("%0D%0A"), "satır sonları %0D%0A");
  assert.ok(!href.includes("\n") && !href.includes(" "), "ham boşluk/satır sonu yok");
  assert.ok(href.includes("%C5%9F"), "Türkçe karakter (ş) UTF-8 kodlu");
});

test("language selects subject; EN draft gets English subject", () => {
  assert.equal(mailtoSubject("tr"), "DeployVera projeniz hakkında");
  assert.equal(mailtoSubject("en"), "About your DeployVera project");
  assert.equal(decodeBody(mailtoHref("bob@foo.dev", enDraft)).subject, "About your DeployVera project");
});

test("body longer than the limit yields no mailto (copy-only fallback)", () => {
  const long = { lang: "en", text: "x".repeat(MAILTO_BODY_MAX + 1) };
  assert.equal(mailtoHref("bob@foo.dev", long), null);
  const edge = { lang: "en", text: "x".repeat(MAILTO_BODY_MAX) };
  assert.notEqual(mailtoHref("bob@foo.dev", edge), null);
});

test("masked or missing address yields no mailto", () => {
  assert.equal(mailtoHref("yu****@site.com", trDraft), null);
  assert.equal(mailtoHref(null, enDraft), null);
});

test("copy text starts with To/Subject headers in the draft language, then a blank line and the body", () => {
  const tr = copyDraftText("ayse@acme.io", trDraft).split("\n");
  assert.equal(tr[0], "Kime: ayse@acme.io");
  assert.equal(tr[1], "Konu: DeployVera projeniz hakkında");
  assert.equal(tr[2], "");
  assert.equal(tr.slice(3).join("\n"), trDraft.text);
  const en = copyDraftText("bob@foo.dev", enDraft).split("\n");
  assert.equal(en[0], "To: bob@foo.dev");
  assert.equal(en[1], "Subject: About your DeployVera project");
});
