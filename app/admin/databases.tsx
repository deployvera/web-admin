import { AdminDatabaseLogs } from "./database-logs";
import { AdminDatabaseConnect } from "./database-connect";
import { useState } from "react";
import { Link } from "react-router";
import { Database, Search } from "lucide-react";
import { api } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { brandName } from "../lib/brand";
import { AsyncSection, Card, EmptyState, MetricCard, PageHeader, RefreshButton, StatusBadge } from "../clientarea/ui";

const copy = {
  lead: { tr: "Müşteri veritabanları, kullanılan teknolojiler ve bağlı projeler.", en: "Customer databases, technologies, and linked projects.", de: "Kundendatenbanken, Technologien und verknüpfte Projekte.", fr: "Bases clients, technologies et projets associés.", zh: "客户数据库、技术和关联项目。" },
  total: { tr: "Toplam veritabanı", en: "Total databases", de: "Datenbanken insgesamt", fr: "Total des bases", zh: "数据库总数" },
  search: { tr: "Ad, müşteri veya proje ara…", en: "Search name, customer, or project…", de: "Name, Kunde oder Projekt suchen…", fr: "Rechercher un nom, client ou projet…", zh: "搜索名称、客户或项目…" },
  source: { tr: "Kaynak / proje", en: "Source / project", de: "Quelle / Projekt", fr: "Source / projet", zh: "来源 / 项目" },
  empty: { tr: "Veritabanı bulunamadı.", en: "No databases found.", de: "Keine Datenbanken gefunden.", fr: "Aucune base trouvée.", zh: "未找到数据库。" },
  unknown: { tr: "Bilinmiyor", en: "Unknown", de: "Unbekannt", fr: "Inconnu", zh: "未知" },
  managed: { tr: "Bağımsız veritabanı", en: "Standalone database", de: "Eigenständige Datenbank", fr: "Base autonome", zh: "独立数据库" },
  connection: { tr: "Kayıtlı bağlantı", en: "Registered connection", de: "Registrierte Verbindung", fr: "Connexion enregistrée", zh: "已注册连接" },
};

const engineName = (engine: string) => ({ POSTGRESQL: "PostgreSQL", MONGODB: "MongoDB", MYSQL: "MySQL", MARIADB: "MariaDB", REDIS: "Redis" })[engine] || engine;

export default function AdminDatabases() {
  const { t, pick } = usePreferences();
  const [search, setSearch] = useState("");
  const [engine, setEngine] = useState("");
  const state = useApi(() => api.adminDatabases(), []);
  usePolling(() => void state.refresh(), 30_000);
  const needle = search.trim().toLocaleLowerCase();
  const filtered = (state.data?.databases ?? []).filter((row) => (!engine || row.engine === engine)
    && (!needle || [row.name, row.user_email, row.deployment_name, row.service_label, row.engine]
      .some((value) => String(value ?? "").toLocaleLowerCase().includes(needle))));

  return <div className="space-y-8">
    <PageHeader title={t("svc.databases")} description={pick(copy.lead)} action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />} />
    <AsyncSection state={state}>
      {(data) => <>
        {data.platformLogsAvailable && <Card className="p-5"><h2 className="text-sm font-semibold text-fg">{brandName()} · PostgreSQL</h2><AdminDatabaseLogs /></Card>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard label={pick(copy.total)} value={data.total} icon={Database} tone="blue" />
          {Object.entries(data.engines).sort((a, b) => b[1] - a[1]).map(([technology, count]) => <MetricCard key={technology} label={engineName(technology)} value={count} icon={Database} tone="cyan" />)}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-panel-muted" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={pick(copy.search)} aria-label={pick(copy.search)} className="w-full rounded-xl border border-panel-border bg-panel-card py-3 pl-10 pr-4 text-sm text-fg outline-none focus:border-accent/60" /></div>
          <select value={engine} onChange={(event) => setEngine(event.target.value)} aria-label={t("svc.databaseEngine")} className="rounded-xl border border-panel-border bg-panel-card px-4 py-3 text-sm text-fg"><option value="">{t("ad.all")}</option>{Object.keys(data.engines).sort().map((technology) => <option key={technology} value={technology}>{engineName(technology)}</option>)}</select>
        </div>
        {!filtered.length ? <EmptyState icon={<Database size={26} />} title={pick(copy.empty)} description="" /> : <Card className="overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm">
          <caption className="sr-only">{t("svc.databases")}</caption>
          <thead><tr className="border-b border-panel-border">{[t("svc.databaseName"), t("ad.colCustomer"), t("svc.databaseEngine"), pick(copy.source), t("pa.colStatus"), t("ad.colCreatedAt")].map((label) => <th key={label} scope="col" className="px-4 py-3.5 text-xs font-semibold text-panel-muted">{label}</th>)}</tr></thead>
          <tbody>{filtered.map((row) => <tr key={`${row.source}-${row.id}`} className="border-b border-panel-border last:border-0 hover:bg-panel-hover/40">
            <th scope="row" className="px-4 py-3.5 font-medium text-fg">{row.name}{row.source === "MANAGED" && <><AdminDatabaseLogs id={row.id} /><AdminDatabaseConnect id={row.id} /></>}</th>
            <td className="px-4 py-3.5"><Link to={`/tiramisu/users/${row.user_id}`} className="break-all text-panel-muted hover:text-accent">{row.user_email}</Link></td>
            <td className="px-4 py-3.5 text-panel-muted">{engineName(row.engine)}</td>
            <td className="px-4 py-3.5 text-panel-muted">{row.deployment_id ? <Link to={`/tiramisu/deployments/${row.deployment_id}`} className="hover:text-accent">{row.deployment_name}</Link> : pick(row.source === "MANAGED" ? copy.managed : copy.connection)}{row.service_label && <span className="mt-1 block text-xs">{row.service_label}</span>}</td>
            <td className="px-4 py-3.5">{row.status === "UNKNOWN" ? <span className="text-panel-muted">{pick(copy.unknown)}</span> : <StatusBadge status={row.status === "RUNNING" ? "active" : row.status} />}</td>
            <td className="px-4 py-3.5 text-xs text-panel-muted"><DateText value={row.created_at} /></td>
          </tr>)}</tbody>
        </table></div></Card>}
      </>}
    </AsyncSection>
  </div>;
}
