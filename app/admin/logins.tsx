import { useState } from "react";
import { CheckCircle2, LogIn, XCircle } from "lucide-react";
import { api, type AdminLoginEvent } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { Card, PageHeader, AsyncSection, EmptyState, RefreshButton } from "../clientarea/ui";

export default function AdminLogins() {
  const { t } = usePreferences();
  const [successOnly, setSuccessOnly] = useState(false);
  const state = useApi(() => api.adminLogins(successOnly).then((r) => r.logins), [successOnly]);
  usePolling(() => void state.refresh(), 30_000);

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("ad.logins")}
        description={t("ad.loginsLead")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />

      <div className="flex flex-wrap gap-2">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            onClick={() => setSuccessOnly(value)}
            aria-pressed={successOnly === value}
            className={`adm-btn ${successOnly === value ? "adm-btn-active" : ""}`}
          >
            {value ? t("ad.onlySuccessful") : t("ad.all")}
          </button>
        ))}
      </div>

      <AsyncSection
        state={state}
        empty={{
          when: (rows: AdminLoginEvent[]) => rows.length === 0,
          render: <EmptyState icon={<LogIn size={26} />} title={t("ad.noLogins")} description="" />,
        }}
      >
        {(rows: AdminLoginEvent[]) => (
          <Card className="overflow-hidden">
            <div className="overflow-hidden">
              <table className="w-full table-fixed [&_td]:break-words [&_th]:break-words">
                <caption className="sr-only">{t("ad.logins")}</caption>
                <thead>
                  <tr className="border-b border-panel-border">
                    {["ad.colTime", "ad.colCustomer", "ad.colIp", "ad.colUserAgent", "pa.colStatus"].map((key) => (
                      <th
                        key={key}
                        scope="col"
                        className="px-4 py-3.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted"
                      >
                        {t(key as "pa.colStatus")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-panel-border last:border-0 hover:bg-panel-hover/40">
                      <td className="px-4 py-3.5 text-xs text-panel-muted">
                        <DateText value={row.created_at} withTime />
                      </td>
                      <td className="break-all px-4 py-3.5 text-sm text-fg">{row.email}</td>
                      <td className="px-4 py-3.5 font-mono text-xs text-panel-muted">{row.ip ?? "—"}</td>
                      <td className="max-w-[260px] truncate px-4 py-3.5 text-xs text-panel-muted" title={row.user_agent ?? ""}>
                        {row.user_agent ?? "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        {row.success ? (
                          <span className="adm-pill adm-pill-ok">
                            <CheckCircle2 size={12} />
                            {t("ad.loginSuccess")}
                          </span>
                        ) : (
                          <span className="adm-pill adm-pill-bad">
                            <XCircle size={12} />
                            {row.reason ?? t("ad.loginFailed")}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </AsyncSection>
    </div>
  );
}
