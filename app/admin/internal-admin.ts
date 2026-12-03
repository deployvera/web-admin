import type { InternalAccountStatus, Pm2Action, Pm2Item } from "../api/client";

/** Internal Workspace yönetim sayfalarının saf yardımcıları (geçici hesaplar, PM2). */

const DAY_MS = 86_400_000;

/** Bitişe kalan tam gün sayısı; geçmişse 0 veya negatif. */
export function daysLeft(expiresAt: string | null, now: number = Date.now()): number {
  if (!expiresAt) return Infinity;
  const end = Date.parse(expiresAt);
  if (!Number.isFinite(end)) return 0;
  return Math.ceil((end - now) / DAY_MS);
}

type Localized = { tr: string; en: string; de: string; fr: string; zh: string };

export function expiryLabel(expiresAt: string | null, now: number = Date.now()): Localized {
  if (!expiresAt) return { tr: "Süresiz", en: "No expiry", de: "Unbefristet", fr: "Sans expiration", zh: "永久" };
  const days = daysLeft(expiresAt, now);
  if (days <= 0) {
    return { tr: "süresi doldu", en: "expired", de: "abgelaufen", fr: "expiré", zh: "已过期" };
  }
  return {
    tr: `${days} gün kaldı`,
    en: days === 1 ? "1 day left" : `${days} days left`,
    de: days === 1 ? "noch 1 Tag" : `noch ${days} Tage`,
    fr: days === 1 ? "1 jour restant" : `${days} jours restants`,
    zh: `剩余 ${days} 天`,
  };
}

export function accountStatusTone(status: InternalAccountStatus): "ok" | "warn" | "neutral" {
  return status === "ACTIVE" ? "ok" : status === "EXPIRED" ? "warn" : "neutral";
}

export function pm2StatusTone(status: string): "ok" | "bad" | "neutral" {
  if (status === "online") return "ok";
  if (status === "errored") return "bad";
  return "neutral";
}

/** Windows servisi durumu: Running yeşil, Stopped nötr, geçiş durumları (…Pending) nötr. */
export function winsvcStatusTone(status: string): "ok" | "bad" | "neutral" {
  return status === "Running" ? "ok" : "neutral";
}

export const itemKind = (item: Pm2Item): "pm2" | "winsvc" => (item.kind === "winsvc" ? "winsvc" : "pm2");

export const itemKey = (item: Pm2Item): string => `${itemKind(item)}:${item.name}`;

export const itemTone = (item: Pm2Item) => (itemKind(item) === "winsvc" ? winsvcStatusTone(item.status) : pm2StatusTone(item.status));

export const itemRunning = (item: Pm2Item): boolean => (itemKind(item) === "winsvc" ? item.status === "Running" : item.status === "online");

/** Satır başına sunulan eylemler: pm2 → restart, reload, stop|start; Windows servisi → restart, stop|start (reload yok). */
export function itemActions(item: Pm2Item): Pm2Action[] {
  const toggle: Pm2Action = itemRunning(item) ? "stop" : "start";
  return itemKind(item) === "winsvc" ? ["restart", toggle] : ["restart", "reload", toggle];
}

/** Kesintiye yol açan eylemler onay ister. */
export const actionNeedsConfirm = (action: Pm2Action): boolean => action === "restart" || action === "stop";

export function formatUptime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const total = Math.floor(ms / 1000);
  const d = Math.floor(total / 86_400);
  const h = Math.floor((total % 86_400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (d > 0) return `${d}g ${h}s`;
  if (h > 0) return `${h}s ${m}dk`;
  if (m > 0) return `${m}dk`;
  return `${total}sn`;
}

export const formatMemoryMb = (bytes: number) => (Number.isFinite(bytes) ? `${Math.round(bytes / 1_048_576)}` : "—");

/** Seçilen tarihi (YYYY-MM-DD) o günün sonunda biten ISO zamanına çevirir (yerel saat). */
export function endOfDayIso(date: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const value = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59);
  return Number.isNaN(value.getTime()) ? null : value.toISOString();
}
