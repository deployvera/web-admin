import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../../app/admin/pending-tickets.ts", import.meta.url), "utf8");
const block = source.slice(source.indexOf("export const mcpFeedbackCopy"));
const LOCALES = ["tr", "en", "de", "fr", "zh"];

test("MCP feedback copy covers every kind, severity and locale", () => {
  for (const key of ["bug", "friction", "suggestion", "docs_gap", "feature_request", "praise", "low", "medium", "high"]) {
    const entry = block.slice(block.indexOf(`${key}:`)).split("\n")[0];
    for (const locale of LOCALES) assert.match(entry, new RegExp(`${locale}: "`), `${key} ${locale}`);
  }
  for (const key of ["filterOn", "filterOff", "tag"]) {
    const entry = block.slice(block.indexOf(`${key}:`)).split("\n")[0];
    for (const locale of LOCALES) assert.match(entry, new RegExp(`${locale}: "`), `${key} ${locale}`);
  }
});

test("admin ticket list filters on source=mcp and shows kind/severity chips", () => {
  const page = readFileSync(new URL("../../app/admin/tickets.tsx", import.meta.url), "utf8");
  assert.match(page, /params\.get\("source"\) === "mcp"/);
  assert.match(page, /feedback_kind/);
  assert.match(page, /feedback_severity/);
});
