import type { AdoptableResource, AdoptKind } from "../api/client";

/** "Mevcut kaynakları bağla" sayfasının saf yardımcıları (Internal Workspace). */

type Localized = { tr: string; en: string; de: string; fr: string; zh: string };

export const KIND_LABEL: Record<AdoptKind, Localized> = {
  SERVICE: { tr: "Servis", en: "Service", de: "Dienst", fr: "Service", zh: "服务" },
  APPLICATION: { tr: "Uygulama", en: "Application", de: "Anwendung", fr: "Application", zh: "应用" },
};

/** Rozet metni: Coolify servis türü (n8n, glitchtip ...) varsa o, yoksa kaynak türü. */
export function typeBadge(resource: Pick<AdoptableResource, "type" | "kind">): string | Localized {
  const type = String(resource.type ?? "").trim();
  return type ? type : KIND_LABEL[resource.kind];
}

/** Coolify ham durumundan ("running:healthy") rozet tonu. */
export function resourceStatusTone(status: string): "ok" | "bad" | "neutral" {
  const [runtime, health] = String(status ?? "").trim().toLowerCase().split(":");
  if (runtime === "running") return health === "unhealthy" ? "bad" : "ok";
  if (runtime === "degraded" || runtime === "restarting") return "bad";
  return "neutral";
}

/** Bağla düğmesi yalnız kullanıcı seçiliyse ve satır meşgul değilse etkindir. */
export const canAdopt = (userId: string | undefined, busy: boolean): boolean => Boolean(userId) && !busy;

/** İsteğe bağlı görünen ad: boşsa API'ye hiç gönderilmez (kaynağın kendi adı kullanılır). */
export const displayNameOrUndefined = (value: string | undefined): string | undefined => {
  const trimmed = String(value ?? "").trim();
  return trimmed ? trimmed.slice(0, 120) : undefined;
};

export const userOptionLabel = (user: { email: string; name: string | null; surname?: string | null }): string => {
  const full = [user.name, user.surname].filter(Boolean).join(" ").trim();
  return full ? `${full} — ${user.email}` : user.email;
};

/** Yalnız http(s) bağlantıları açılabilir. */
export const safeResourceLink = (value: string | null): string | null => {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch { return null; }
};

