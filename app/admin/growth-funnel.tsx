import { Filter } from "lucide-react";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card } from "../clientarea/ui";
import {
  bandTone, channelLabel, conversionLine, formatPct, funnelLabel, growthCopy, reasonLabel, signalLabel,
  type GrowthReport,
} from "./growth-report";

type State = Parameters<typeof AsyncSection<GrowthReport>>[0]["state"];

const TONE_CLASS = { success: "text-success", warning: "text-warning", danger: "text-danger", muted: "text-panel-muted" } as const;
const n = (value: number | null | undefined) => (value ?? 0).toLocaleString("tr-TR");

/** Ham/gerçek ziyaretçi IP, dönüşüm, kayıt kalitesi, büyüme hunisi ve kaynak tablosu. Veri: GET /admin/analytics/growth. */
export function GrowthSection({ state }: { state: State }) {
  const { lang } = usePreferences();
  const c = growthCopy(lang);
  return (
    <section className="space-y-4" aria-labelledby="growth-title">
      <div>
        <h2 id="growth-title" className="flex items-center gap-2 text-base font-semibold text-fg">
          <Filter size={17} className="text-accent" /> {c.title}
        </h2>
        <p className="mt-0.5 text-xs text-panel-muted">{c.lead}</p>
      </div>
      <AsyncSection state={state}>
        {(r: GrowthReport) => {
          const conv = conversionLine(r.conversion);
          const v = r.visitors;
          return (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-4">
                  <p className="text-xs text-panel-muted">{c.realIps}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums text-fg" data-testid="real-ips">{n(v.estimatedRealIps)}</p>
                  <p className="mt-1 text-[11px] text-panel-muted">{c.rawIps}: {n(v.rawUniqueIps)}</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-panel-muted">{c.excluded}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums text-warning">{n(v.excludedIps)}</p>
                  <p className="mt-1 text-[11px] text-panel-muted">
                    {c.topSignals}: {v.signals.slice(0, 2).map((s) => `${signalLabel(s.code, lang)} (${n(s.ips)})`).join(" · ") || "—"}
                  </p>
                </Card>
                <Card className="p-4" title={c.conversionHint}>
                  <p className="text-xs text-panel-muted">{c.conversionTitle}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums text-success" data-testid="real-conversion">
                    {conv.main} <span className="text-xs font-normal text-panel-muted">({c.rawRate} {conv.raw})</span>
                  </p>
                  <p className="mt-1 text-[11px] text-panel-muted">{c.conversionHint}</p>
                  <p className="mt-1 text-[11px] text-panel-muted">{c.qualityRate}: {conv.quality}</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-panel-muted">{c.signupsTitle} ({r.days} {c.days})</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums text-fg">
                    {n(r.signups.quality)} <span className="text-sm font-normal text-panel-muted">/ {n(r.signups.total)}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-panel-muted">{c.qualitySignups} · {c.flaggedSignups}: {n(r.signups.flagged)}</p>
                </Card>
              </div>

              <div className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
                <Card className="p-4">
                  <h3 className="text-sm font-semibold text-fg">{c.funnelTitle}</h3>
                  <ol className="mt-3 space-y-3">
                    {r.funnel.map((step) => {
                      const top = Math.max(r.funnel[0].count, 1);
                      const width = Math.min(100, (step.count / top) * 100);
                      return (
                        <li key={step.key} data-funnel-step={step.key}>
                          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                            <span className="text-fg">{funnelLabel(step.key, lang)}</span>
                            <span className="tabular-nums text-panel-muted">
                              <strong className="text-fg">{n(step.count)}</strong>
                              {step.baseKey && (
                                <> · {formatPct(step.ratePct)} {c.ofBase} {funnelLabel(step.baseKey, lang).toLowerCase()}</>
                              )}
                              {step.band && (
                                <> · <span className={TONE_CLASS[bandTone(step.band)]}>{c[`band_${step.band}` as "band_good"]}</span>{step.benchmark ? ` (${c.benchmark} %${step.benchmark})` : ""}</>
                              )}
                            </span>
                          </div>
                          <div className="mt-1 h-2 rounded bg-panel-hover"><div className="h-2 rounded bg-accent" style={{ width: `${Math.max(step.count > 0 ? 2 : 0, width)}%` }} /></div>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="mt-3 text-[11px] leading-relaxed text-panel-muted">{c.funnelNote}</p>
                </Card>

                <Card className="p-4">
                  <h3 className="text-sm font-semibold text-fg">{c.reasons}</h3>
                  {r.signups.reasons.length === 0 ? (
                    <p className="mt-3 text-xs text-panel-muted">{c.noData}</p>
                  ) : (
                    <ul className="mt-3 space-y-1.5 text-sm">
                      {r.signups.reasons.map((row) => (
                        <li key={row.code} className="flex justify-between gap-3"><span>{reasonLabel(row.code, lang)}</span><span className="tabular-nums text-fg">{n(row.users)}</span></li>
                      ))}
                    </ul>
                  )}
                  {r.signups.topFlaggedDomains.length > 0 && (
                    <>
                      <h4 className="mt-4 text-xs font-semibold text-panel-muted">{c.topDomains}</h4>
                      <p className="mt-1 break-words font-mono text-[11px] text-panel-muted">
                        {r.signups.topFlaggedDomains.map((d) => `${d.domain} (${d.users})`).join(" · ")}
                      </p>
                    </>
                  )}
                </Card>
              </div>

              <Card className="overflow-hidden">
                <div className="border-b border-panel-border px-4 py-3">
                  <h3 className="text-sm font-semibold text-fg">{c.channelsTitle}</h3>
                  <p className="text-xs text-panel-muted">{c.channelsNote}</p>
                </div>
                {r.channels.length === 0 ? (
                  <p className="p-4 text-xs text-panel-muted">{c.noData}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                          <th className="px-4 py-2.5">{c.colChannel}</th>
                          <th className="px-4 py-2.5 text-right">{c.colSignups}</th>
                          <th className="px-4 py-2.5 text-right">{c.colQuality}</th>
                          <th className="px-4 py-2.5 text-right">{c.colActivated}</th>
                          <th className="px-4 py-2.5 text-right">{c.colPaid}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.channels.map((row) => (
                          <tr key={row.channel} className="border-b border-panel-border last:border-0">
                            <td className="px-4 py-2.5">{channelLabel(row.channel, lang)}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{n(row.signups)}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{n(row.quality)}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{n(row.activated)}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{n(row.paid)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          );
        }}
      </AsyncSection>
    </section>
  );
}
