import { useState } from "react";
import { ShieldAlert, Trash2, Undo2, XCircle } from "lucide-react";
import { api } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";
import {
  ABUSE_CLASSIFICATIONS, ABUSE_STATUSES, abuseCopy, sortSignals,
  type AbuseClassification, type AbuseSignal, type AbuseStatus,
} from "./abuse-signals";

const TH = "px-4 py-3.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted";

export default function AdminAbuseSignals() {
  const { lang } = usePreferences();
  const c = abuseCopy(lang);
  const [tab, setTab] = useState<"signals" | "allowlist">("signals");
  const [status, setStatus] = useState<AbuseStatus>("OPEN");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [alsoAllow, setAlsoAllow] = useState<Record<string, boolean>>({});
  const signals = useApi(() => api.adminAbuseSignals(status).then((r) => r.signals), [status]);
  const allowlist = useApi(() => api.adminAbuseAllowlist().then((r) => r.allowlist), []);
  usePolling(() => void signals.refresh(), 30_000);

  async function run(id: string, job: () => Promise<unknown>, reloadAllow = false) {
    if (busy) return;
    setBusy(id);
    setNotice(null);
    try {
      await job();
      setNotice(c.done);
    } catch {
      setNotice(c.failed);
    } finally {
      setBusy(null);
      void signals.reload();
      if (reloadAllow) void allowlist.reload();
    }
  }

  const resolve = (row: AbuseSignal, action: "RELEASE" | "DISMISS") =>
    run(row.id, () => api.adminResolveAbuseSignal(row.id, action, alsoAllow[row.id] === true), true);

  return (
    <div className="space-y-8">
      <PageHeader
        title={c.title}
        description={c.lead}
        action={<RefreshButton onRefresh={signals.reload} lastLoadedAt={signals.lastLoadedAt} />}
      />

      <div className="flex flex-wrap gap-2" role="tablist">
        {(["signals", "allowlist"] as const).map((value) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value}
            className={`adm-btn ${tab === value ? "adm-btn-active" : ""}`} onClick={() => setTab(value)}>
            {value === "signals" ? c.tabSignals : c.tabAllowlist}
          </button>
        ))}
      </div>
      <div role="status" aria-live="polite" className="min-h-5 text-xs text-panel-muted">{notice}</div>

      {tab === "signals" && (
        <section className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {ABUSE_STATUSES.map((value) => (
              <button key={value} type="button" aria-pressed={status === value}
                className={`adm-btn ${status === value ? "adm-btn-active" : ""}`} onClick={() => setStatus(value)}>
                {c.status(value)}
              </button>
            ))}
          </div>
          <AsyncSection state={signals}>
            {(rows: AbuseSignal[]) => rows.length === 0 ? (
              <EmptyState icon={<ShieldAlert size={26} />} title={c.none} description="" />
            ) : (
              <Card className="overflow-x-auto">
                <table className="w-full min-w-[860px] table-fixed [&_td]:break-words [&_th]:break-words">
                  <caption className="sr-only">{c.title}</caption>
                  <thead>
                    <tr className="border-b border-panel-border">
                      {[c.colRule, c.colLevel, c.colLabel, c.colProject, c.colTime, c.colStatus, c.colActions].map((label) => (
                        <th key={label} scope="col" className={TH}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sortSignals(rows).map((row) => (
                      <tr key={row.id} className="border-b border-panel-border align-top last:border-0 hover:bg-panel-hover/40">
                        <td className="px-4 py-3.5 font-mono text-xs text-fg">{row.rule_code}</td>
                        <td className="px-4 py-3.5 text-sm">
                          <span className={row.level === "warn" ? "adm-pill" : "adm-pill adm-pill-bad"}>{c.level(row.level)}</span>
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            aria-label={c.changeLabel}
                            className="adm-btn max-w-full"
                            value={row.classification}
                            disabled={busy !== null}
                            onChange={(event) => void run(row.id, () => api.adminClassifyAbuseSignal(row.id, event.target.value))}
                          >
                            {ABUSE_CLASSIFICATIONS.map((value: AbuseClassification) => (
                              <option key={value} value={value}>{c.label(value)}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-fg">{row.deployment_name ?? c.noProject}</td>
                        <td className="px-4 py-3.5 text-xs text-panel-muted"><DateText value={row.created_at} withTime /></td>
                        <td className="px-4 py-3.5 text-sm text-panel-muted">{c.status(row.status)}</td>
                        <td className="px-4 py-3.5">
                          {row.status === "OPEN" ? (
                            <div className="space-y-2">
                              <div className="flex flex-wrap gap-2">
                                <button type="button" className="adm-btn adm-btn-active" disabled={busy !== null} onClick={() => void resolve(row, "RELEASE")}>
                                  <Undo2 size={14} aria-hidden /> {c.release}
                                </button>
                                <button type="button" className="adm-btn" disabled={busy !== null} onClick={() => void resolve(row, "DISMISS")}>
                                  <XCircle size={14} aria-hidden /> {c.dismiss}
                                </button>
                              </div>
                              <label className="flex items-start gap-2 text-xs text-panel-muted">
                                <input type="checkbox" className="mt-0.5" checked={alsoAllow[row.id] === true}
                                  onChange={(event) => setAlsoAllow((prev) => ({ ...prev, [row.id]: event.target.checked }))} />
                                <span>{c.alsoAllow}</span>
                              </label>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </AsyncSection>
        </section>
      )}

      {tab === "allowlist" && (
        <section className="space-y-3">
          <AsyncSection state={allowlist}>
            {(rows) => rows.length === 0 ? (
              <EmptyState icon={<ShieldAlert size={26} />} title={c.noneAllow} description="" />
            ) : (
              <Card className="overflow-x-auto">
                <table className="w-full min-w-[640px] table-fixed [&_td]:break-words [&_th]:break-words">
                  <caption className="sr-only">{c.tabAllowlist}</caption>
                  <thead>
                    <tr className="border-b border-panel-border">
                      {[c.colRule, c.colScope, c.colReason, c.colTime, ""].map((label, index) => (
                        <th key={index} scope="col" className={TH}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id} className="border-b border-panel-border last:border-0 hover:bg-panel-hover/40">
                        <td className="px-4 py-3.5 font-mono text-xs text-fg">{row.rule_code}</td>
                        <td className="px-4 py-3.5 font-mono text-xs text-panel-muted">
                          {(row.deployment_id ?? row.user_id ?? "").slice(0, 8)}
                        </td>
                        <td className="px-4 py-3.5 text-sm text-panel-muted">{row.reason ?? "—"}</td>
                        <td className="px-4 py-3.5 text-xs text-panel-muted"><DateText value={row.created_at} withTime /></td>
                        <td className="px-4 py-3.5 text-right">
                          <button type="button" className="adm-btn" disabled={busy !== null}
                            onClick={() => { if (window.confirm(c.confirmRemove)) void run(row.id, () => api.adminRemoveAbuseAllowlist(row.id), true); }}>
                            <Trash2 size={14} aria-hidden /> {c.remove}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </AsyncSection>
        </section>
      )}
    </div>
  );
}
