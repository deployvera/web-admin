import { useState } from "react";
import { AlertTriangle, MailWarning, RotateCw } from "lucide-react";
import { api, type AdminEmailsResponse } from "../api/client";
import { apiMessage } from "../api/errors";
import { useApi, usePolling } from "../api/use-api";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";
import {
  emailCopy, failureShare, kindLabel, pivotByKind, type EmailWindow,
} from "./email-delivery";

type RetryOutcome = "SENT" | "FAILED" | "SKIPPED_SUPPRESSED" | "NOT_APPLICABLE";

export default function AdminEmails() {
  const { lang } = usePreferences();
  const c = emailCopy(lang);
  const [span, setSpan] = useState<EmailWindow>("last_24h");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const state = useApi(() => api.adminEmails(), []);
  usePolling(() => void state.refresh(), 30_000);

  async function retry(id: string) {
    if (busy) return;
    setBusy(id);
    setNotice(null);
    try {
      const result = await api.adminRetryEmail(id);
      setNotice(`${c.retryDone} ${result.outcome as RetryOutcome}`);
    } catch (error) {
      const code = apiMessage(error).code;
      setNotice(code === "EMAIL_NOT_RETRYABLE" ? c.retryNotRetryable : c.retryFailed);
    } finally {
      setBusy(null);
      void state.reload();
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={c.title}
        description={c.lead}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />

      <AsyncSection state={state}>
        {(data: AdminEmailsResponse) => {
          const rows = pivotByKind(data.summary.by_kind, span);
          return (
            <>
              {data.lastHour.spike && (
                <div role="alert" className="flex items-start gap-3 rounded-xl border border-panel-border bg-panel-card p-4 text-sm text-fg">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-400" aria-hidden />
                  <span>{c.spike(data.lastHour.failed, data.lastHour.total)}</span>
                </div>
              )}

              <section aria-labelledby="email-by-kind" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="email-by-kind" className="text-sm font-semibold text-fg">{c.byKind}</h2>
                  <div className="flex flex-wrap gap-2">
                    {(["last_24h", "last_7d"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setSpan(value)}
                        aria-pressed={span === value}
                        className={`adm-btn ${span === value ? "adm-btn-active" : ""}`}
                      >
                        {value === "last_24h" ? c.window24 : c.window7}
                      </button>
                    ))}
                  </div>
                </div>
                {rows.length === 0 ? (
                  <EmptyState icon={<MailWarning size={26} />} title={c.none} description="" />
                ) : (
                  <Card className="overflow-hidden">
                    <table className="w-full table-fixed [&_td]:break-words [&_th]:break-words">
                      <caption className="sr-only">{c.byKind}</caption>
                      <thead>
                        <tr className="border-b border-panel-border">
                          {[c.colKind, c.colSent, c.colFailed, c.colSuppressed, c.colRate].map((label) => (
                            <th key={label} scope="col" className="px-4 py-3.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted">
                              {label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.kind} className="border-b border-panel-border last:border-0 hover:bg-panel-hover/40">
                            <td className="px-4 py-3.5 text-sm text-fg">{kindLabel(row.kind, lang)}</td>
                            <td className="px-4 py-3.5 text-sm tabular-nums text-fg">{row.counts.SENT ?? 0}</td>
                            <td className="px-4 py-3.5 text-sm tabular-nums">
                              <span className={(row.counts.FAILED ?? 0) > 0 ? "adm-pill adm-pill-bad" : "text-panel-muted"}>{row.counts.FAILED ?? 0}</span>
                            </td>
                            <td className="px-4 py-3.5 text-sm tabular-nums text-panel-muted">{row.counts.SKIPPED_SUPPRESSED ?? 0}</td>
                            <td className="px-4 py-3.5 text-sm tabular-nums text-panel-muted">{failureShare(row.counts)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Card>
                )}
              </section>

              <section aria-labelledby="email-failed" className="space-y-3">
                <h2 id="email-failed" className="text-sm font-semibold text-fg">{c.failedList}</h2>
                <p className="text-xs text-panel-muted">{c.retryNote} {c.privacy}</p>
                <div role="status" aria-live="polite" className="min-h-5 text-xs text-panel-muted">{notice}</div>
                {data.failed.length === 0 ? (
                  <EmptyState icon={<MailWarning size={26} />} title={c.noFailed} description="" />
                ) : (
                  <Card className="overflow-hidden">
                    <table className="w-full table-fixed [&_td]:break-words [&_th]:break-words">
                      <caption className="sr-only">{c.failedList}</caption>
                      <thead>
                        <tr className="border-b border-panel-border">
                          {[c.colKind, c.colRecipient, c.colCode, c.colAttempts, c.colLast, ""].map((label, index) => (
                            <th key={index} scope="col" className="px-4 py-3.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted">
                              {label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.failed.map((row) => (
                          <tr key={row.id} className="border-b border-panel-border last:border-0 hover:bg-panel-hover/40">
                            <td className="px-4 py-3.5 text-sm text-fg">{kindLabel(row.kind, lang)}</td>
                            <td className="px-4 py-3.5 font-mono text-xs text-panel-muted">{row.recipientHash} · {row.recipientDomain}</td>
                            <td className="px-4 py-3.5 font-mono text-xs text-panel-muted">{row.errorCode ?? "—"}</td>
                            <td className="px-4 py-3.5 text-sm tabular-nums text-panel-muted">{row.attempts}</td>
                            <td className="px-4 py-3.5 text-xs text-panel-muted"><DateText value={row.lastAttemptAt} withTime /></td>
                            <td className="px-4 py-3.5 text-right">
                              {row.retryable ? (
                                <button
                                  type="button"
                                  className="adm-btn"
                                  disabled={busy !== null}
                                  onClick={() => void retry(row.id)}
                                >
                                  <RotateCw size={14} aria-hidden />
                                  {busy === row.id ? c.retrying : c.retry}
                                </button>
                              ) : (
                                <span className="text-xs text-panel-muted">{c.notRetryable}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Card>
                )}
              </section>
            </>
          );
        }}
      </AsyncSection>
    </div>
  );
}
