import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

// Internal kurulumunda ulaşılabilen ekranlar. Yasak sözcükler görünür metinde ancak marka yardımcısından geçerek yer alabilir.
const ROOTS = ["app/clientarea", "app/admin", "app/auth", "app/components", "app/root.tsx", "app/routes"];
// Dahili kurulumda engelli ya da yalnızca herkese açık ürüne ait yollar (internal-access.ts, !internalMode kapıları).
const SKIP_DIRS = [
  "app/clientarea/veyra/", // balon yalnızca !internalMode ile çizilir
  "app/clientarea/harman/", // Harman paneli Dahili kurulumda hiç açılmaz (harman-mode.tsx BUILD_OFF)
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

// Tarayıcıya giden dosya adları (modulepreload, script src, manifest) marka adı taşımaz.
const FORBIDDEN_NAME = /deployvera|veyra|vera/i;

test("kaynak görsel dosya adları marka adı taşımaz", () => {
  const names = readdirSync("app/assets").filter((n) => FORBIDDEN_NAME.test(n));
  assert.deepEqual(names, []);
});

test("Internal derlemesi marka adı içeren dosya adı üretmez ve herkese açık site rotalarını paketlemez", () => {
  const result = spawnSync("npx", ["react-router", "build"], {
    env: { ...process.env, VITE_INTERNAL_MODE: "true", VITE_CONFIG_NATIVE_IGNORE_WARNING: "true" },
    encoding: "utf8",
    timeout: 240_000,
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const names = readdirSync("build/client/assets");
  assert.ok(names.length > 20, "derleme çıktısı boş");
  assert.deepEqual(names.filter((n) => FORBIDDEN_NAME.test(n)), []);
  // Landing ve pazarlama parçaları pakete girmez (routes.ts Internal süzgeci).
  assert.deepEqual(names.filter((n) => /^(landing|docker-hosting|vercel-alternat|supabase|blog-post)/.test(n)), []);
  // Yalnız asset adları değil: build/client altındaki HER dosyanın yolu (public/brand/** dahil) marka adı taşımaz.
  const everyPath = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? everyPath(join(dir, e.name)) : [join(dir, e.name)]));
  const all = everyPath("build/client");
  assert.deepEqual(all.filter((p) => FORBIDDEN_NAME.test(p)), []);
  // Internal'nın kullandığı varlıklar paketlenmiş kalır.
  assert.ok(all.includes(join("build/client", "brand/internal/mark.svg")), "brand/internal/mark.svg paketten çıkmamalı");
  assert.ok(all.includes(join("build/client", "brand/art/glass-field.svg")), "giriş ekranı arka planı paketten çıkmamalı");
  const html = readdirSync("build/client").filter((n) => n.endsWith(".html"));
  for (const f of html) assert.doesNotMatch(readFileSync(join("build/client", f), "utf8"), FORBIDDEN_NAME);
});
