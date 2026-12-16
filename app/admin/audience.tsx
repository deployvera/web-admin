import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Activity, Globe2, Languages, MapPin, Network, Radio, Share2, Users } from "lucide-react";
import { api, type AdminAudienceReport } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton, StatusBadge } from "../clientarea/ui";
import { AudienceWorldMap, countryFlag, languageBadgeInfo, SourceBadge } from "./audience-map";
import { ProjectGeoMap } from "./project-geo-map";
import { otherPagesNote, pageGroupLabel, visitorPathsView } from "./audience-pages";
import { GrowthSection } from "./growth-funnel";
import { conversionLine, growthCopy } from "./growth-report";
import { REFRESH_RECHECK_MS, shouldRecheck, type ReportFreshness } from "./report-freshness";
import { ReportFreshnessNote } from "./report-freshness-note";

// Ekran tek uzun sayfa yerine konuya göre sekmelere ayrıldı; seçili sekme ?tab= ile paylaşılabilir.
const AUDIENCE_TABS = ["overview", "visitors", "sources", "geography", "traffic"] as const;
type AudienceTab = (typeof AUDIENCE_TABS)[number];
const audienceTab = (value: string | null): AudienceTab => (AUDIENCE_TABS as readonly string[]).includes(value ?? "") ? (value as AudienceTab) : "overview";
const TAB_LABELS: Record<AudienceTab, { tr: string; en: string; de: string; fr: string; zh: string }> = {
  overview: { tr: "Özet", en: "Overview", de: "Übersicht", fr: "Vue d'ensemble", zh: "概览" },
  visitors: { tr: "Kayıtsız ziyaretçiler", en: "Anonymous visitors", de: "Anonyme Besucher", fr: "Visiteurs anonymes", zh: "未注册访客" },
  sources: { tr: "Kaynaklar ve kayıtlar", en: "Sources & signups", de: "Quellen & Anmeldungen", fr: "Sources et inscriptions", zh: "来源与注册" },
  geography: { tr: "Coğrafya ve dil", en: "Geography & language", de: "Geografie & Sprache", fr: "Géographie et langue", zh: "地域与语言" },
  traffic: { tr: "Proje trafiği ve API", en: "Project traffic & API", de: "Projekt-Traffic & API", fr: "Trafic projets et API", zh: "项目流量与 API" },
};
const NO_VISITOR_DATA = { tr: "Henüz kayıtsız ziyaretçi verisi yok", en: "No anonymous visitor data yet", de: "Noch keine Daten zu anonymen Besuchern", fr: "Pas encore de données sur les visiteurs anonymes", zh: "暂无未注册访客数据" };

export default function AdminAudience() {
  const { pick, lang } = usePreferences();
  const [days, setDays] = useState<7 | 14 | 30 | 90>(30);
  const [expandedProject, setExpandedProject] = useState<string | null>(null);
  const [rechecks, setRechecks] = useState(0);
  const [params, setParams] = useSearchParams();
  const tab = audienceTab(params.get("tab"));
  const selectTab = (key: AudienceTab) => {
    const next = new URLSearchParams(params);
    if (key === "overview") next.delete("tab"); else next.set("tab", key);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  // Rapor ve tazelik bilgisi aynı yanıttan okunur: gün değiştirilirken geç gelen eski yanıt ekrandaki notu bozamaz.
  const audienceResult = useApi(() => api.adminAudience(days), [days]);
  const growthResult = useApi(() => api.adminGrowth(days), [days]);
  const state = {
    data: audienceResult.data?.report,
    loading: audienceResult.loading,
    error: audienceResult.error,
    lastLoadedAt: audienceResult.lastLoadedAt,
    reload: audienceResult.reload,
    refresh: audienceResult.refresh,
  };
  const growth = {
    data: growthResult.data?.report,
    loading: growthResult.loading,
    error: growthResult.error,
    reload: growthResult.reload,
    refresh: growthResult.refresh,
  };
  const freshness: ReportFreshness = {
    generatedAt: audienceResult.data?.generatedAt,
    refreshing: audienceResult.data?.refreshing,
  };
  // Raporlar API'de 5 dk önbellekte (host-api report-cache); daha sık yoklamak yalnız aynı veriyi indirir.
  usePolling(() => { void state.refresh(); void growth.refresh(); }, 5 * 60_000);
  // API eski veriyi anında döndürüp yenisini arka planda hesaplıyorsa, hazır olana dek kısa aralıkla yokla.
  const refreshPending = freshness.refreshing === true || growthResult.data?.refreshing === true;
  useEffect(() => { setRechecks(0); }, [days, refreshPending]);
  usePolling(() => {
    setRechecks((count) => count + 1);
    void state.refresh();
    void growth.refresh();
  }, REFRESH_RECHECK_MS, shouldRecheck(refreshPending, rechecks));

  const title = pick({
    tr: "Ziyaretçi coğrafyası, kaynak ve trafik",
    en: "Audience geography, sources & traffic",
    de: "Besucherherkunft, Quellen & Traffic",
    fr: "Géographie, sources et trafic",
    zh: "访客地域、来源与流量",
  });
  const description = pick({
    tr: "Kayıtların ve API isteklerinin hangi ülke, şehir, IP ve yönlendiren kaynaktan geldiğini gösterir.",
    en: "Track countries, cities, IPs, and acquisition sources across registrations and live traffic.",
    de: "Zeigt Länder, Städte, IP-Adressen und Herkunftsquellen für Registrierungen und Anfragen.",
    fr: "Suivez les pays, villes, adresses IP et sources d'acquisition des inscriptions et requêtes.",
    zh: "查看注册和实时请求来自的国家、城市、IP 和推荐来源。",
  });

  return (
    <div className="space-y-8">
      <PageHeader
        title={title}
        description={description}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />

      <div className="flex flex-wrap gap-2">
        {([7, 14, 30, 90] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setDays(value)}
            aria-pressed={days === value}
            className={`adm-btn ${days === value ? "adm-btn-active" : ""}`}
          >
            {value} gün
          </button>
        ))}
        <ReportFreshnessNote freshness={freshness} className="basis-full sm:ml-2 sm:basis-auto sm:self-center" />
      </div>

      <AsyncSection state={state}>
        {(report: AdminAudienceReport) => {
          const s = report.summary;
          return (
            <div className="space-y-9">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-5">
                  <Users size={18} className="text-accent" />
                  <p className="mt-3 text-2xl font-semibold text-fg tabular-nums">
                    {s.totalUsers} <span className="text-sm font-normal text-panel-muted">/ +{s.recentUsers}</span>
                  </p>
                  <p className="mt-1 text-xs text-panel-muted">Toplam kullanıcı / son {report.days} gün</p>
                </Card>
                <Card className="p-5">
                  <Globe2 size={18} className="text-accent" />
                  <p className="mt-3 text-2xl font-semibold text-fg tabular-nums">
                    {s.uniqueCountries} <span className="text-sm font-normal text-panel-muted">ülke · {s.uniqueCities} şehir</span>
                  </p>
                  <p className="mt-1 text-xs text-panel-muted">
                    Aktif hizmet: {s.activeServices}
                    {s.unknownCountryUsers ? ` · Konumu çözülüyor: ${s.unknownCountryUsers}` : ` · ${s.totalUsers}/${s.totalUsers} konum eşleşti`}
                  </p>
                </Card>
                <Card className="p-5">
                  <Network size={18} className="text-accent" />
                  <p className="mt-3 text-2xl font-semibold text-fg tabular-nums">{s.uniqueIpsWindow}</p>
                  <p className="mt-1 text-xs text-panel-muted">Son {report.days} gün benzersiz IP</p>
                </Card>
                <Card className="p-5">
                  <Activity size={18} className="text-accent" />
                  <p className="mt-3 text-2xl font-semibold text-fg tabular-nums">{s.requestsWindow}</p>
                  <p className="mt-1 text-xs text-panel-muted">Kaydedilen API isteği</p>
                </Card>
              </div>

              <div role="tablist" aria-label={title} className="flex flex-wrap gap-2 border-b border-line pb-3">
                {AUDIENCE_TABS.map((key) => (
                  <button key={key} type="button" role="tab" aria-selected={tab === key} className={`adm-btn ${tab === key ? "adm-btn-active" : ""}`} onClick={() => selectTab(key)}>{pick(TAB_LABELS[key])}</button>
                ))}
              </div>

              {tab === "overview" && (<>
              <GrowthSection state={growth} />

              <AudienceWorldMap countries={report.byCountry} cities={report.byCity} days={report.days} />
              </>)}

              {tab === "visitors" && !report.visitorDemand && <EmptyState icon={<Users size={24} />} title={pick(NO_VISITOR_DATA)} description="" />}
              {tab === "visitors" && (<>
              {report.visitorDemand && (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
                        <Globe2 size={17} className="text-accent" /> Pazar talebi ve reklam hedefleme
                      </h2>
                      <p className="mt-0.5 text-xs text-panel-muted">
                        Henüz kayıt olmamış ziyaretçilerin hangi ülke, şehir, kaynak ve sayfalardan geldiğini; hangi ülkede ne kadar potansiyel talep ve dönüşüm olduğunu gösterir.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Card className="p-4">
                      <p className="text-xs text-panel-muted">{growthCopy(lang).rawIps}</p>
                      <p className="mt-1 text-2xl font-semibold tabular-nums text-fg">
                        {report.visitorDemand.summary.totalVisitorIps.toLocaleString("tr-TR")}
                      </p>
                      <p className="mt-1 text-[11px] text-panel-muted">
                        Kayıtlı IP: {report.visitorDemand.summary.registeredVisitorIps} · Kayıtsız IP: {report.visitorDemand.summary.unregisteredVisitorIps}
                      </p>
                    </Card>
                    <Card className="p-4">
                      <p className="text-xs text-panel-muted">Kayıtsız (Potansiyel) Ziyaretçi IP</p>
                      <p className="mt-1 text-2xl font-semibold tabular-nums text-warning">
                        {report.visitorDemand.summary.unregisteredVisitorIps.toLocaleString("tr-TR")}
                      </p>
                      <p className="mt-1 text-[11px] text-panel-muted">
                        Siteyi inceleyip henüz hesap açmamış tekil IP
                      </p>
                    </Card>
                    <Card className="p-4">
                      <p className="text-xs text-panel-muted">Kayıtsız Ziyaretçi Etkileşimi</p>
                      <p className="mt-1 text-2xl font-semibold tabular-nums text-fg">
                        {report.visitorDemand.summary.unregisteredRequests.toLocaleString("tr-TR")}
                      </p>
                      <p className="mt-1 text-[11px] text-panel-muted">
                        Kayıtsız ziyaretçilerin toplam sayfa/istek sayısı
                      </p>
                    </Card>
                    <Card className="p-4">
                      <p className="text-xs text-panel-muted">{growthCopy(lang).conversionTitle}</p>
                      <p className="mt-1 text-2xl font-semibold tabular-nums text-success">
                        {growth.data ? conversionLine(growth.data.conversion).main : `%${report.visitorDemand.summary.conversionRatePct}`}{" "}
                        <span className="text-xs font-normal text-panel-muted">
                          ({growthCopy(lang).rawRate} {growth.data ? conversionLine(growth.data.conversion).raw : `%${report.visitorDemand.summary.conversionRatePct}`})
                        </span>
                      </p>
                      <p className="mt-1 text-[11px] text-panel-muted">{growthCopy(lang).conversionHint}</p>
                    </Card>
                  </div>

                  <div className="grid gap-6 xl:grid-cols-[1.35fr_.65fr]">
                    <Card className="overflow-hidden">
                      <div className="border-b border-panel-border px-4 py-3">
                        <h3 className="text-sm font-semibold text-fg">Ülke Bazlı Pazar Talebi & Reklam Potansiyeli</h3>
                        <p className="text-xs text-panel-muted">Kayıtsız ziyaretçisi yüksek ülkeler reklam ve yerelleştirme için en yüksek potansiyeli taşır.</p>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                              <th className="px-4 py-2.5">Ülke</th>
                              <th className="px-4 py-2.5 text-right">Toplam Ziyaretçi IP</th>
                              <th className="px-4 py-2.5 text-right">Kayıtsız (Potansiyel) IP</th>
                              <th className="px-4 py-2.5 text-right">Kayıtlı Kullanıcı</th>
                              <th className="px-4 py-2.5 text-right">Kayıtsız İstek</th>
                              <th className="px-4 py-2.5 text-right">Dönüşüm</th>
                            </tr>
                          </thead>
                          <tbody>
                            {report.visitorDemand.byCountryDemand.map((row) => (
                              <tr key={row.country_code} className="border-b border-panel-border last:border-0">
                                <td className="px-4 py-2.5">
                                  <span className="mr-1.5">{countryFlag(row.country_code)}</span>
                                  <span className="mr-1.5 rounded bg-elev px-1.5 py-0.5 font-mono text-xs text-accent">{row.country_code}</span>
                                  <span className="text-fg">{row.country_name}</span>
                                </td>
                                <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-fg">{row.total_visitor_ips}</td>
                                <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-warning">{row.unregistered_ips}</td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-success">{row.registered_users}</td>
                                <td className="px-4 py-2.5 text-right tabular-nums text-panel-muted">{row.unregistered_requests.toLocaleString("tr-TR")}</td>
                                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-fg">%{row.conversion_pct}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Card>

                    <Card className="overflow-hidden">
                      <div className="border-b border-panel-border px-4 py-3">
                        <h3 className="text-sm font-semibold text-fg">Kayıtsız Ziyaretçilerin Gezdiği Sayfalar</h3>
                        <p className="text-xs text-panel-muted">Hangi sayfalara ilgi var? Yalnız sitede gerçekten var olan sayfalar listelenir.</p>
                      </div>
                      {(report.visitorDemand.pageGroups?.length ?? 0) > 0 && (
                        <ul aria-label="Sayfa grupları" className="flex flex-wrap gap-2 border-b border-panel-border px-4 py-3">
                          {report.visitorDemand.pageGroups?.map((group) => (
                            <li key={group.page_group} className="rounded-md border border-panel-border bg-elev px-2.5 py-1 text-xs text-fg">
                              <span className="font-medium">{pageGroupLabel(group.page_group)}</span>
                              <span className="ml-1.5 tabular-nums text-warning">{group.unregistered_ips.toLocaleString("tr-TR")} IP</span>
                              <span className="ml-1 text-panel-muted">· {group.pages} sayfa</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                              <th className="px-4 py-2.5">Sayfa</th>
                              <th className="px-4 py-2.5 text-right">Kayıtsız IP</th>
                              <th className="px-4 py-2.5 text-right">Toplam IP</th>
                            </tr>
                          </thead>
                          <tbody>
                            {report.visitorDemand.topPages.map((pg) => (
                              <tr key={pg.path} className="border-b border-panel-border last:border-0">
                                <td className="px-4 py-2 text-xs text-fg">
                                  <span className="break-all font-mono">{pg.path}</span>
                                  {pg.page_group && <span className="ml-2 text-[11px] text-panel-muted">{pageGroupLabel(pg.page_group)}</span>}
                                </td>
                                <td className="px-4 py-2 text-right font-semibold tabular-nums text-warning">{pg.unregistered_ips}</td>
                                <td className="px-4 py-2 text-right tabular-nums text-panel-muted">{pg.visitor_ips}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {otherPagesNote(report.visitorDemand.otherPages) && (
                        <p className="border-t border-panel-border px-4 py-2.5 text-xs text-panel-muted">{otherPagesNote(report.visitorDemand.otherPages)}</p>
                      )}
                    </Card>
                  </div>

                  {report.visitorDemand.unregisteredVisitors.length > 0 && (
                    <Card className="overflow-hidden">
                      <div className="border-b border-panel-border px-4 py-3">
                        <h3 className="text-sm font-semibold text-fg">
                          Ziyaretçi davranışları
                        </h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[940px] text-sm">
                          <thead>
                            <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                              <th className="px-4 py-2.5">Ziyaretçi IP / İSS</th>
                              <th className="px-4 py-2.5">Ülke / Şehir</th>
                              <th className="px-4 py-2.5">Kaynak / Referrer</th>
                              <th className="px-4 py-2.5">Gezdiği Sayfalar</th>
                              <th className="px-4 py-2.5 text-right">Sayfa / İstek</th>
                              <th className="px-4 py-2.5 text-right">Son Görülme</th>
                            </tr>
                          </thead>
                          <tbody>
                            {report.visitorDemand.unregisteredVisitors.map((v) => (
                              <tr key={v.ip} className="border-b border-panel-border last:border-0 hover:bg-panel-hover/30">
                                <td className="px-4 py-2.5">
                                  <p className="font-mono text-xs font-semibold text-fg">{v.ip}</p>
                                  {v.isp && <p className="max-w-[200px] truncate text-[11px] text-panel-muted" title={v.isp}>{v.isp}</p>}
                                </td>
                                <td className="px-4 py-2.5 text-xs text-fg">
                                  <span className="mr-1.5">{countryFlag(v.country_code)}</span>
                                  <span className="mr-1.5 rounded bg-elev px-1.5 py-0.5 font-mono text-accent">{v.country_code}</span>
                                  {v.city !== "Bilinmiyor" ? `${v.city}, ` : ""}{v.country_name}
                                  {v.preferred_language && (
                                    <span className="ml-1.5 rounded bg-panel-bg px-1.5 py-0.5 text-[10px] text-panel-muted">
                                      {v.preferred_language.toUpperCase()}
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-2.5 text-xs">
                                  <SourceBadge source={v.source} medium={v.medium} referrerHost={v.referrer_host} campaign={v.campaign} />
                                  {v.referrer_host && <p className="mt-0.5 font-mono text-[11px] text-panel-muted">{v.referrer_host}</p>}
                                </td>
                                <td className="px-4 py-2.5">
                                  <div className="flex flex-wrap gap-1">
                                    {visitorPathsView(v).paths.map((p) => (
                                      <span key={p} className="rounded bg-elev px-1.5 py-0.5 font-mono text-[11px] text-fg">
                                        {p}
                                      </span>
                                    ))}
                                    {visitorPathsView(v).hiddenCount > 0 && (
                                      <span className="rounded px-1.5 py-0.5 text-[11px] text-panel-muted">
                                        +{visitorPathsView(v).hiddenCount} bilinmeyen adres
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-fg">
                                  {v.page_views} sayfa · {v.api_requests} API
                                </td>
                                <td className="px-4 py-2.5 text-right text-xs text-panel-muted">
                                  <DateText value={v.last_seen_at} withTime />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Card>
                  )}
                </section>
              )}
              </>)}

              {tab === "traffic" && (<>
              {report.projectTraffic && report.projectTraffic.length > 0 && <ProjectGeoMap projects={report.projectTraffic} days={report.days} />}

              {report.projectTraffic && report.projectTraffic.length > 0 && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
                      <Activity size={17} className="text-accent" /> Proje bazlı trafik ve ziyaretçi istekleri (Son {report.days} gün)
                    </h2>
                    <span className="text-xs text-panel-muted">
                      Traefik edge erişim kayıtlarından her müşteri projesine gelen gerçek HTTP istekleri, ülkeler ve IP adresleri
                    </span>
                  </div>
                  <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[940px] text-sm">
                        <thead>
                          <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                            <th className="px-4 py-3">Proje / Domain</th>
                            <th className="px-4 py-3">Müşteri</th>
                            <th className="px-4 py-3 text-right">Toplam İstek</th>
                            <th className="px-4 py-3 text-right">Benzersiz IP</th>
                            <th className="px-4 py-3 text-right">2xx / 4xx / 5xx</th>
                            <th className="px-4 py-3">En Çok İstek Gelen Ülkeler</th>
                            <th className="px-4 py-3 text-right">Son İstek</th>
                            <th className="px-4 py-3 text-right">Detay</th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.projectTraffic.map((proj) => {
                            const isOpen = expandedProject === proj.deployment_id;
                            return (
                              <>
                                <tr key={proj.deployment_id} className="border-b border-panel-border last:border-0 hover:bg-panel-hover/30">
                                  <td className="px-4 py-3">
                                    <div className="flex items-center gap-2">
                                      <Link to={`/tiramisu/deployments/${proj.deployment_id}`} className="font-semibold text-fg hover:text-accent">
                                        {proj.project_name}
                                      </Link>
                                      <StatusBadge status={proj.status} />
                                    </div>
                                    <p className="mt-0.5 font-mono text-xs text-panel-muted">
                                      {proj.custom_domain || proj.domain || proj.coolify_app_uuid}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 text-xs">
                                    <Link to={`/tiramisu/users/${proj.user_id}`} className="text-fg hover:text-accent">
                                      {proj.user_email}
                                    </Link>
                                  </td>
                                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-fg">
                                    {proj.total_requests.toLocaleString("tr-TR")}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums text-panel-muted">
                                    {proj.unique_ips.toLocaleString("tr-TR")}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                                    <span className="text-success">{proj.status_2xx}</span>
                                    {" / "}
                                    <span className="text-warning">{proj.status_4xx}</span>
                                    {" / "}
                                    <span className={proj.status_5xx > 0 ? "text-danger font-semibold" : "text-panel-muted"}>{proj.status_5xx}</span>
                                  </td>
                                  <td className="px-4 py-3">
                                    {proj.top_countries.length === 0 ? (
                                      <span className="text-xs text-panel-muted">—</span>
                                    ) : (
                                      <div className="flex flex-wrap gap-1.5">
                                        {proj.top_countries.slice(0, 4).map((c) => (
                                          <span key={c.country_code} className="inline-flex items-center gap-1 rounded bg-elev px-2 py-0.5 text-xs text-fg">
                                            <span>{countryFlag(c.country_code)}</span>
                                            <span className="font-mono text-accent">{c.country_code}</span>
                                            <span className="tabular-nums text-panel-muted">({c.requests})</span>
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 text-right text-xs text-panel-muted">
                                    {proj.last_request_at ? <DateText value={proj.last_request_at} withTime /> : "—"}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    {proj.top_visitors.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => setExpandedProject(isOpen ? null : proj.deployment_id)}
                                        className="adm-btn text-xs"
                                      >
                                        {isOpen ? "Gizle" : `IP'ler (${proj.top_visitors.length})`}
                                      </button>
                                    )}
                                  </td>
                                </tr>
                                {isOpen && proj.top_visitors.length > 0 && (
                                  <tr key={`${proj.deployment_id}:visitors`} className="border-b border-panel-border bg-panel-bg/60">
                                    <td colSpan={8} className="p-4">
                                      <p className="mb-2 text-xs font-semibold text-fg">
                                        {proj.project_name} — En çok istek gönderen ziyaretçi IP adresleri ve konumları
                                      </p>
                                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                        {proj.top_visitors.map((v) => (
                                          <div key={v.ip} className="rounded-xl border border-panel-border bg-panel-surface p-3 text-xs">
                                            <div className="flex items-center justify-between gap-2">
                                              <span className="font-mono font-semibold text-fg">{v.ip}</span>
                                              <span className="rounded bg-elev px-2 py-0.5 font-semibold tabular-nums text-accent">
                                                {v.requests} istek
                                              </span>
                                            </div>
                                            <p className="mt-1 text-fg">
                                              {countryFlag(v.country_code)} {v.country_code} · {v.city !== "Bilinmiyor" ? `${v.city}, ` : ""}{v.country_name}
                                            </p>
                                            {v.isp && <p className="mt-0.5 truncate text-[11px] text-panel-muted" title={v.isp}>{v.isp}</p>}
                                            <p className="mt-1 flex items-center justify-between text-[11px] text-panel-muted">
                                              <span>2xx: {v.status_2xx} · 4xx: {v.status_4xx} · 5xx: {v.status_5xx}</span>
                                              {v.last_seen_at && <DateText value={v.last_seen_at} withTime />}
                                            </p>
                                          </div>
                                        ))}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </section>
              )}
              </>)}

              {tab === "geography" && (<>
              {report.byLanguage && report.byLanguage.length > 0 && (
                <section className="space-y-3">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
                    <Languages size={17} className="text-accent" /> Arayüz dili
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                    {report.byLanguage.map((item) => {
                      const info = languageBadgeInfo(item.language);
                      return (
                        <Card key={item.language} className="flex items-center justify-between gap-3 p-4">
                          <div className="flex items-center gap-2.5">
                            <span className="text-xl leading-none">{info.flag}</span>
                            <div>
                              <p className="text-sm font-semibold text-fg">{info.label}</p>
                              <p className="text-xs text-panel-muted">{item.verified} doğrulanmış</p>
                            </div>
                          </div>
                          <span className="text-lg font-semibold text-fg tabular-nums">{item.users}</span>
                        </Card>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="grid gap-6 xl:grid-cols-2">
                <section className="space-y-3">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
                    <Globe2 size={17} className="text-accent" /> Ülke dağılımı
                  </h2>
                  {report.byCountry.length === 0 ? (
                    <EmptyState icon={<Globe2 size={24} />} title="Henüz ülke verisi yok" description="" />
                  ) : (
                    <Card className="overflow-hidden">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                            <th className="px-4 py-3">Ülke</th>
                            <th className="px-4 py-3 text-right">Kayıt</th>
                            <th className="px-4 py-3 text-right">Son {report.days}g</th>
                            <th className="px-4 py-3 text-right">Hizmet</th>
                            <th className="px-4 py-3 text-right">İstek</th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.byCountry.map((row) => (
                            <tr key={row.country_code} className="border-b border-panel-border last:border-0">
                              <td className="px-4 py-2.5">
                                <span className="mr-2 text-base leading-none">{countryFlag(row.country_code)}</span>
                                <span className="mr-2 rounded bg-elev px-1.5 py-0.5 font-mono text-xs text-accent">{row.country_code}</span>
                                <span className="text-fg">{row.country_name}</span>
                              </td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-fg">{row.users}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-panel-muted">{row.recent_users}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-success">{row.active_services}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-panel-muted">{row.requests}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </Card>
                  )}
                </section>

                <section className="space-y-3">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
                    <MapPin size={17} className="text-accent" /> Şehir dağılımı
                  </h2>
                  {report.byCity.length === 0 ? (
                    <EmptyState icon={<MapPin size={24} />} title="Henüz şehir verisi yok" description="" />
                  ) : (
                    <Card className="overflow-hidden">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                            <th className="px-4 py-3">Şehir</th>
                            <th className="px-4 py-3">Ülke</th>
                            <th className="px-4 py-3 text-right">Kayıt</th>
                            <th className="px-4 py-3 text-right">Hizmet</th>
                            <th className="px-4 py-3 text-right">İstek</th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.byCity.map((row) => (
                            <tr key={`${row.country_code}:${row.city}`} className="border-b border-panel-border last:border-0">
                              <td className="px-4 py-2.5 text-fg">{row.city}</td>
                              <td className="px-4 py-2.5 text-xs text-panel-muted">{countryFlag(row.country_code)} {row.country_code} · {row.country_name}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-fg">{row.users}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-success">{row.active_services}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-panel-muted">{row.requests}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </Card>
                  )}
                </section>
              </div>
              </>)}

              {tab === "sources" && (<>
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
                  <Share2 size={17} className="text-accent" /> Edinim kaynakları
                </h2>
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-sm">
                      <thead>
                        <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                          <th className="px-4 py-3">Kaynak</th>
                          <th className="px-4 py-3">Ortam</th>
                          <th className="px-4 py-3">Kampanya</th>
                          <th className="px-4 py-3">Referrer</th>
                          <th className="px-4 py-3 text-right">Kayıt</th>
                          <th className="px-4 py-3 text-right">Doğrulanan</th>
                          <th className="px-4 py-3 text-right">Aktif hizmet</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.bySource.map((row, idx) => (
                          <tr key={`${row.source}:${row.medium}:${row.campaign}:${row.referrer_host}:${idx}`} className="border-b border-panel-border last:border-0">
                            <td className="px-4 py-2.5"><SourceBadge source={row.source} medium={row.medium} referrerHost={row.referrer_host} campaign={row.campaign} /></td>
                            <td className="px-4 py-2.5 text-xs text-panel-muted">{row.medium}</td>
                            <td className="px-4 py-2.5 text-xs text-panel-muted">{row.campaign}</td>
                            <td className="px-4 py-2.5 font-mono text-xs text-panel-muted">{row.referrer_host || "—"}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-fg">{row.users}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-fg">{row.verified}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-success">{row.active_services}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </section>

              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
                  <Users size={17} className="text-accent" /> Son kayıtlar
                </h2>
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[920px] text-sm">
                      <thead>
                        <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                          <th className="px-4 py-3">Kullanıcı</th>
                          <th className="px-4 py-3">Durum</th>
                          <th className="px-4 py-3">Konum</th>
                          <th className="px-4 py-3">IP / ISP</th>
                          <th className="px-4 py-3">Kaynak / Referrer</th>
                          <th className="px-4 py-3">Tarih</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.recentRegistrations.map((u) => (
                          <tr key={u.id} className="border-b border-panel-border last:border-0 hover:bg-panel-hover/30">
                            <td className="px-4 py-3">
                              <Link to={`/tiramisu/users/${u.id}`} className="font-medium text-fg hover:text-accent">
                                {u.email}
                              </Link>
                              {(u.name || u.surname) && (
                                <p className="text-xs text-panel-muted">{[u.name, u.surname].filter(Boolean).join(" ")}</p>
                              )}
                            </td>
                            <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                            <td className="px-4 py-3 text-xs text-fg">
                              <span className="mr-1.5 text-sm">{countryFlag(u.country_code)}</span>
                              <span className="mr-1.5 rounded bg-elev px-1.5 py-0.5 font-mono text-accent">{u.country_code}</span>
                              {u.city !== "Bilinmiyor" ? `${u.city}, ` : ""}{u.country_name}
                              {u.preferred_language && u.preferred_language !== "unknown" && (
                                <span className="ml-1.5 rounded bg-panel-bg px-1.5 py-0.5 text-[10px] text-panel-muted">
                                  {languageBadgeInfo(u.preferred_language).flag} {u.preferred_language.toUpperCase()}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-mono text-xs text-fg">{u.ip || "—"}</p>
                              {u.isp && <p className="max-w-[200px] truncate text-[11px] text-panel-muted" title={u.isp}>{u.isp}</p>}
                            </td>
                            <td className="px-4 py-3 text-xs text-panel-muted">
                              <SourceBadge source={u.source} medium={u.medium} referrerHost={u.referrer_host} campaign={u.campaign} />
                              {(u.referrer_host || u.landing_path) && (
                                <p className="mt-1 max-w-[220px] truncate font-mono text-[11px]">{u.referrer_host || u.landing_path}</p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-panel-muted">
                              <DateText value={u.created_at} withTime />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </section>
              </>)}

              {tab === "traffic" && (<>
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
                  <Radio size={17} className="text-accent" /> Son API istekleri
                </h2>
                {report.recentRequests.length === 0 ? (
                  <EmptyState icon={<Radio size={24} />} title="Henüz trafik kaydı yok" description="Güncelleme sonrası gelen yeni API istekleri burada gerçek zamanlı birikir." />
                ) : (
                  <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[920px] text-sm">
                        <thead>
                          <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                            <th className="px-4 py-3">Zaman</th>
                            <th className="px-4 py-3">İstek</th>
                            <th className="px-4 py-3">Kullanıcı</th>
                            <th className="px-4 py-3">IP / ISP</th>
                            <th className="px-4 py-3">Konum</th>
                            <th className="px-4 py-3">Referrer</th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.recentRequests.map((req) => (
                            <tr key={req.id} className="border-b border-panel-border last:border-0">
                              <td className="px-4 py-2.5 text-xs text-panel-muted"><DateText value={req.created_at} withTime /></td>
                              <td className="px-4 py-2.5 font-mono text-xs text-fg">
                                <span className="mr-1.5 text-accent">{req.method}</span>
                                <span className="break-all">{req.path}</span>
                                {req.status_code !== null && <span className="ml-1.5 text-panel-muted">({req.status_code})</span>}
                              </td>
                              <td className="px-4 py-2.5 text-xs text-panel-muted">
                                {req.user_id && req.user_email ? (
                                  <Link to={`/tiramisu/users/${req.user_id}`} className="text-fg hover:text-accent">{req.user_email}</Link>
                                ) : "Anonim"}
                              </td>
                              <td className="px-4 py-2.5">
                                <p className="font-mono text-xs text-fg">{req.ip}</p>
                                {req.isp && <p className="max-w-[180px] truncate text-[11px] text-panel-muted" title={req.isp}>{req.isp}</p>}
                              </td>
                              <td className="px-4 py-2.5 text-xs text-fg">
                                <span className="mr-1">{countryFlag(req.country_code)}</span>
                                <span className="mr-1 font-mono text-accent">{req.country_code}</span>
                                {req.city !== "Bilinmiyor" ? `${req.city}, ` : ""}{req.country_name}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-xs text-panel-muted">{req.referrer_host || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                )}
              </section>
              </>)}
            </div>
          );
        }}
      </AsyncSection>
    </div>
  );
}
