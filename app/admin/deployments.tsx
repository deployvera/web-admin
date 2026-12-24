import { useMemo, useState } from "react";
import { ChevronRight, Copy, Check, ExternalLink, Rocket, Search, ShieldAlert } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { api, type AdminDeployment } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { DateText, TimeAgo } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { Card, PageHeader, AsyncSection, EmptyState, RefreshButton } from "../clientarea/ui";
import { DeployStatus, isTransitional } from "../clientarea/deployments/status";
import { safeExternalUrl } from "../lib/safe-external-url";

type Filter = "all" | "live" | "failed" | "stopped" | "progress";

const FILTERS = new Set<Filter>(["all", "live", "failed", "stopped", "progress"]);

function filterFrom(value: string | null): Filter {
  return value && FILTERS.has(value as Filter) ? (value as Filter) : "all";
}

function humanizeErrorCode(code: string | null | undefined): string {
  if (!code) return "";
  const upper = String(code).toUpperCase();
  if (upper.includes("REMOTE_AGENT_COMMAND")) return "Güvenlik engeli: Uzak komut / proxy çalıştırma girişimi";
  if (upper.includes("XRAY") || upper.includes("V2RAY") || upper.includes("SING_BOX") || upper.includes("PROXY")) {
    return "Güvenlik engeli: Tünel / proxy yazılımı tespit edildi";
  }
  if (upper.includes("RISK")) return "Güvenlik politikası nedeniyle durduruldu";
  return code;
}

const copy = {
  failed: { tr: "Başarısız", en: "Failed", de: "Fehlgeschlagen", fr: "Échec", zh: "失败" },
  stopped: { tr: "Durduruldu", en: "Stopped", de: "Gestoppt", fr: "Arrêté", zh: "已停止" },
  progress: { tr: "İşlem sürüyor", en: "In progress", de: "Läuft", fr: "En cours", zh: "进行中" },
  search: {
    tr: "Proje, hizmet no, müşteri, depo, domain veya hata ara…",
    en: "Search project, service ID, customer, repository, domain, or error…",
    de: "Projekt, Service-ID, Kunde, Repository, Domain oder Fehler suchen…",
    fr: "Rechercher un projet, numéro de service, client, dépôt, domaine ou erreur…",
    zh: "搜索项目、服务编号、客户、仓库、域名或错误…",
  },
  detail: { tr: "Dağıtım detayına git", en: "Open deployment details", de: "Details öffnen", fr: "Ouvrir les détails", zh: "查看详情" },
  noMatch: { tr: "Bu filtreye uygun dağıtım bulunamadı.", en: "No deployments match this filter.", de: "Keine Treffer.", fr: "Aucun résultat.", zh: "无匹配项。" },
};

export default function AdminDeployments() {
  const { t, pick } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = filterFrom(searchParams.get("status"));
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const state = useApi(() => api.adminDeployments().then((result) => result.deployments), []);
  const busy = (state.data ?? []).some((deployment) => isTransitional(deployment.status));
  usePolling(() => void state.refresh(), busy ? 8000 : 30000);

  const counts = useMemo(() => {
    const rows = state.data ?? [];
    return {
      all: rows.length,
      live: rows.filter((r) => r.status === "LIVE").length,
      failed: rows.filter((r) => r.status === "FAILED").length,
      stopped: rows.filter((r) => r.status === "STOPPED").length,
      progress: rows.filter((r) => isTransitional(r.status)).length,
    };
  }, [state.data]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    return (state.data ?? []).filter((row) => {
      if (filter === "failed" && row.status !== "FAILED") return false;
      if (filter === "live" && row.status !== "LIVE") return false;
      if (filter === "stopped" && row.status !== "STOPPED") return false;
      if (filter === "progress" && !isTransitional(row.status)) return false;
      return !needle || [row.name, row.service_id, `DV-${row.service_id.slice(0, 8)}`, row.user_email, row.repo_url, row.domain, row.last_error]
        .some((value) => String(value ?? "").toLocaleLowerCase().includes(needle));
    });
  }, [state.data, filter, search]);

  const setFilter = (next: Filter) => {
    const params = new URLSearchParams(searchParams);
    if (next === "all") params.delete("status");
    else params.set("status", next);
    setSearchParams(params, { preventScrollReset: true });
  };

  const copyUuid = (uuid: string) => {
    void navigator.clipboard?.writeText(uuid);
    setCopiedId(uuid);
    setTimeout(() => setCopiedId((prev) => (prev === uuid ? null : prev)), 1500);
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t("ad.deployments")} description={t("ad.deploymentsLead")} action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />} />

      <div className="space-y-3">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-panel-muted" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={pick(copy.search)}
            aria-label={pick(copy.search)}
            className="w-full rounded-xl border border-panel-border bg-panel-card py-2.5 pl-10 pr-4 text-sm text-fg outline-none placeholder:text-fg-subtle focus:border-accent/60"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {([
            ["all", t("ad.all"), counts.all],
            ["live", t("ad.onlyLive"), counts.live],
            ["failed", pick(copy.failed), counts.failed],
            ["stopped", pick(copy.stopped), counts.stopped],
            ["progress", pick(copy.progress), counts.progress],
          ] as const).map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`adm-btn inline-flex items-center gap-1.5 ${filter === value ? "adm-btn-active" : ""}`}
            >
              <span>{label}</span>
              <span className="rounded bg-elev px-1.5 py-0.5 font-mono text-[10px] text-panel-muted">{count}</span>
            </button>
          ))}
        </div>
      </div>

      <AsyncSection state={state} empty={{ when: (rows: AdminDeployment[]) => rows.length === 0, render: <EmptyState icon={<Rocket size={26} />} title={t("ad.noDeployments")} description="" /> }}>
        {() => !filtered.length ? (
          <Card className="p-10 text-center text-sm text-panel-muted">{pick(copy.noMatch)}</Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] table-fixed text-sm">
                <caption className="sr-only">{t("ad.deployments")}</caption>
                <colgroup>
                  <col className="w-[30%]" />
                  <col className="w-[21%]" />
                  <col className="w-[20%]" />
                  <col className="w-[12%]" />
                  <col className="w-[17%]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-panel-border text-left text-[11px] font-semibold uppercase tracking-[0.1em] text-panel-muted">
                    <th scope="col" className="px-4 py-3">{t("ad.colApp")} · {t("dp.domainLabel")}</th>
                    <th scope="col" className="px-4 py-3">{t("ad.colCustomer")}</th>
                    <th scope="col" className="px-4 py-3">{t("ad.colRepo")}</th>
                    <th scope="col" className="px-4 py-3">{t("dp.lastDeploy")}</th>
                    <th scope="col" className="px-4 py-3 text-right">{t("pa.colStatus")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => {
                    const site = row.custom_domain
                      ? safeExternalUrl(row.custom_domain, true)
                      : safeExternalUrl(row.domain);
                    const friendlyError = humanizeErrorCode(row.last_error);

                    return (
                      <tr key={row.id} className={`border-b border-panel-border last:border-0 hover:bg-panel-hover/40 ${row.status === "FAILED" ? "bg-danger/[0.025]" : ""}`}>
                        <th scope="row" className="px-4 py-3 text-left align-top font-normal">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link to={`/tiramisu/deployments/${row.id}`} className="truncate font-medium text-fg hover:text-accent">
                              {row.name}
                            </Link>
                            <span className="rounded bg-elev px-1.5 py-0.5 font-mono text-[10px] text-panel-muted">{row.plan_id}</span>
                          </div>
                          {site && (
                            <a href={site} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-xs text-panel-muted hover:text-accent" title={site}>
                              <span className="truncate">{site.replace(/^https?:\/\//, "")}</span>
                              <ExternalLink size={11} className="shrink-0 opacity-60" />
                            </a>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-fg-subtle">
                            <span className="font-mono">DV-{row.service_id.slice(0, 8).toUpperCase()}</span>
                            <button
                              type="button"
                              onClick={() => copyUuid(row.service_id)}
                              title={`Hizmet UUID kopyala: ${row.service_id}`}
                              className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[10px] hover:bg-elev hover:text-fg"
                            >
                              {copiedId === row.service_id ? <Check size={10} className="text-success" /> : <Copy size={10} />}
                              <span>UUID</span>
                            </button>
                          </div>
                        </th>
                        <td className="px-4 py-3 align-top text-xs">
                          <Link to={`/tiramisu/users/${row.user_id}`} className="block truncate font-medium text-fg hover:text-accent" title={row.user_email}>
                            {row.user_email}
                          </Link>
                        </td>
                        <td className="px-4 py-3 align-top text-xs">
                          <span className="block truncate font-mono text-panel-muted" title={row.repo_url ?? undefined}>
                            {row.repo_url?.replace(/^https:\/\/[^/]+\//, "") ?? "—"}
                          </span>
                          <span className="mt-0.5 block truncate font-mono text-[11px] text-fg-subtle">{row.branch || "—"}</span>
                        </td>
                        <td className="px-4 py-3 align-top text-xs text-panel-muted">
                          <div>{row.last_deployed_at ? <TimeAgo value={row.last_deployed_at} /> : "—"}</div>
                          <div className="mt-0.5 text-[11px] text-fg-subtle"><DateText value={row.created_at} /></div>
                        </td>
                        <td className="px-4 py-3 align-top text-right">
                          <div className="flex items-start justify-end gap-2">
                            <div className="min-w-0 text-right">
                              <DeployStatus status={row.status} lastError={row.last_error} />
                              {friendlyError && (
                                <span className="mt-1 inline-flex max-w-[190px] items-center justify-end gap-1 truncate text-[11px] text-danger" title={`${friendlyError}${friendlyError !== row.last_error ? ` (${row.last_error})` : ""}`}>
                                  <ShieldAlert size={11} className="shrink-0" />
                                  <span className="truncate">{friendlyError}</span>
                                </span>
                              )}
                            </div>
                            <Link
                              to={`/tiramisu/deployments/${row.id}`}
                              aria-label={pick(copy.detail)}
                              title={pick(copy.detail)}
                              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-panel-border text-fg transition-colors hover:border-accent/50 hover:text-accent"
                            >
                              <ChevronRight size={14} />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </AsyncSection>
    </div>
  );
}
