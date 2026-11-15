import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../../app/admin/newsletter-translate.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { pickSource, translationTargets, mergeTranslations } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

const ORDER = ["tr", "en", "de", "fr", "zh"];
const none = () => Object.fromEntries(ORDER.map(l => [l, { subject: "", body: "" }]));
const withTexts = (extra) => ({ ...none(), ...extra });

test("source is the active language when filled, else the first filled one", () => {
  const texts = withTexts({ tr: { subject: "a", body: "b" }, de: { subject: "c", body: "d" } });
  assert.equal(pickSource(texts, "de", ORDER), "de");
  assert.equal(pickSource(texts, "fr", ORDER), "tr");
  assert.equal(pickSource(none(), "tr", ORDER), null);
});

test("only empty languages are targeted unless overwrite is on", () => {
  const texts = withTexts({ tr: { subject: "a", body: "b" }, en: { subject: "x", body: "y" } });
  assert.deepEqual(translationTargets(texts, "tr", ORDER, false), ["de", "fr", "zh"]);
  assert.deepEqual(translationTargets(texts, "tr", ORDER, true), ["en", "de", "fr", "zh"]);
});

test("a half-filled language counts as filled and is protected", () => {
  const texts = withTexts({ tr: { subject: "a", body: "b" }, en: { subject: "only subject", body: "" } });
  assert.ok(!translationTargets(texts, "tr", ORDER, false).includes("en"));
});

test("merge writes only requested targets and never overwrites others", () => {
  const texts = withTexts({ tr: { subject: "a", body: "b" }, en: { subject: "keep", body: "keep" } });
  const merged = mergeTranslations(texts, { en: { subject: "NEW", body: "NEW" }, de: { subject: "d", body: "e" } }, ["de"]);
  assert.deepEqual(merged.en, { subject: "keep", body: "keep" });
  assert.deepEqual(merged.de, { subject: "d", body: "e" });
  assert.deepEqual(texts.de, { subject: "", body: "" }, "input is not mutated");
});
