/**
 * Yönetim "Büyüme hunisi ve kayıt kalitesi" için tipler, 5 dilli metinler ve saf yardımcılar.
 * API: host-api GET /admin/analytics/growth (db/181) ve GET /admin/visitor-behavior içindeki `measurement`.
 * Tanımlar ve sınırlar: host-api docs/ANALYTICS_DEFINITIONS.md. Bot filtresi/kalite işaretleri API'dedir; panel yalnız gösterir.
 */

import type { GrowthBand, FunnelKey, GrowthReport, MeasurementStatus } from "../shared/admin-types.ts";
export type { GrowthBand, FunnelKey, GrowthReport, MeasurementStatus } from "../shared/admin-types.ts";

type L = Record<"tr" | "en" | "de" | "fr" | "zh", string>;
export type GrowthLang = keyof L;
const l = (tr: string, en: string, de: string, fr: string, zh: string): L => ({ tr, en, de, fr, zh });

const TEXT = {
  title: l("Büyüme hunisi ve kayıt kalitesi", "Growth funnel and signup quality", "Wachstumstrichter und Anmeldequalität", "Entonnoir de croissance et qualité des inscriptions", "增长漏斗与注册质量"),
  lead: l(
    "Ziyaretçi sayıları IP başınadır: aynı kişi birden çok IP kullanabilir ve bot filtresi sezgiseldir; sayılar tahmindir. Kayıt kalitesi hesap işaretlerine dayanır.",
    "Visitor counts are per IP: one person can use several IPs and the bot filter is heuristic, so numbers are estimates. Signup quality is based on account flags.",
    "Besucherzahlen gelten pro IP: Eine Person kann mehrere IPs nutzen und der Bot-Filter ist heuristisch; die Zahlen sind Schätzungen. Die Anmeldequalität beruht auf Konto-Markierungen.",
    "Les visiteurs sont comptés par IP : une personne peut utiliser plusieurs IP et le filtre anti-bots est heuristique ; ce sont des estimations. La qualité repose sur des indicateurs de compte.",
    "访客数按 IP 计：同一个人可能使用多个 IP，且机器人过滤为启发式，数字仅为估计。注册质量基于账户标记。",
  ),
  realIps: l("Tahmini gerçek ziyaretçi IP", "Estimated real visitor IPs", "Geschätzte echte Besucher-IPs", "IP de visiteurs réels estimées", "估计真实访客 IP"),
  rawIps: l("Ham tekil IP", "Raw unique IPs", "Rohe eindeutige IPs", "IP uniques brutes", "原始唯一 IP"),
  excluded: l("Bot filtresinin dışarıda bıraktığı IP", "IPs excluded by the bot filter", "Vom Bot-Filter ausgeschlossene IPs", "IP exclues par le filtre anti-bots", "被机器人过滤排除的 IP"),
  topSignals: l("En çok bot sinyali", "Top bot signals", "Häufigste Bot-Signale", "Principaux signaux de bots", "主要机器人信号"),
  conversionTitle: l("Ziyaretçi → Kayıt dönüşümü", "Visitor → signup conversion", "Besucher → Anmeldung", "Visiteur → inscription", "访客 → 注册转化"),
  conversionHint: l(
    "Doğrulanmış kayıt / tahmini gerçek ziyaretçi IP. IP başına; aynı kişi birden çok IP kullanabilir, tahmindir.",
    "Verified signups / estimated real visitor IPs. Per IP; the same person can use several IPs, so it is an estimate.",
    "Verifizierte Anmeldungen / geschätzte echte Besucher-IPs. Pro IP; eine Person kann mehrere IPs nutzen – eine Schätzung.",
    "Inscriptions vérifiées / IP de visiteurs réels estimées. Par IP ; une personne peut en utiliser plusieurs, c'est une estimation.",
    "已验证注册 / 估计真实访客 IP。按 IP 计；同一人可能使用多个 IP，仅为估计。",
  ),
  rawRate: l("ham", "raw", "roh", "brut", "原始"),
  qualityRate: l("kaliteli kayıt bazında", "by quality signups", "nach Qualitäts-Anmeldungen", "sur les inscriptions de qualité", "按优质注册"),
  signupsTitle: l("Kayıt kalitesi", "Signup quality", "Anmeldequalität", "Qualité des inscriptions", "注册质量"),
  totalSignups: l("Toplam kayıt", "Total signups", "Anmeldungen gesamt", "Inscriptions totales", "注册总数"),
  qualitySignups: l("Kaliteli kayıt (doğrulanmış, işaretsiz)", "Quality signups (verified, unflagged)", "Qualitäts-Anmeldungen (verifiziert, unmarkiert)", "Inscriptions de qualité (vérifiées, sans indicateur)", "优质注册（已验证，无标记）"),
  flaggedSignups: l("İşaretli kayıt", "Flagged signups", "Markierte Anmeldungen", "Inscriptions signalées", "已标记注册"),
  reasons: l("İşaret nedenleri (bir hesapta birden çok olabilir)", "Flag reasons (an account can have several)", "Markierungsgründe (mehrere pro Konto möglich)", "Motifs (plusieurs par compte possible)", "标记原因（一个账户可有多个）"),
  topDomains: l("En çok işaretlenen alan adları", "Most flagged domains", "Am häufigsten markierte Domains", "Domaines les plus signalés", "被标记最多的域名"),
  funnelTitle: l("Büyüme hunisi", "Growth funnel", "Wachstumstrichter", "Entonnoir de croissance", "增长漏斗"),
  funnelNote: l(
    "Kohort: seçili pencerede açılan hesaplar. Referans bantları sektörde genel olarak anılan aralıklardır, kesin hedef değildir: ziyaretçi→kayıt %2–5 iyi; kayıt→aktivasyon %30+ iyi; ücretsiz→ücretli %2–5 iyi. Taban 30'un altındaysa band verilmez.",
    "Cohort: accounts created in the selected window. Reference bands are commonly cited industry ranges, not exact targets: visitor→signup 2–5% good; signup→activation 30%+ good; free→paid 2–5% good. No band is shown when the base is below 30.",
    "Kohorte: im gewählten Zeitraum erstellte Konten. Referenzbänder sind branchenübliche Spannen, keine exakten Ziele: Besucher→Anmeldung 2–5 % gut; Anmeldung→Aktivierung 30 %+ gut; Free→Bezahlt 2–5 % gut. Bei Basis unter 30 kein Band.",
    "Cohorte : comptes créés dans la fenêtre choisie. Les repères sont des fourchettes courantes du secteur, pas des objectifs exacts : visiteur→inscription 2–5 % bon ; inscription→activation 30 %+ bon ; gratuit→payant 2–5 % bon. Pas de repère si la base est < 30.",
    "队列：所选时间窗口内创建的账户。参考区间为行业常见范围，并非确切目标：访客→注册 2–5% 良好；注册→激活 30%+ 良好；免费→付费 2–5% 良好。基数低于 30 时不显示区间。",
  ),
  ofBase: l("üzerinden", "of", "von", "sur", "基于"),
  benchmark: l("referans", "reference", "Referenz", "repère", "参考"),
  channelsTitle: l("Kayıt kaynağı", "Signup source", "Anmeldequelle", "Source d'inscription", "注册来源"),
  channelsNote: l(
    "Kayıt anında kullanıcının kendi gelişinden gelen utm/yönlendiren kaydı; ek izleme yoktur. Aktivasyon ve ücretli sayıları kaliteli kayıtlar içindir.",
    "The utm/referrer from the user's own visit at signup; no extra tracking. Activation and paid counts are among quality signups.",
    "UTM/Referrer aus dem eigenen Besuch bei der Anmeldung; kein zusätzliches Tracking. Aktivierung und Zahlungen betreffen Qualitäts-Anmeldungen.",
    "UTM/référent de la propre visite de l'utilisateur à l'inscription ; aucun suivi supplémentaire. Activation et paiements portent sur les inscriptions de qualité.",
    "注册时用户自身访问带来的 utm/来源，没有额外跟踪。激活与付费数针对优质注册。",
  ),
  colChannel: l("Kaynak", "Source", "Quelle", "Source", "来源"),
  colSignups: l("Kayıt", "Signups", "Anmeldungen", "Inscriptions", "注册"),
  colQuality: l("Kaliteli", "Quality", "Qualität", "Qualité", "优质"),
  colActivated: l("Aktivasyon", "Activated", "Aktiviert", "Activés", "激活"),
  colPaid: l("Ücretli", "Paid", "Bezahlt", "Payants", "付费"),
  noData: l("Bu pencerede veri yok.", "No data in this window.", "Keine Daten in diesem Zeitraum.", "Aucune donnée sur cette période.", "该时间窗口内没有数据。"),
  days: l("gün", "days", "Tage", "jours", "天"),
  band_good: l("iyi", "good", "gut", "bon", "良好"),
  band_mid: l("orta", "fair", "mittel", "moyen", "一般"),
  band_weak: l("zayıf", "weak", "schwach", "faible", "较弱"),
  band_insufficient: l("yetersiz veri", "not enough data", "zu wenig Daten", "données insuffisantes", "数据不足"),
} satisfies Record<string, L>;

const FUNNEL_LABELS: Record<FunnelKey, L> = {
  realVisitors: l("Gerçek ziyaretçi IP", "Real visitor IPs", "Echte Besucher-IPs", "IP de visiteurs réels", "真实访客 IP"),
  signups: l("Kayıt", "Signups", "Anmeldungen", "Inscriptions", "注册"),
  quality: l("Kaliteli (doğrulanmış) kayıt", "Quality (verified) signups", "Qualitäts-Anmeldungen (verifiziert)", "Inscriptions de qualité (vérifiées)", "优质（已验证）注册"),
  activated: l("İlk canlı dağıtım (aktivasyon)", "First live deploy (activation)", "Erstes Live-Deployment (Aktivierung)", "Premier déploiement en ligne (activation)", "首次上线（激活）"),
  limitOrDomain: l("Limite dayanan / özel alan deneyen", "Hit a limit / tried a custom domain", "Limit erreicht / eigene Domain", "Limite atteinte / domaine personnalisé", "触达限额 / 尝试自定义域名"),
  paid: l("Ücretli abone", "Paid subscriber", "Zahlender Abonnent", "Abonné payant", "付费订阅"),
};

const REASON_LABELS: Record<string, L> = {
  EMAIL_UNVERIFIED: l("E-posta doğrulanmamış", "Email not verified", "E-Mail nicht verifiziert", "E-mail non vérifié", "邮箱未验证"),
  DISPOSABLE_EMAIL: l("Geçici e-posta alan adı", "Disposable email domain", "Wegwerf-E-Mail-Domain", "Domaine d'e-mail jetable", "一次性邮箱域名"),
  SAME_SUBNET_3PLUS: l("Aynı IP/24'ten ≥3 hesap", "≥3 accounts from the same /24", "≥3 Konten aus demselben /24", "≥3 comptes du même /24", "同一 /24 ≥3 个账户"),
  BULK_EMAIL_DOMAIN: l("Aynı alan adından toplu hesap", "Bulk accounts from one domain", "Massenkonten einer Domain", "Comptes en masse d'un domaine", "同一域名批量账户"),
  ABUSE_SIGNAL: l("Kötüye kullanım sinyali", "Abuse signal", "Missbrauchssignal", "Signal d'abus", "滥用信号"),
  TEST_ACCOUNT: l("Test / iç hesap", "Test / internal account", "Test-/internes Konto", "Compte de test / interne", "测试/内部账户"),
};

const SIGNAL_LABELS: Record<string, L> = {
  BOT_UA: l("Bot/araç User-Agent", "Bot/tool user agent", "Bot-/Tool-User-Agent", "User-Agent de bot/outil", "机器人/工具 User-Agent"),
  CRAWL_PATHS_ONLY: l("Yalnız tarama yolları (robots, .env, wp-*)", "Crawl paths only (robots, .env, wp-*)", "Nur Crawl-Pfade (robots, .env, wp-*)", "Chemins de crawl uniquement (robots, .env, wp-*)", "仅抓取路径（robots、.env、wp-*）"),
  API_ONLY: l("Sayfa görüntülemesi yok, yalnız API", "No page views, API only", "Keine Seitenaufrufe, nur API", "Aucune page vue, API seule", "无页面浏览，仅 API"),
  HIGH_RATE: l("Aşırı istek hızı (>1000/gün)", "Extreme request rate (>1000/day)", "Extreme Anfragerate (>1000/Tag)", "Débit extrême (>1000/jour)", "请求频率过高（>1000/天）"),
  UNKNOWN_SINGLE_PATH: l("Ülke bilinmiyor + tek yol", "Unknown country + single path", "Land unbekannt + ein Pfad", "Pays inconnu + un seul chemin", "国家未知 + 单一路径"),
  DATACENTER_NO_ENGAGEMENT: l("Veri merkezi, etkileşim yok", "Datacenter, no engagement", "Rechenzentrum, keine Interaktion", "Datacenter, aucune interaction", "数据中心，无互动"),
};

const CHANNEL_LABELS: Record<string, L> = {
  x: l("X (Twitter)", "X (Twitter)", "X (Twitter)", "X (Twitter)", "X (Twitter)"),
  linkedin: l("LinkedIn", "LinkedIn", "LinkedIn", "LinkedIn", "LinkedIn"),
  google: l("Google", "Google", "Google", "Google", "Google"),
  ai_assistant: l("Yapay zekâ asistanı", "AI assistant", "KI-Assistent", "Assistant IA", "AI 助手"),
  mcp_directory: l("MCP / Claude dizini", "MCP / Claude directory", "MCP-/Claude-Verzeichnis", "Annuaire MCP / Claude", "MCP / Claude 目录"),
  other_referral: l("Diğer yönlendiren", "Other referrer", "Andere Verweise", "Autre référent", "其他来源"),
  direct: l("Doğrudan", "Direct", "Direkt", "Direct", "直接访问"),
  unknown: l("Bilinmeyen (atıf yok)", "Unknown (no attribution)", "Unbekannt (keine Zuordnung)", "Inconnu (sans attribution)", "未知（无归因）"),
};

const norm = (code: string): GrowthLang => (code in TEXT.title ? (code as GrowthLang) : "en");

export type GrowthCopy = { [K in keyof typeof TEXT]: string };
export const growthCopy = (code: string): GrowthCopy => {
  const g = norm(code);
  const out = {} as Record<string, string>;
  for (const [key, value] of Object.entries(TEXT)) out[key] = (value as L)[g];
  return out as GrowthCopy;
};
export const funnelLabel = (key: FunnelKey, code: string) => FUNNEL_LABELS[key][norm(code)];
export const reasonLabel = (reason: string, code: string) => (REASON_LABELS[reason] ?? { [norm(code)]: reason } as unknown as L)[norm(code)];
export const signalLabel = (signal: string, code: string) => (SIGNAL_LABELS[signal] ?? { [norm(code)]: signal } as unknown as L)[norm(code)];
export const channelLabel = (channel: string, code: string) => (CHANNEL_LABELS[channel] ?? { [norm(code)]: channel } as unknown as L)[norm(code)];

export const formatPct = (value: number | null | undefined) => (value === null || value === undefined ? "—" : `%${value}`);

export const bandTone = (band: GrowthBand): "success" | "warning" | "danger" | "muted" =>
  band === "good" ? "success" : band === "mid" ? "warning" : band === "weak" ? "danger" : "muted";

/** Gerçek/ham oran birbirinden farklıysa ham değeri küçük gösterir. */
export const conversionLine = (c: GrowthReport["conversion"]) => ({
  main: formatPct(c.realPct), raw: formatPct(c.rawPct), quality: formatPct(c.qualityPct),
});

const TEXT_MEASURE = {
  off: l(
    "Ölçüm kapalı: VISITOR_BEHAVIOR_ENABLED açılana kadar hiçbir davranış verisi toplanmaz.",
    "Measurement is off: no behaviour data is collected until VISITOR_BEHAVIOR_ENABLED is enabled.",
    "Messung aus: Bis VISITOR_BEHAVIOR_ENABLED aktiviert ist, werden keine Verhaltensdaten erfasst.",
    "Mesure désactivée : aucune donnée de comportement n'est collectée tant que VISITOR_BEHAVIOR_ENABLED n'est pas activé.",
    "测量已关闭：在开启 VISITOR_BEHAVIOR_ENABLED 之前不会采集任何行为数据。",
  ),
  empty: l(
    "Çerez politikası {date} tarihinde güncellendi; önceki onaylar sıfırlandı. Analitik onayı veren ziyaretçiler görünmeye başlar. Şu an onay veren hesaplı kullanıcı: {n}; onayı yenilenmesi gereken: {m}. Anonim ziyaretçi onayı yalnız cihazda tutulur, burada sayılamaz.",
    "The cookie policy was updated on {date}; earlier consents were reset. Visitors who accept analytics will start to appear. Account users consenting now: {n}; still needing to renew: {m}. Anonymous visitor consent is stored on the device only and cannot be counted here.",
    "Die Cookie-Richtlinie wurde am {date} aktualisiert; frühere Einwilligungen wurden zurückgesetzt. Besucher, die der Analyse zustimmen, erscheinen nach und nach. Kontoinhaber mit Einwilligung: {n}; noch zu erneuern: {m}. Anonyme Einwilligungen liegen nur im Gerät und sind hier nicht zählbar.",
    "La politique de cookies a été mise à jour le {date} ; les consentements précédents ont été réinitialisés. Les visiteurs qui acceptent l'analyse apparaîtront. Comptes consentants : {n} ; à renouveler : {m}. Le consentement anonyme reste sur l'appareil et n'est pas comptable ici.",
    "Cookie 政策已于 {date} 更新，此前的同意已重置。同意分析的访客将开始出现。当前已同意的账户用户：{n}；仍需续签：{m}。匿名访客的同意仅保存在设备上，此处无法统计。",
  ),
  emptyNoDate: l(
    "Henüz kayıtlı ölçüm olayı yok. Analitik onayı veren ziyaretçiler görünmeye başlar. Şu an onay veren hesaplı kullanıcı: {n}.",
    "No measurement events recorded yet. Visitors who accept analytics will start to appear. Account users consenting now: {n}.",
    "Noch keine Messereignisse erfasst. Besucher mit Analyse-Einwilligung erscheinen nach und nach. Kontoinhaber mit Einwilligung: {n}.",
    "Aucun événement de mesure enregistré. Les visiteurs qui acceptent l'analyse apparaîtront. Comptes consentants : {n}.",
    "尚无测量事件。同意分析的访客将开始出现。当前已同意的账户用户：{n}。",
  ),
  lastEvent: l("Son olay", "Last event", "Letztes Ereignis", "Dernier événement", "最近事件"),
  noEvent: l("henüz yok", "none yet", "noch keines", "aucun pour l'instant", "暂无"),
};

export type MeasurementNotice = { kind: "off" | "empty" | "ok"; text: string; lastEventLabel: string; lastEventAt: string | null };

/** Davranış sayfasının boş/kapalı durum açıklaması. `hasData`: rapor sayfa görüntüleme/oturum içeriyor mu. */
export function measurementNotice(m: MeasurementStatus | null | undefined, enabled: boolean, hasData: boolean, code: string): MeasurementNotice {
  const g = norm(code);
  const lastEventLabel = TEXT_MEASURE.lastEvent[g];
  const lastEventAt = m?.lastEventAt ?? null;
  if (!enabled) return { kind: "off", text: TEXT_MEASURE.off[g], lastEventLabel, lastEventAt };
  if (hasData) return { kind: "ok", text: "", lastEventLabel, lastEventAt };
  const n = String(m?.accountConsentCurrent ?? 0);
  const text = m?.policyUpdatedOn
    ? TEXT_MEASURE.empty[g].replace("{date}", m.policyUpdatedOn).replace("{n}", n).replace("{m}", String(m.accountConsentNeedsRenewal ?? 0))
    : TEXT_MEASURE.emptyNoDate[g].replace("{n}", n);
  return { kind: "empty", text, lastEventLabel, lastEventAt };
}
export const noEventText = (code: string) => TEXT_MEASURE.noEvent[norm(code)];
