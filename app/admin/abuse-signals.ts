/**
 * Yönetim "Kötüye kullanım" sayfası için saf yardımcılar, 5 dilli metinler ve menü rozeti verisi.
 * API (host-api GET /admin/abuse-signals) yalnız kural kodu, seviye, etiket, proje adı ve kimlikleri döndürür.
 */

import type { AbuseLevel, AbuseClassification, AbuseStatus, AbuseSignal } from "../shared/admin-types.ts";
export type { AbuseLevel, AbuseClassification, AbuseStatus, AbuseSignal, AbuseAllowlistEntry } from "../shared/admin-types.ts";

export const ABUSE_CLASSIFICATIONS: readonly AbuseClassification[] = ["MALICIOUS_SUSPECTED", "COMPROMISE_SUSPECTED", "UNDETERMINED"];
export const ABUSE_STATUSES: readonly AbuseStatus[] = ["OPEN", "RELEASED", "DISMISSED"];

/** Karantina/engel gerektiren açık olaylar (uyarılar menü rozetine sayılmaz). */
export const isOpenQuarantine = (s: Pick<AbuseSignal, "status" | "level">) =>
  s.status === "OPEN" && (s.level === "block" || s.level === "quarantine");

export const countOpenQuarantines = (rows: readonly Pick<AbuseSignal, "status" | "level">[] | null | undefined) =>
  (rows ?? []).filter(isOpenQuarantine).length;

const LEVEL_RANK: Record<AbuseLevel, number> = { block: 0, quarantine: 1, warn: 2 };

/** Önce seviye (block > quarantine > warn), sonra yeniden eskiye. */
export function sortSignals<T extends Pick<AbuseSignal, "level" | "created_at">>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) =>
    LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || Date.parse(b.created_at) - Date.parse(a.created_at));
}

export type AbuseLang = "tr" | "en" | "de" | "fr" | "zh";
type L = Record<AbuseLang, string>;
const l = (tr: string, en: string, de: string, fr: string, zh: string): L => ({ tr, en, de, fr, zh });

export const ABUSE_NAV_LABEL = l("Kötüye kullanım", "Abuse signals", "Missbrauchssignale", "Signaux d’abus", "滥用信号");

const TEXT = {
  title: ABUSE_NAV_LABEL,
  lead: l(
    "Otomatik kurallarla yakalanan şüpheli proje ve hesap olayları. Yanlış engel varsa satırdan tek tıkla kaldırılır.",
    "Suspicious project and account events caught by automatic rules. A wrong block is lifted in one click from the row.",
    "Verdächtige Projekt- und Kontoereignisse aus automatischen Regeln. Eine Fehlsperre wird mit einem Klick in der Zeile aufgehoben.",
    "Événements suspects de projet et de compte détectés par des règles automatiques. Un blocage erroné se lève en un clic depuis la ligne.",
    "由自动规则捕获的可疑项目与账户事件。误拦截可在对应行一键解除。",
  ),
  filterOpen: l("Açık", "Open", "Offen", "Ouverts", "未处理"),
  filterReleased: l("Kaldırılan", "Released", "Aufgehoben", "Levés", "已解除"),
  filterDismissed: l("Reddedilen", "Dismissed", "Verworfen", "Rejetés", "已驳回"),
  tabSignals: l("Olaylar", "Events", "Ereignisse", "Événements", "事件"),
  tabAllowlist: l("İzin listesi", "Allowlist", "Allowlist", "Liste d’autorisation", "白名单"),
  colRule: l("Kural", "Rule", "Regel", "Règle", "规则"),
  colLevel: l("Seviye", "Level", "Stufe", "Niveau", "级别"),
  colLabel: l("Etiket", "Label", "Label", "Étiquette", "标签"),
  colProject: l("Proje", "Project", "Projekt", "Projet", "项目"),
  colTime: l("Zaman", "Time", "Zeit", "Heure", "时间"),
  colStatus: l("Durum", "Status", "Status", "Statut", "状态"),
  colActions: l("İşlem", "Actions", "Aktionen", "Actions", "操作"),
  colReason: l("Gerekçe", "Reason", "Grund", "Motif", "原因"),
  colScope: l("Kapsam", "Scope", "Geltungsbereich", "Portée", "范围"),
  none: l("Bu filtrede olay yok.", "No events for this filter.", "Keine Ereignisse für diesen Filter.", "Aucun événement pour ce filtre.", "此筛选下没有事件。"),
  noneAllow: l("İzin listesi boş.", "The allowlist is empty.", "Die Allowlist ist leer.", "La liste d’autorisation est vide.", "白名单为空。"),
  noProject: l("Proje dışı", "No project", "Kein Projekt", "Hors projet", "无项目"),
  release: l("Karantinayı kaldır", "Lift quarantine", "Quarantäne aufheben", "Lever la quarantaine", "解除隔离"),
  dismiss: l("Reddet", "Dismiss", "Verwerfen", "Rejeter", "驳回"),
  alsoAllow: l("Bu kural bu proje için bir daha tetiklenmesin (izin listesine ekle)", "Never trigger this rule again for this project (add to allowlist)", "Diese Regel für dieses Projekt nie wieder auslösen (zur Allowlist)", "Ne plus déclencher cette règle pour ce projet (ajouter à la liste)", "此规则不再对该项目触发（加入白名单）"),
  changeLabel: l("Etiketi değiştir", "Change label", "Label ändern", "Changer l’étiquette", "更改标签"),
  remove: l("Kaldır", "Remove", "Entfernen", "Retirer", "移除"),
  done: l("İşlem kaydedildi.", "Saved.", "Gespeichert.", "Enregistré.", "已保存。"),
  failed: l("İşlem başarısız oldu.", "The action failed.", "Die Aktion ist fehlgeschlagen.", "L’action a échoué.", "操作失败。"),
  confirmRemove: l("Bu izin kaydı silinsin mi?", "Remove this allowlist entry?", "Diesen Allowlist-Eintrag entfernen?", "Retirer cette entrée de la liste ?", "要移除此白名单条目吗？"),
  badgeTitle: (n: number): L => l(`${n} açık karantina`, `${n} open quarantine(s)`, `${n} offene Quarantäne(n)`, `${n} quarantaine(s) ouverte(s)`, `${n} 个未处理隔离`),
} as const;

const LEVELS: Record<AbuseLevel, L> = {
  block: l("Engel", "Block", "Sperre", "Blocage", "拦截"),
  quarantine: l("Karantina", "Quarantine", "Quarantäne", "Quarantaine", "隔离"),
  warn: l("Uyarı", "Warn", "Warnung", "Alerte", "警告"),
};
const LABELS: Record<AbuseClassification, L> = {
  MALICIOUS_SUSPECTED: l("KÖTÜ NİYET", "MALICIOUS", "BÖSWILLIG", "MALVEILLANT", "恶意"),
  COMPROMISE_SUSPECTED: l("ELE GEÇİRİLME", "COMPROMISED", "KOMPROMITTIERT", "COMPROMIS", "疑似被入侵"),
  UNDETERMINED: l("BELİRSİZ", "UNDETERMINED", "UNKLAR", "INDÉTERMINÉ", "待定"),
};
const STATUSES: Record<AbuseStatus, L> = {
  OPEN: TEXT.filterOpen, RELEASED: TEXT.filterReleased, DISMISSED: TEXT.filterDismissed,
};

const lang = (v: string): AbuseLang => (v in ABUSE_NAV_LABEL ? (v as AbuseLang) : "en");

export const abuseCopy = (code: string) => {
  const g = lang(code);
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(TEXT)) if (typeof value !== "function") out[key] = (value as L)[g];
  return {
    ...(out as Record<Exclude<keyof typeof TEXT, "badgeTitle">, string>),
    badgeTitle: (n: number) => TEXT.badgeTitle(n)[g],
    level: (v: AbuseLevel) => LEVELS[v]?.[g] ?? v,
    label: (v: AbuseClassification) => LABELS[v]?.[g] ?? v,
    status: (v: AbuseStatus) => STATUSES[v]?.[g] ?? v,
  };
};
