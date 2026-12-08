// Sunucu yükü özeti: ham load average'ı "normal / yoğun / aşırı" diline ve en çok CPU harcayanlara çevirir.
// Yalnızca mevcut resource-usage raporundan türetilir (API değişikliği yok), saf fonksiyonlardır.
import type { ResourceUsageReport } from "../api/client";

export type LoadLevel = "unknown" | "ok" | "busy" | "overloaded";
export type LoadTrend = "unknown" | "rising" | "falling" | "steady";

/** vCPU başına 1 dk yük: bunun altı rahat, üstü kuyruk birikmeye başlar. */
export const LOAD_BUSY_PER_CPU = 0.7;
export const LOAD_OVERLOADED_PER_CPU = 1.5;
/** 1 dk ile 15 dk yükü arasındaki fark bu orandan küçükse eğilim "sabit" sayılır. */
export const LOAD_TREND_BAND = 0.15;
export const TOP_CONSUMER_LIMIT = 5;

export type LoadSummary = { level: LoadLevel; perCpu: number | null; trend: LoadTrend; load1: number | null; load15: number | null };

const finite = (value: number | null | undefined): value is number => typeof value === "number" && Number.isFinite(value);

export function summarizeLoad(load: ReadonlyArray<number | null>, cpuCount: number | null): LoadSummary {
  const load1 = finite(load[0]) ? load[0] : null;
  const load15 = finite(load[2]) ? load[2] : null;
  const perCpu = load1 !== null && finite(cpuCount) && cpuCount > 0 ? load1 / cpuCount : null;
  const level: LoadLevel = perCpu === null ? "unknown" : perCpu >= LOAD_OVERLOADED_PER_CPU ? "overloaded" : perCpu >= LOAD_BUSY_PER_CPU ? "busy" : "ok";
  let trend: LoadTrend = "unknown";
  if (load1 !== null && load15 !== null && load15 > 0) {
    const change = (load1 - load15) / load15;
    trend = change > LOAD_TREND_BAND ? "rising" : change < -LOAD_TREND_BAND ? "falling" : "steady";
  }
  return { level, perCpu, trend, load1, load15 };
}

export type LoadConsumer = { name: string; kind: "project" | "platform"; cpuPercent: number; memoryMb: number | null; owner?: string };

/** Projeler ile platform containerlarını (derleme yardımcıları dahil) tek listede CPU'ya göre sıralar. */
export function topCpuConsumers(report: Pick<ResourceUsageReport, "resources" | "unmapped">, limit = TOP_CONSUMER_LIMIT): LoadConsumer[] {
  const projects: LoadConsumer[] = report.resources.flatMap((row) => {
    const cpu = row.current?.cpuPercent;
    return finite(cpu) && cpu > 0 ? [{ name: row.name, kind: "project" as const, cpuPercent: cpu, memoryMb: row.current.memoryMb ?? null, owner: row.user_email }] : [];
  });
  const platform: LoadConsumer[] = report.unmapped.flatMap((row) =>
    finite(row.cpuPercent) && row.cpuPercent > 0 ? [{ name: row.label || row.name, kind: "platform" as const, cpuPercent: row.cpuPercent, memoryMb: finite(row.memoryMb) ? row.memoryMb : null }] : [],
  );
  return [...projects, ...platform].sort((a, b) => b.cpuPercent - a.cpuPercent).slice(0, Math.max(0, limit));
}
