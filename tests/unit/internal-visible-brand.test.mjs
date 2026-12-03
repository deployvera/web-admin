import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

// Internal kurulumunda ulaşılabilen ekranlar. Yasak sözcükler görünür metinde ancak marka yardımcısından geçerek yer alabilir.
const ROOTS = ["app/clientarea", "app/admin", "app/auth", "app/components", "app/root.tsx", "app/routes"];
// Dahili kurulumda engelli ya da yalnızca herkese açık ürüne ait yollar (internal-access.ts, !internalMode kapıları).
const SKIP_DIRS = [
  "app/clientarea/veyra/", // balon yalnızca !internalMode ile çizilir
  "app/clientarea/settings/veyra-tokens", // /clientarea/settings/veyra-tokens engelli
  "app/admin/veyra", // /tiramisu/veyra engelli
  "app/admin/newsletter", // /tiramisu/newsletter engelli
  "app/admin/active-customers", // /tiramisu/active-customers engelli
  "app/clientarea/settings/agent-access", // MCP kartı !internalMode ile gizli
];
const FORBIDDEN = /deployvera|veyra|\bvera\b/i;

// Gerekçeli istisnalar: [dosya, satırda geçen parça, gerekçe]
const ALLOWLIST = [
  ["app/components/site-footer.tsx", "DeployVera", "Alt bilgi yalnızca herkese açık landing sayfasında çizilir; Dahili kurulumda landing yerine panel açılır"],
];

function walk(path, out = []) {
  if (statSync(path).isDirectory()) {
    for (const name of readdirSync(path)) walk(join(path, name), out);
  } else if (/\.tsx$/.test(path)) out.push(path);
  return out;
}

const files = ROOTS.flatMap((r) => walk(r)).filter((f) => !SKIP_DIRS.some((d) => f.startsWith(d)));

// pick({...}) / brandText() / brandCopy() / t() içinde kalan metinler çalışma anında süzülür.
function insideScrubbed(src, index) {
  const before = src.slice(Math.max(0, index - 1500), index);
  const last = Math.max(before.lastIndexOf("pick("), before.lastIndexOf("brandText("), before.lastIndexOf("brandCopy("));
  if (last < 0) return false;
  const seg = before.slice(last);
  const opens = (seg.match(/\(/g) || []).length;
  const closes = (seg.match(/\)/g) || []).length;
  return opens > closes;
}

function violations(file) {
  const src = readFileSync(file, "utf8");
  const found = [];
  const check = (index, text, kind) => {
    if (!FORBIDDEN.test(text)) return;
    if (insideScrubbed(src, index)) return;
    const line = src.slice(0, index).split("\n").length;
    const lineText = src.split("\n")[line - 1];
    if (ALLOWLIST.some(([f, part]) => f === file && lineText.includes(part))) return;
    found.push(`${file}:${line} ${kind}: ${text.trim().slice(0, 80)}`);
  };
  // JSX metni: >...< arasında { } ve ok içermeyen düz metin
  for (const m of src.matchAll(/>([^<>{}=\n][^<>{}]*)</g)) {
    if (/^\s*[)\];,]/.test(m[1]) || m[0].includes("=>")) continue;
    check(m.index, m[1], "jsx-text");
  }
  // Görünür niteliklerde düz dize
  for (const m of src.matchAll(/\b(?:title|aria-label|placeholder|alt)=(?:"([^"]*)"|\{\s*["'`]([^"'`]*)["'`]\s*\})/g)) {
    check(m.index, m[1] ?? m[2] ?? "", "attribute");
  }
  return found;
}

test("Dahili kurulumda ulaşılabilen ekranlarda marka yardımcısından geçmeyen DeployVera/Veyra/Vera metni yok", () => {
  assert.ok(files.length > 50, "taranan dosya sayısı beklenenden az");
  const all = files.flatMap(violations);
  assert.deepEqual(all, []);
});

test("allowlist girdileri gerçekten bir dosyaya ve metne karşılık gelir", () => {
  for (const [file, part, reason] of ALLOWLIST) {
    assert.ok(reason.length > 10);
    assert.ok(readFileSync(file, "utf8").includes(part), `${file} içinde ${part} yok`);
  }
});
