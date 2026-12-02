import type { Pm2Item, Pm2Kind, Pm2Owner } from "../api/client";
import { adoptUserOptions } from "./adopt-resources";

/** /tiramisu/pm2 sahip atama yardımcıları (Internal Workspace): saf, test edilebilir. */

type Localized = { tr: string; en: string; de: string; fr: string; zh: string };
type PickerUser = Parameters<typeof adoptUserOptions>[0][number];

export const OWNER_COLUMN_LABEL: Localized = { tr: "Sahip", en: "Owner", de: "Eigentümer", fr: "Responsable", zh: "负责人" };
export const NO_OWNER_LABEL: Localized = { tr: "Sahibi yok", en: "No owner", de: "Kein Eigentümer", fr: "Aucun responsable", zh: "无负责人" };
export const OWNER_PLACEHOLDER: Localized = { tr: "Kullanıcı seçin", en: "Select a user", de: "Nutzer auswählen", fr: "Choisir un utilisateur", zh: "选择用户" };

export const BULK_LABEL: Record<Pm2Kind, Localized> = {
  pm2: { tr: "Tüm PM2 süreçlerini ata…", en: "Assign all PM2 processes…", de: "Alle PM2-Prozesse zuweisen…", fr: "Attribuer tous les processus PM2…", zh: "分配全部 PM2 进程…" },
  winsvc: { tr: "Tüm Windows servislerini ata…", en: "Assign all Windows services…", de: "Alle Windows-Dienste zuweisen…", fr: "Attribuer tous les services Windows…", zh: "分配全部 Windows 服务…" },
};

/** Seçim değeri: sahibi yoksa boş dize ("Sahibi yok"). */
export const ownerValue = (item: Pick<Pm2Item, "owner">): string => item.owner?.id ?? "";

/**
 * Satırın sahip seçeneği: ACTIVE kullanıcılar (yöneticiler "(yönetici)" etiketli). Mevcut sahip artık listede yoksa
 * (ör. askıya alınmış) seçici boş görünmesin diye adıyla eklenir.
 */
export function ownerSelectOptions(users: PickerUser[], adminSuffix: string, current: Pm2Owner | null | undefined): { id: string; label: string }[] {
  const options = adoptUserOptions(users, adminSuffix);
  if (current && !options.some((option) => option.id === current.id)) {
    options.push({ id: current.id, label: [current.name, current.email].filter(Boolean).join(" — ") || current.id });
  }
  return options;
}

/** Toplu atamada etkilenecek öğe sayısı (o makinedeki o türün tüm öğeleri). */
export const bulkItemCount = (items: Pm2Item[], kind: Pm2Kind): number =>
  items.filter((item) => (item.kind === "winsvc" ? "winsvc" : "pm2") === kind).length;

/** Toplu atama yalnız kullanıcı seçiliyken, etkilenecek öğe varken ve istek sürmüyorken etkin. */
export const canBulkAssign = (userId: string, count: number, busy: boolean): boolean => Boolean(userId) && count > 0 && !busy;

/** Bu makine ilgili türü sunuyor mu (düğme yalnız sunulan türler için görünür). */
export const hostOffersKind = (kinds: Pm2Kind[] | undefined, kind: Pm2Kind): boolean => (kinds ?? ["pm2"]).includes(kind);

export function bulkConfirmMessage(kind: Pm2Kind, count: number, userLabel: string, hostName: string): Localized {
  const what: Record<Pm2Kind, Localized> = {
    pm2: { tr: "PM2 süreci", en: "PM2 processes", de: "PM2-Prozesse", fr: "processus PM2", zh: "个 PM2 进程" },
    winsvc: { tr: "Windows servisi", en: "Windows services", de: "Windows-Dienste", fr: "services Windows", zh: "个 Windows 服务" },
  };
  const w = what[kind];
  return {
    tr: `${hostName}: ${count} ${w.tr} ${userLabel} kullanıcısına atansın mı? Mevcut sahipler değişir.`,
    en: `${hostName}: assign ${count} ${w.en} to ${userLabel}? Existing owners are replaced.`,
    de: `${hostName}: ${count} ${w.de} an ${userLabel} zuweisen? Bisherige Eigentümer werden ersetzt.`,
    fr: `${hostName} : attribuer ${count} ${w.fr} à ${userLabel} ? Les responsables actuels seront remplacés.`,
    zh: `${hostName}：将 ${count} ${w.zh} 分配给 ${userLabel}？现有负责人将被替换。`,
  };
}
