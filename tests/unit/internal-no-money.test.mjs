import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { register } from "node:module";
import { isInternalBlockedPath } from "../../app/lib/internal-access.ts";
import { applyInternalCopy, INTERNAL_COPY_OVERRIDES } from "../../app/i18n/internal-copy.ts";

// Sözlük dosyaları uzantısız içe aktarım kullanır; Node'un çözümleyicisine ".ts" tamamlayan bir kanca eklenir.
register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    try { return await next(specifier, context); }
    catch (error) { if (specifier.startsWith(".")) return next(specifier + ".ts", context); throw error; }
  }
`));
const { DICTIONARIES } = await import("../../app/i18n/translations.ts");

/*
 * Internal Workspace şirket içi kurulumdur: hiçbir şey ücretli değildir. Bu test, Dahili kurulumda ulaşılabilen ekranların
 * metinlerinde (deneme, fiyat, plan, yükseltme, fatura, ödeme, IBAN, kart, para birimi) ödeme dili kalmadığını sınar.
 * Üretim metinleri değişmez: yasak sözcükler yalnızca `internalMode` kapısının içinde ya da gerekçeli allowlist'te durabilir.
 */
const ROOTS = ["app/clientarea", "app/admin", "app/auth", "app/components", "app/root.tsx"];
// Dahili kurulumda engelli (internal-access.ts), kapıyla gizli ya da herkese açık siteye ait yollar.
const SKIP = [
  "app/clientarea/veyra/", "app/clientarea/settings/veyra-tokens", "app/clientarea/settings/agent-access",
  "app/clientarea/invoices/", // /clientarea/invoices engelli
  "app/clientarea/harman/", // Harman paneli Dahili kurulumda hiç açılmaz (harman-mode.tsx BUILD_OFF; kapı denetimi aşağıda)
  "app/clientarea/domains/domain-register.tsx", // /clientarea/domains/register engelli
  "app/clientarea/dashboard/plan-notices.ts", // deneme/ücretsiz paket notları: dashboard.tsx'te yalnızca !internalMode ile, Harman'da hiç çizilmez
  "app/clientarea/dashboard/referral-card.tsx", // yalnızca !internalMode ile çizilir (dashboard.tsx; kapı denetimi aşağıda)
  "app/clientarea/upgrade-link.tsx", // yalnızca !internalMode kapılı çağrılardan kullanılır (aşağıdaki kapı denetimi sınar)
  "app/clientarea/dashboard/error-tracking-announcement", // duyuru: dashboard.tsx'te yalnızca !internalMode ile çizilir (kapı denetimi aşağıda)
  "app/clientarea/services/error-tracking", // hata takibi kartı: service-detail.tsx'te yalnızca !internalMode ile çizilir (kapı denetimi aşağıda)
  "app/admin/domains.tsx", // /tiramisu/domains engelli: alan adı satışı (kayıt fiyatları, siparişler)
  "app/admin/audience", "app/admin/visitor-behavior.tsx", "app/admin/growth-", // /tiramisu/audience ve /visitors engelli: herkese açık site dönüşüm analitiği
  "app/admin/veyra", "app/admin/newsletter", "app/admin/active-customers", "app/admin/invoices.tsx", "app/admin/plans.tsx",
  "app/admin/sales-analytics", // yalnızca istatistikler sayfasında !internalMode ile çizilir
  "app/admin/routes.ts", // yalnız rota tanımı (dosya yolları), ekran metni yok
  "app/components/site-footer.tsx", "app/components/setup-", "app/components/currency-select.tsx", // herkese açık site / paketli sipariş
];
const MONEY = new RegExp([
  "(?:14 günlük|ücretsiz|ücretli|ilk) deneme", "deneme (?:süre|sürüm|paket|hizmet|üyelik|plan)", "\\btrial\\b", "ücretsiz", "\\bfree\\b", "fiyat", "\\bprice", "pricing", "(?<!arka )\\bplan(?:lar|ı|ın|s)?\\b",
  "upgrade", "yükselt", "fatura", "invoice", "ödeme", "ödenmemiş", "payment", "\\bIBAN\\b", "₺", "€", "\\bUSD\\b", "\\bEUR\\b",
  "satın", "billing", "checkout", "Starter", "paddle", "abonelik", "subscription", "kupon", "coupon", "indirim", "discount", "\\bpay\\b",
  "kredi kartı", "credit card", "kart gerekmez", "iade", "refund", "KDV",
  "Rechnung", "Zahlung", "kostenlos", "Preis", "Tarif", "Abo\\b", "facture", "paiement", "gratuit", "forfait", "试用", "价格", "支付", "发票", "付款", "套餐", "免费", "升级", "订阅", "账单", "退款",
].join("|"), "i");

// Gerekçeli istisnalar: [dosya, satırda geçen parça, gerekçe]
const ALLOWLIST = [
  ["app/admin/list-kit.tsx", "", "Ortak liste metinleri; fatura/ödeme etiketleri yalnız fatura listesinde kullanılır, o sayfa Dahili kurulumda yönetim menüsünden elenir (revenue:true) ve çizilmez"],
  ["app/clientarea/clientarea-layout.tsx", "Satın al", "/clientarea/domains/register için ekmek kırıntısı; yol Dahili kurulumda engelli (internal-access.ts)"],
  ["app/admin/admin-nav.ts", "", "Gelir & Faturalar grubunun öğeleri revenue:true ya da engelli yoldur; visibleAdminNav(true) hepsini eler (aşağıdaki kaynak denetimi sınar)"],
  ["app/admin/audit.tsx", "", "Denetim olayı etiketleri: yalnızca olay oluşursa görünür; ilgili uçlar Dahili kurulumda kapalı olduğundan (panel-parity) bu olaylar doğmaz"],
  ["app/admin/email-delivery.ts", "", "E-posta türü etiketleri: fatura/deneme/yükseltme türleri Dahili kurulumda gönderim öncesi düşürülür (mailer.js), listede görünmez"],
  ["app/admin/mcp-approval.ts", "", "Yönetim MCP onay metni; yükseltme teklifi e-postası Dahili kurulumda gönderim öncesi düşürülür (mailer.js)"],
  ["app/admin/user-detail.tsx", "Tentatives de paiement", "Fatura ve ödeme sekmesi etiketleri; sekme internalMode'da çizilmez"],
  ["app/admin/user-detail.tsx", "付款尝试", "Fatura ve ödeme sekmesi etiketleri; sekme internalMode'da çizilmez"],
  ["app/admin/user-detail.tsx", "Payés", "Fatura durumu etiketi; yalnız fatura tablosunda, o da internalMode'da çizilmez"],
  ["app/admin/user-detail.tsx", "已支付", "Fatura durumu etiketi; yalnız fatura tablosunda, o da internalMode'da çizilmez"],
  ["app/admin/user-detail.tsx", "Non payé", "Fatura durumu etiketi; yalnız fatura tablosunda, o da internalMode'da çizilmez"],
  ["app/admin/user-detail.tsx", "未支付", "Fatura durumu etiketi; yalnız fatura tablosunda, o da internalMode'da çizilmez"],
  ["app/admin/gift-dialog.tsx", "", "Ücretsiz hizmet formu; yalnız users.tsx içinde !internalMode kapısında çizilir"],
  ["app/admin/users.tsx", "授予试用", "Deneme hediye düğmesi etiketi; düğme !internalMode kapısında (users.tsx)"],
  ["app/clientarea/deployments/public-port.tsx", "No free port slots", "Boş port yuvası anlamında; ücretsiz paketle ilgisi yok"],
  ["app/clientarea/dashboard/getting-started.tsx", "Activate a plan", "Dahili kurulumda INTERNAL_FIRST_STEP ile değiştirilen ilk adımın üretim metni"],
  ["app/clientarea/dashboard/getting-started.tsx", "Paketini etkinleştir", "Dahili kurulumda INTERNAL_FIRST_STEP ile değiştirilen ilk adımın üretim metni"],
  ["app/clientarea/dashboard/getting-started.tsx", "Tarif aktivieren", "Dahili kurulumda INTERNAL_FIRST_STEP ile değiştirilen ilk adımın üretim metni"],
  ["app/clientarea/dashboard/getting-started.tsx", "Activer un forfait", "Dahili kurulumda INTERNAL_FIRST_STEP ile değiştirilen ilk adımın üretim metni"],
  ["app/clientarea/dashboard/getting-started.tsx", "启用套餐", "Dahili kurulumda INTERNAL_FIRST_STEP ile değiştirilen ilk adımın üretim metni"],
];

function walk(path, out = []) {
  if (statSync(path).isDirectory()) for (const name of readdirSync(path)) walk(join(path, name), out);
  else if (/\.tsx?$/.test(path)) out.push(path);
  return out;
}
const files = ROOTS.flatMap((r) => walk(r)).filter((f) => !SKIP.some((d) => f.startsWith(d)));

/** order.tsx: yalnızca InternalProjectCreator gövdesi ulaşılabilir; PaidOrder ve yardımcıları değil. */
function sourceOf(file) {
  const src = readFileSync(file, "utf8");
  if (file === "app/clientarea/order/order.tsx") {
    const a = src.indexOf("function InternalProjectCreator");
    return src.slice(a, src.indexOf("function PaidOrder"));
  }
  return src;
}
const orderFiles = files.filter((f) => !f.startsWith("app/clientarea/order/") || f === "app/clientarea/order/order.tsx");

const GATE = /internalMode|INTERNAL|isInternal/;
function gated(lines, index) {
  return lines.slice(Math.max(0, index - 45), index + 1).some((l) => GATE.test(l));
}

/** Dize hazneleri ve JSX metni: tek/çift tırnaklı, şablon ve >...< içi. Tanımlayıcılar eşleşmez. */
function literals(line) {
  const out = [];
  for (const m of line.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) out.push(m[1] ?? m[2] ?? m[3] ?? "");
  for (const m of line.matchAll(/>([^<>{}=][^<>{}]*)</g)) out.push(m[1]);
  return out;
}
// Yol, kebab-case kimlik, SABİT_ADI, şablon değişkeni: kullanıcıya görünen metin değil.
const CODELIKE = /^(?:[\/#.]|(?=.*[-:\[])[a-z0-9:\/\[\]()%.\-_ ]+$|[a-z0-9_-]+$|[A-Z0-9_]+$|\$\{[^}]*\}\W*$|%?\$\{)/;
const KEYLIKE = /^[a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9_]+)+$/;

test("Dahili kurulumda ulaşılabilen ekranlarda ödeme/deneme/fiyat/plan metni yalnızca internalMode kapısında ya da allowlist'te", () => {
  assert.ok(orderFiles.length > 80, "taranan dosya sayısı beklenenden az");
  const found = [];
  for (const file of orderFiles) {
    const lines = sourceOf(file).split("\n");
    lines.forEach((line, index) => {
      if (/^\s*(import\b|\/\/|\*|\/\*)/.test(line)) return;
      for (const text of literals(line)) {
        if (KEYLIKE.test(text) || CODELIKE.test(text) || !MONEY.test(text)) continue;
        if (gated(lines, index)) continue;
        if (ALLOWLIST.some(([f, part]) => f === file && line.includes(part))) continue;
        found.push(`${file}:${index + 1} ${text.trim().slice(0, 90)}`);
      }
    });
  }
  assert.deepEqual(found, []);
});

// Sözlük anahtarları: ulaşılabilen dosyalarda geçen t("anahtar") metinleri, Internal sözlüğünde (üzerine yazma uygulanmış) temiz olmalı.
const KEY_ALLOWLIST = [
  // [anahtar öneki, gerekçe]
  ["panel.invoices", "Gezinti öğesi; Internal menüsünde ve rotada yoktur (internal-access.ts)"],
  ["ad.plans", "Yönetim gezinti öğesi revenue:true; visibleAdminNav(true) eler"],
  ["ad.invoices", "Yönetim gezinti öğesi revenue:true; visibleAdminNav(true) eler"],
  ["dm.buy", "Alan adı satın alma düğmesi yalnız canBuy iken çizilir; Dahili kurulumda canBuy=false (domains.tsx)"],
];

test("Internal sözlüğünde ulaşılabilen ekranların anahtarları ödeme dili taşımaz", () => {
  const used = new Map();
  for (const file of orderFiles) {
    const lines = sourceOf(file).split("\n");
    lines.forEach((line, index) => {
      if (/^\s*(import\b|\/\/|\*|\/\*)/.test(line)) return;
      if (gated(lines, index)) return;
      for (const text of literals(line)) if (KEYLIKE.test(text) && text in DICTIONARIES.tr) used.set(text, `${file}:${index + 1}`);
    });
  }
  assert.ok(used.size > 200, `beklenenden az anahtar: ${used.size}`);
  const found = [];
  for (const lang of ["tr", "en", "de", "fr", "zh"]) {
    const dict = applyInternalCopy(DICTIONARIES[lang], lang);
    for (const [key, where] of used) {
      if (KEY_ALLOWLIST.some(([prefix]) => key.startsWith(prefix))) continue;
      if (MONEY.test(dict[key] ?? "")) found.push(`${lang} ${key} (${where}): ${String(dict[key]).slice(0, 80)}`);
    }
  }
  assert.deepEqual(found, []);
});

test("kapı denetimi: Dahili kurulumda çizilmeyen ücretli bileşenler gerçekten internalMode kapısının arkasında", () => {
  const read = (f) => readFileSync(f, "utf8");
  const dash = read("app/clientarea/dashboard/dashboard.tsx");
  assert.match(dash, /!internalMode && referralsState\.data\?\.inviteUrl/);
  assert.match(dash, /!internalMode && servicesState\.data\?\.length === 0 && <Card className="free-plan-callout/);
  assert.match(dash, /!internalMode && services\.some\(\(s\) => s\.plan_id === "container-free"\)/);
  assert.match(dash, /!internalMode && trialService &&/);
  assert.match(dash, /!internalMode && unpaid\.map/);
  assert.match(read("app/clientarea/dashboard/dashboard.tsx"), /!internalMode && servicesState\.data && <ErrorTrackingAnnouncement/);
  assert.match(read("app/clientarea/resource-summary.tsx"), /!internalMode && <UpgradeCta/);
  assert.match(read("app/clientarea/harman/harman-mode.tsx"), /BUILD_OFF = internalMode \|\|/);
  assert.match(read("app/clientarea/domains/domains.tsx"), /canBuy = !internalMode &&/);
  assert.match(read("app/clientarea/deployments/detail-overview-tab.tsx"), /!internalMode && item\.plan_id === "container-free" && !item\.auto_deploy/);
  assert.match(read("app/clientarea/services/service-detail.tsx"), /!internalMode && service\.payment_provider === "PADDLE"/);
  assert.match(read("app/clientarea/services/service-detail.tsx"), /container && !internalMode && \(\s*(?:<div[^>]*>\s*)?<Suspense fallback=\{null\}>\s*<ErrorTrackingCard/);
  assert.match(read("app/clientarea/settings/settings.tsx"), /\{!internalMode && <>\s*<StatusLine status="planned"\s*label=\{t\("pa\.autoRenew"\)\}/);
  assert.match(read("app/auth/auth-shell.tsx"), /internalMode\s*\? \[t\("auth\.proof2"\), t\("auth\.proof3"\)\]/);
  assert.match(read("app/auth/signup.tsx"), /internalMode \? Promise\.resolve\(\{ plans: \[\]/);
  // Gelir sayfalarının menü öğeleri (hangi grupta olursa olsun) Internal menüsünden elenir.
  const nav = read("app/admin/admin-nav.ts");
  const items = nav.match(/\{ to: "\/tiramisu\/(?:invoices|plans|active-customers)"[^\n]+\},?\n/g) ?? [];
  assert.equal(items.length, 3);
  for (const item of items) assert.match(item, /revenue: true/, item);
});

test("allowlist girdileri gerçekten bir dosyaya ve metne karşılık gelir", () => {
  for (const [file, part, reason] of ALLOWLIST) {
    assert.ok(reason.length > 10);
    assert.ok(readFileSync(file, "utf8").includes(part), `${file} içinde ${part} yok`);
  }
  for (const [prefix, reason] of KEY_ALLOWLIST) {
    assert.ok(reason.length > 10);
    assert.ok(Object.keys(DICTIONARIES.tr).some((k) => k.startsWith(prefix)), `${prefix} anahtarı yok`);
  }
});

test("üzerine yazılan sözlük anahtarları gerçekten vardır ve 5 dilde temizdir", () => {
  for (const [key, values] of Object.entries(INTERNAL_COPY_OVERRIDES)) {
    for (const lang of ["tr", "en", "de", "fr", "zh"]) {
      assert.ok(key in DICTIONARIES[lang], `${lang} sözlüğünde ${key} yok`);
      assert.ok(values[lang]?.length > 1, `${key}/${lang} boş`);
      assert.ok(!MONEY.test(values[lang]), `${key}/${lang} ödeme dili içeriyor`);
    }
  }
});

test("üretim sözlüğü değişmez: üzerine yazma yalnızca kopyada uygulanır", () => {
  const before = DICTIONARIES.tr["dp.suspendedBanner"];
  const copy = applyInternalCopy(DICTIONARIES.tr, "tr");
  assert.notEqual(copy["dp.suspendedBanner"], before);
  assert.equal(DICTIONARIES.tr["dp.suspendedBanner"], before);
});

test("fatura, ödeme, plan ve satın alma yolları Dahili kurulumda engelli; proje oluşturma açık", () => {
  for (const path of [
    "/clientarea/invoices", "/clientarea/invoices/1/pay", "/clientarea/billing", "/clientarea/checkout", "/clientarea/upgrade",
    "/clientarea/plans", "/clientarea/payment", "/clientarea/domains/register", "/tiramisu/invoices", "/tiramisu/plans",
    "/tiramisu/sales", "/tiramisu/billing",
  ]) assert.equal(isInternalBlockedPath(path), true, path);
  for (const path of ["/clientarea", "/clientarea/order", "/clientarea/services", "/tiramisu/users"]) {
    assert.equal(isInternalBlockedPath(path), false, path);
  }
  // Özel alan adı sayfaları para değil, dış ağ erişimi nedeniyle kapalı: yalnız yönetici dış ağa açar.
  for (const path of ["/clientarea/domains", "/clientarea/domains/connect"]) assert.equal(isInternalBlockedPath(path), true, path);
});

test("Internal sipariş ekranı fiyat, plan adı, deneme ve para birimi çizmez", () => {
  const src = sourceOf("app/clientarea/order/order.tsx");
  assert.ok(src.length > 500);
  assert.ok(!/formatPrice|monthly_price|yearly_price|trial_days|CurrencySelect|plan\.name|api\.order\(|startTrial|activateFreePlan/.test(src), "InternalProjectCreator para/deneme yardımcısı kullanıyor");
});
