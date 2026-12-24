/**
 * Yönetim "En aktif müşteriler" sayfası için saf yardımcılar, 5 dilli metinler ve e-posta taslağı.
 * API: host-api GET /admin/active-customers (db/178). Skor ve hariç tutma kuralları API/SQL'dedir;
 * panel yalnız sıralı listeyi gösterir. Tam e-posta yalnız admin kilidi açıkken gelir; CSV dışa aktarım ve toplu gönderim yoktur.
 */

import type { ActiveCustomer } from "../shared/admin-types.ts";
export type { ActiveCustomer, ActiveCustomersResponse } from "../shared/admin-types.ts";

export const ACTIVE_WINDOWS = [7, 14, 30] as const;
export type ActiveWindow = (typeof ACTIVE_WINDOWS)[number];

export type ActiveLang = "tr" | "en" | "de" | "fr" | "zh";
type L = Record<ActiveLang, string>;
const l = (tr: string, en: string, de: string, fr: string, zh: string): L => ({ tr, en, de, fr, zh });

export const ACTIVE_NAV_LABEL = l("En aktif müşteriler", "Most active customers", "Aktivste Kunden", "Clients les plus actifs", "最活跃客户");

const TEXT = {
  title: ACTIVE_NAV_LABEL,
  lead: l(
    "Ücretsiz plandaki en aktif doğrulanmış müşteriler. Test, iç, askıdaki ve kötüye kullanım sinyali olan hesaplar listelenmez. Skor: canlı dağıtım 30, yakın build/deploy 25, son görülme 20, özel alan adı 10, limit baskısı 15.",
    "The most active verified free-plan customers. Test, internal, suspended and abuse-flagged accounts are excluded. Score: live deployments 30, recent builds/deploys 25, last seen 20, custom domain 10, limit pressure 15.",
    "Die aktivsten verifizierten Kunden im Gratis-Tarif. Test-, interne, gesperrte und als Missbrauch markierte Konten fehlen. Score: Live-Deployments 30, aktuelle Builds 25, zuletzt gesehen 20, eigene Domain 10, Limitdruck 15.",
    "Les clients vérifiés les plus actifs du forfait gratuit. Les comptes de test, internes, suspendus ou signalés pour abus sont exclus. Score : déploiements en ligne 30, builds récents 25, dernière visite 20, domaine perso 10, pression de limite 15.",
    "免费套餐中最活跃的已验证客户。测试、内部、已暂停及有滥用信号的账户不会列出。评分：在线部署 30、近期构建 25、最近访问 20、自定义域名 10、限额压力 15。",
  ),
  search: l("E-posta, ad veya proje ara", "Search email, name or project", "E-Mail, Name oder Projekt suchen", "Rechercher e-mail, nom ou projet", "搜索邮箱、姓名或项目"),
  country: l("Ülke", "Country", "Land", "Pays", "国家"),
  allCountries: l("Tüm ülkeler", "All countries", "Alle Länder", "Tous les pays", "所有国家"),
  window: (d: number): L => l(`Son ${d} gün`, `Last ${d} days`, `Letzte ${d} Tage`, `${d} derniers jours`, `最近 ${d} 天`),
  includePaid: l("Ücretlileri de göster", "Include paid customers", "Zahlende Kunden einbeziehen", "Inclure les clients payants", "包含付费客户"),
  none: l("Bu filtrede müşteri yok.", "No customers for this filter.", "Keine Kunden für diesen Filter.", "Aucun client pour ce filtre.", "此筛选下没有客户。"),
  score: l("Skor", "Score", "Score", "Score", "评分"),
  live: (n: number): L => l(`${n} canlı proje`, `${n} live project(s)`, `${n} Live-Projekt(e)`, `${n} projet(s) en ligne`, `${n} 个在线项目`),
  failed: (n: number): L => l(`${n} başarısız`, `${n} failed`, `${n} fehlgeschlagen`, `${n} en échec`, `${n} 个失败`),
  builds: (n: number): L => l(`${n} build/deploy`, `${n} builds/deploys`, `${n} Builds/Deploys`, `${n} builds/déploiements`, `${n} 次构建/部署`),
  customDomain: l("Özel alan adı", "Custom domain", "Eigene Domain", "Domaine perso", "自定义域名"),
  limitLimit: l("Limit doldu", "At limit", "Limit erreicht", "Limite atteinte", "已达上限"),
  limitNear: l("Limite yakın", "Near limit", "Nahe am Limit", "Proche de la limite", "接近上限"),
  paid: l("Ücretli", "Paid", "Bezahlt", "Payant", "付费"),
  free: l("Ücretsiz", "Free", "Gratis", "Gratuit", "免费"),
  tickets: (n: number): L => l(`${n} açık talep`, `${n} open ticket(s)`, `${n} offene Ticket(s)`, `${n} ticket(s) ouvert(s)`, `${n} 个未结工单`),
  lastSeen: l("Son görülme", "Last seen", "Zuletzt gesehen", "Dernière visite", "最近访问"),
  signedUp: l("Kayıt", "Signed up", "Registriert", "Inscrit", "注册"),
  resources: l("Kaynak", "Resources", "Ressourcen", "Ressources", "资源"),
  copyDraft: l("E-posta taslağı kopyala", "Copy email draft", "E-Mail-Entwurf kopieren", "Copier le brouillon", "复制邮件草稿"),
  copied: l("Taslak panoya kopyalandı.", "Draft copied to clipboard.", "Entwurf kopiert.", "Brouillon copié.", "草稿已复制。"),
  copyFailed: l("Panoya kopyalanamadı.", "Could not copy.", "Kopieren fehlgeschlagen.", "Copie impossible.", "复制失败。"),
  mailOpen: l("Mail'de aç", "Open in Mail", "In Mail öffnen", "Ouvrir dans Mail", "在邮件中打开"),
  mailLocked: l("Admin kilidini aç", "Unlock admin", "Admin entsperren", "Déverrouiller l’admin", "解锁管理员"),
  goUser: l("Kullanıcıya git", "Open user", "Zum Nutzer", "Voir l’utilisateur", "查看用户"),
  privacy: l(
    "Kişisel veri içerir: her görüntüleme denetim kaydına yazılır. Dışa aktarım ve toplu gönderim yoktur.",
    "Contains personal data: every view is written to the audit log. No export or bulk sending.",
    "Enthält personenbezogene Daten: jeder Aufruf wird protokolliert. Kein Export, kein Massenversand.",
    "Contient des données personnelles : chaque consultation est journalisée. Ni export ni envoi groupé.",
    "包含个人数据：每次查看都会写入审计日志。无导出，无批量发送。",
  ),
} as const;

const lang = (v: string): ActiveLang => (v in ACTIVE_NAV_LABEL ? (v as ActiveLang) : "en");

export const activeCopy = (code: string) => {
  const g = lang(code);
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(TEXT)) if (typeof value !== "function") out[key] = (value as L)[g];
  return {
    ...(out as Record<Exclude<keyof typeof TEXT, "window" | "live" | "failed" | "builds" | "tickets">, string>),
    window: (d: number) => TEXT.window(d)[g],
    live: (n: number) => TEXT.live(n)[g],
    failed: (n: number) => TEXT.failed(n)[g],
    builds: (n: number) => TEXT.builds(n)[g],
    tickets: (n: number) => TEXT.tickets(n)[g],
  };
};

/** Taslak dili: Türkiye -> Türkçe, diğer her yer (ve bilinmeyen) -> İngilizce. */
export const draftLang = (countryCode: string | null): "tr" | "en" => (String(countryCode ?? "").toUpperCase() === "TR" ? "tr" : "en");

/**
 * Kişiye özel kısa taslak. {ad} ve {proje} dolu gelir; ad/proje yoksa ilgili parça atlanır.
 * İndirim cümlesi yalnız bir kod yapılandırılmışsa eklenir (API offer.discountCode); kod yoksa hiç yer almaz.
 */
export function buildEmailDraft(customer: Pick<ActiveCustomer, "name" | "countryCode" | "projectNames">, discountCode: string | null): { lang: "tr" | "en"; text: string } {
  const code = String(discountCode ?? "").trim() || null;
  const lg = draftLang(customer.countryCode);
  const first = String(customer.name ?? "").trim().split(/\s+/)[0] || "";
  const project = customer.projectNames[0]?.trim() || "";
  if (lg === "tr") {
    const lines = [
      first ? `Merhaba ${first},` : "Merhaba,",
      project
        ? `DeployVera'da ${project} projenizin canlıda çalıştığını gördüm, tebrikler.`
        : "DeployVera'yı aktif kullandığınızı gördüm, tebrikler.",
      "Daha fazla kaynak ve proje hakkı için ücretli plana geçmek isterseniz, ilk kurulumu birlikte yapalım.",
    ];
    if (code) lines.push(`İlk müşterilere özel %50 indirim var, kod: ${code}`);
    lines.push("Takıldığınız bir nokta olursa bu e-postayı yanıtlamanız yeterli.", "Sevgiler,");
    return { lang: "tr", text: lines.join("\n\n") };
  }
  const lines = [
    first ? `Hi ${first},` : "Hi,",
    project
      ? `I noticed your project ${project} is live on DeployVera, nice work.`
      : "I noticed you are actively using DeployVera, nice work.",
    "If you would like more resources and project slots on a paid plan, I am happy to help with the first setup together.",
  ];
  if (code) lines.push(`There is a 50% launch discount for early customers, code: ${code}`);
  lines.push("If anything is unclear, just reply to this email.", "Best,");
  return { lang: "en", text: lines.join("\n\n") };
}

/** Arama: e-posta, ad ve proje adlarında büyük/küçük harf duyarsız alt dize. */
export function filterCustomers(rows: readonly ActiveCustomer[], query: string, country: string): ActiveCustomer[] {
  const q = query.trim().toLowerCase();
  const cc = country.trim().toUpperCase();
  return rows.filter((r) => {
    if (cc && (r.countryCode ?? "").toUpperCase() !== cc) return false;
    if (!q) return true;
    return [r.email, r.name ?? "", ...r.projectNames].some((v) => v.toLowerCase().includes(q));
  });
}

export const countryOptions = (rows: readonly ActiveCustomer[]) =>
  [...new Set(rows.map((r) => (r.countryCode ?? "").toUpperCase()).filter(Boolean))].sort();
