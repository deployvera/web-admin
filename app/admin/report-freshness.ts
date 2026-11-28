// Ağır yönetici raporları API'de önbellekten gelir (host-api report-cache): 5 dakikadan eski değer anında döner
// ve yenisi arka planda hesaplanır (yanıtta refreshing: true). Bu modül, ekrandaki verinin yaşını ve
// yenisi hazır olana dek ne sıklıkla yoklanacağını belirler.
import type { Language } from "../i18n/config";

export type ReportFreshness = { generatedAt?: string; refreshing?: boolean };

/** Yenisi hazırlanırken yoklama aralığı; sorgu ~30 sn sürdüğü için 2-3 yoklamada sonuçlanır. */
export const REFRESH_RECHECK_MS = 15_000;
/** Yenileme sürekli hata verirse kısa aralıklı yoklama sonsuza dek sürmesin (12 × 15 sn = 3 dk). */
export const MAX_REFRESH_RECHECKS = 12;

/** 30-60 sn'de bir yoklanan sayfalarda not ancak bu yaştan sonra gösterilir (olağan gecikme 1-2 dk). */
export const POLLED_PAGE_NOTE_MIN_AGE_MINUTES = 3;

const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;

const COPY: Record<Language, { minutes: (n: number) => string; hours: (n: number) => string; refreshing: string }> = {
  tr: {
    minutes: (n) => `Veri ${n} dk önce hazırlandı.`,
    hours: (n) => `Veri ${n} sa önce hazırlandı.`,
    refreshing: "Yenisi hazırlanıyor; hazır olunca kendiliğinden güncellenir.",
  },
  en: {
    minutes: (n) => `Data prepared ${n} min ago.`,
    hours: (n) => `Data prepared ${n} h ago.`,
    refreshing: "A newer report is being prepared and will appear on its own.",
  },
  de: {
    minutes: (n) => `Daten vor ${n} Min. erstellt.`,
    hours: (n) => `Daten vor ${n} Std. erstellt.`,
    refreshing: "Ein neuerer Bericht wird erstellt und erscheint automatisch.",
  },
  fr: {
    minutes: (n) => `Données préparées il y a ${n} min.`,
    hours: (n) => `Données préparées il y a ${n} h.`,
    refreshing: "Un rapport plus récent est en préparation et s'affichera automatiquement.",
  },
  zh: {
    minutes: (n) => `数据于 ${n} 分钟前生成。`,
    hours: (n) => `数据于 ${n} 小时前生成。`,
    refreshing: "正在生成更新的报告，完成后会自动显示。",
  },
};

export function reportAgeMinutes(generatedAt: string | undefined, nowMs: number): number | null {
  if (!generatedAt) return null;
  const at = Date.parse(generatedAt);
  if (!Number.isFinite(at)) return null;
  return Math.max(0, Math.floor((nowMs - at) / MINUTE_MS));
}

/**
 * Verinin yaşını anlatan satır; `minAgeMinutes` altındaki veri için null döner (gürültü yapmaz).
 * Kısa aralıkla yoklanan sayfalar eşiği yükseltir: 1-2 dakikalık olağan gecikme not gerektirmez.
 */
export function freshnessNote(
  freshness: ReportFreshness,
  nowMs: number,
  lang: string,
  { minAgeMinutes = 1 }: { minAgeMinutes?: number } = {},
): string | null {
  const age = reportAgeMinutes(freshness.generatedAt, nowMs);
  if (age === null) return null;
  if (age < minAgeMinutes) return null;
  const copy = COPY[lang as Language] ?? COPY.en;
  const ageText = age < MINUTES_PER_HOUR ? copy.minutes(age) : copy.hours(Math.floor(age / MINUTES_PER_HOUR));
  return freshness.refreshing ? `${ageText} ${copy.refreshing}` : ageText;
}

export function shouldRecheck(refreshing: boolean | undefined, rechecksDone: number): boolean {
  return refreshing === true && rechecksDone < MAX_REFRESH_RECHECKS;
}
