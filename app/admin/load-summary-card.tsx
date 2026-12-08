import { usePreferences } from "../i18n/context";
import { Card } from "../clientarea/ui";
import type { ResourceUsageReport } from "../api/client";
import type { TranslationKey } from "../i18n/translations";
import { summarizeLoad, topCpuConsumers, type LoadLevel, type LoadTrend } from "./load-summary";

const LEVEL_KEY: Record<LoadLevel, TranslationKey> = { ok: "ru.loadOk", busy: "ru.loadBusy", overloaded: "ru.loadOverloaded", unknown: "ru.noData" };
const LEVEL_TONE: Record<LoadLevel, string> = { ok: "text-success", busy: "text-warning", overloaded: "text-danger", unknown: "text-panel-muted" };
const TREND_KEY: Record<LoadTrend, TranslationKey> = { rising: "ru.trendRising", falling: "ru.trendFalling", steady: "ru.trendSteady", unknown: "ru.noData" };

/** "Sunucu neden yavaş?" kartı: yük seviyesi, eğilim ve en çok CPU harcayanlar. Salt okunur. */
export function LoadSummaryCard({ report }: { report: ResourceUsageReport }) {
  const { t, lang } = usePreferences();
  const summary = summarizeLoad(report.host.load, report.cpuCount);
  const consumers = topCpuConsumers(report);
  const format = (value: number | null, digits = 1) => (value === null ? t("ru.noData") : value.toLocaleString(lang, { maximumFractionDigits: digits }));
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-fg">{t("ru.loadSummary")}</h2>
        <span className={`text-sm font-semibold ${LEVEL_TONE[summary.level]}`} role="status">{t(LEVEL_KEY[summary.level])}</span>
      </div>
      <dl className="mt-4 grid gap-4 sm:grid-cols-3">
        <div><dt className="text-xs text-panel-muted">{t("ru.loadPerCpu")}</dt><dd className="mt-1 text-lg font-medium text-fg">{format(summary.perCpu, 2)}</dd></div>
        <div><dt className="text-xs text-panel-muted">{t("ru.loadTrend")}</dt><dd className="mt-1 text-lg font-medium text-fg">{t(TREND_KEY[summary.trend])}</dd></div>
        <div><dt className="text-xs text-panel-muted">{t("ru.load")} (1m / 15m)</dt><dd className="mt-1 text-lg font-medium text-fg">{format(summary.load1)} / {format(summary.load15)}</dd></div>
      </dl>
      <h3 className="mt-5 text-xs font-semibold text-panel-muted">{t("ru.topConsumers")}</h3>
      {consumers.length === 0 ? (
        <p className="mt-2 text-xs text-panel-muted">{t("ru.noData")}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {consumers.map((c) => (
            <li key={`${c.kind}-${c.name}`} className="flex flex-wrap justify-between gap-2 border-b border-panel-border pb-2 text-xs">
              <span className="min-w-0 break-all text-fg">{c.name}{c.owner ? <span className="text-panel-muted"> · {c.owner}</span> : null}</span>
              <span className="text-panel-muted">{t(c.kind === "project" ? "ru.kindProject" : "ru.kindPlatform")} · CPU {format(c.cpuPercent)}%{c.memoryMb !== null ? ` · ${format(c.memoryMb, 0)} MiB` : ""}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs leading-relaxed text-panel-muted">{t("ru.loadHint")}</p>
    </Card>
  );
}
