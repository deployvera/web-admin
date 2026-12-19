import { useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, Clock, Receipt, Rocket, Server, Smartphone, UserPlus } from "lucide-react";
import { currentMonthNet, currentMonthPayout } from "./net-revenue";
import { adminActionIntent, api, type AdminCounts, type AdminOverviewFx, type AdminRevenueMonth } from "../api/client";
import { DateText } from "../components/datetime";
import { useApi, usePolling } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { formatPrice } from "../data/plans";
import { usePreferences } from "../i18n/context";
import { Card, PageHeader, AsyncSection, RefreshButton, StatCard } from "../clientarea/ui";
import { isReauthCancelled, useReauth } from "./use-reauth";
import { SalesAnalytics } from "./sales-analytics";
import { internalMode } from "../lib/internal-mode";
import { STATS_LABEL } from "./admin-nav";
import { hc } from "../clientarea/harman/copy";
import { REASON_COPY } from "../clientarea/harman/classic-switch";

/** bigint ve NUMERIC alanlar API'de metin döner. */
const num = (value: string | null | undefined) => Number(value ?? 0) || 0;

const copy = {
  activeServices: { tr: "Aktif hizmet", en: "Active services", de: "Aktive Dienste", fr: "Services actifs", zh: "活跃服务" },
  signups: { tr: "Yeni kayıt (30 gün)", en: "New sign-ups (30 days)", de: "Neue Registrierungen (30 Tage)", fr: "Inscriptions (30 jours)", zh: "新注册（30 天）" },
  failed: { tr: "Başarısız dağıtım", en: "Failed deployments", de: "Fehlgeschlagene Deployments", fr: "Déploiements en échec", zh: "失败的部署" },
  overdue: { tr: "Vadesi geçen fatura", en: "Overdue invoices", de: "Überfällige Rechnungen", fr: "Factures en retard", zh: "逾期发票" },
  recent: { tr: "Son hareketler", en: "Recent activity", de: "Letzte Aktivität", fr: "Activité récente", zh: "最近活动" },
  noActivity: { tr: "Henüz kayıtlı hareket yok.", en: "No recorded activity yet.", de: "Noch keine Aktivität.", fr: "Aucune activité enregistrée.", zh: "暂无活动记录。" },
  activityError: { tr: "Hareketler yüklenemedi. Yenile düğmesini deneyin.", en: "Activity could not be loaded. Try Refresh.", de: "Aktivität konnte nicht geladen werden. Aktualisieren versuchen.", fr: "Activité non chargée. Essayez Actualiser.", zh: "无法加载活动。请尝试刷新。" },
  viewAll: { tr: "Tümü", en: "View all", de: "Alle", fr: "Tout voir", zh: "全部" },
  revenue: { tr: "Bu ay tahsilat", en: "Collected this month", de: "Eingänge diesen Monat", fr: "Encaissé ce mois", zh: "本月收款" },
  unpaid: { tr: "Ödeme bekleyen fatura", en: "Unpaid invoices", de: "Offene Rechnungen", fr: "Factures impayées", zh: "待付发票" },
};

function DeploymentDistribution({ counts, labels }: {
  counts: AdminCounts;
  labels: { title: string; lead: string; live: string; building: string; failed: string; other: string };
}) {
  const total = num(counts.deployments);
  const known = num(counts.live_deployments) + num(counts.building_deployments) + num(counts.failed_deployments);
  const segments = [
    { label: labels.live, value: num(counts.live_deployments), color: "bg-success", to: "/tiramisu/deployments?status=live" },
    { label: labels.building, value: num(counts.building_deployments), color: "bg-blue", to: "/tiramisu/deployments?status=progress" },
    { label: labels.failed, value: num(counts.failed_deployments), color: "bg-danger", to: "/tiramisu/deployments?status=failed" },
    { label: labels.other, value: Math.max(0, total - known), color: "bg-fg-subtle", to: "/tiramisu/deployments" },
  ];

  return (
    <Card className="border-panel-border bg-panel-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-fg">{labels.title}</h2>
          <p className="mt-1 text-xs text-panel-muted">{labels.lead}</p>
        </div>
        <Link to="/tiramisu/deployments" className="text-xs font-medium text-accent hover:underline">
          {total}
        </Link>
      </div>
      <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-elev-2" aria-hidden="true">
        {total === 0 ? <span className="h-full w-full bg-elev-3" /> : segments.filter((item) => item.value > 0).map((item) => (
          <span key={item.label} className={`h-full ${item.color}`} style={{ width: `${(item.value / total) * 100}%` }} />
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {segments.map((item) => (
          <Link key={item.label} to={item.to} className="group rounded-[10px] border border-panel-border px-3 py-3 transition hover:border-accent/40 hover:bg-panel-hover">
            <span className="flex items-center gap-2 text-xs text-panel-muted">
              <span className={`h-2 w-2 rounded-full ${item.color}`} />
              {item.label}
            </span>
            <span className="mt-1.5 flex items-end justify-between text-xl font-semibold text-fg">
              {item.value}
              <ArrowUpRight size={13} className="mb-1 opacity-0 transition group-hover:opacity-70" />
            </span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

export default function AdminStats() {
  const { t, lang, pick } = usePreferences();
  const { ensureReauth } = useReauth();
  const state = useApi(() => api.adminOverview(), []);
  usePolling(() => void state.refresh(), 30000);
  const revenue = useApi(
    () => internalMode ? Promise.resolve([]) : api.adminRevenue(12).then((r) => r.months),
    [],
  );

  // Bu ayın net geliri (KDV ve tahmini komisyon sonrası); kart brüt tahsilatı gösterir, net yanında yazılır.
  const netMonthNote = (() => {
    // Paddle'ın kendi net kazancı (komisyon ve KDV düşülmüş, ödeme para biriminde) varsa o gösterilir; yoksa tahmin.
    const payout = currentMonthPayout(revenue.data ?? []);
    if (payout) return `Net (Paddle): ${formatPrice(payout.amount, lang, payout.currency)}`;
    const net = currentMonthNet(revenue.data ?? []);
    const parts = (["USD", "EUR"] as const).filter((code) => net[code] > 0).map((code) => formatPrice(net[code], lang, code));
    return parts.length ? `Net (tahmini): ${parts.join(" · ")}` : "";
  })();

  const activity = useApi(() => api.adminAudit({ limit: 8 }).then((r) => r.entries.slice(0, 8)), []);
  const reviews = useApi(() => api.adminFeedback(), []);
  usePolling(() => {
    void activity.refresh();
    void reviews.refresh();
  }, 30000);
  const [cronBusy, setCronBusy] = useState(false);
  const [cronError, setCronError] = useState<ApiMessage | null>(null);
  const [cronResult, setCronResult] = useState<{
    renewed: number;
    reminded: number;
    suspended: number;
  } | null>(null);

  const runCron = async () => {
    setCronBusy(true);
    setCronError(null);
    try {
      await ensureReauth(adminActionIntent.billingCron());
      const { summary } = await api.adminRunBillingCron();
      setCronResult(summary);
      await Promise.all([state.reload(), revenue.reload(), activity.reload()]);
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setCronError(apiMessage(caught));
    } finally {
      setCronBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={pick(STATS_LABEL)}
        description=""
        action={<RefreshButton onRefresh={async () => { await Promise.all([state.reload(), revenue.reload(), activity.reload()]); }} lastLoadedAt={state.lastLoadedAt} />}
      />

      <AsyncSection state={state}>
        {({ counts: c, fx }: { counts: AdminCounts; fx?: AdminOverviewFx | null }) => {
          const failedCount = num(c.failed_deployments);
          return (
              <div className="space-y-6">
                <section className="adm-stats">
                  <StatCard href="/tiramisu/users" icon={<UserPlus size={14} />} label={pick(copy.signups)} value={c.new_users_30d} hint={`${c.users} ${t("ad.userCount").toLowerCase()} · ${c.active_users} ${t("ad.activeUsers").toLowerCase()}`} />
                  {!internalMode && (
                    <StatCard href="/tiramisu/invoices?status=unpaid" icon={<Receipt size={14} />} label={pick(copy.unpaid)} value={c.unpaid_invoices} tone={num(c.overdue_invoices) > 0 ? "danger" : "neutral"} hint={`${c.overdue_invoices} ${pick(copy.overdue).toLowerCase()}`} />
                  )}
                  {!internalMode && (
                    <StatCard
                      href="/tiramisu/invoices?status=paid"
                      label={pick(copy.revenue)}
                      value={fx ? `${formatPrice(fx.monthTotalTry, lang, "TRY")} · ${formatPrice(fx.monthTotalUsd, lang, "USD")}` : formatPrice(num(c.revenue_month), lang, "TRY")}
                      hint={netMonthNote || undefined}
                    />
                  )}
                  <StatCard href="/tiramisu/services" icon={<Server size={14} />} label={pick(copy.activeServices)} value={c.active_services} hint={`${c.services} ${t("ad.serviceCount").toLowerCase()} · ${c.pending_services} ${t("ad.pendingServices").toLowerCase()}`} />
                  <StatCard href="/tiramisu/deployments?status=failed" icon={<Rocket size={14} />} label={pick(copy.failed)} value={c.failed_deployments} tone={failedCount > 0 ? "danger" : "neutral"} hint={`${c.live_deployments} ${t("ad.liveDeployments").toLowerCase()} · ${c.building_deployments} ${t("ad.building").toLowerCase()}`} />
                </section>

                <Card className="p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-fg">{pick(copy.recent)}</h3>
                    <Link to="/tiramisu/audit" className="text-xs font-medium text-accent hover:underline">{pick(copy.viewAll)}</Link>
                  </div>
                  {activity.error ? (
                    <p className="adm-allclear">{pick(copy.activityError)}</p>
                  ) : !activity.data ? (
                    <p className="adm-allclear">…</p>
                  ) : activity.data.length === 0 ? (
                    <p className="adm-allclear">{pick(copy.noActivity)}</p>
                  ) : (
                    <ul className="adm-list">
                      {activity.data.map((entry) => (
                        <li key={entry.id} className="adm-row">
                          <span className="adm-dot" data-tone={entry.success ? "ok" : "bad"} aria-hidden="true" />
                          <span className="adm-row-main">
                            <span className="adm-row-title block">{entry.action}</span>
                            <span className="adm-row-sub block">{entry.actor_email}</span>
                          </span>
                          <DateText value={entry.created_at} withTime className="adm-row-side" />
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <DeploymentDistribution
                  counts={c}
                  labels={{
                    title: t("ad.deploymentDistribution"),
                    lead: t("ad.deploymentDistributionLead"),
                    live: t("ad.liveDeployments"),
                    building: t("ad.building"),
                    failed: t("ad.failedDeployments"),
                    other: t("ad.otherDeployments"),
                  }}
                />

                {!internalMode && <div id="sales-analytics" className="scroll-mt-20">
                  {fx && (
                    <p className="mb-3 text-xs text-panel-muted">
                      {`Toplam: ${formatPrice(fx.allTimeTotalTry, lang, "TRY")} · ${formatPrice(fx.allTimeTotalUsd, lang, "USD")} · 1$ = ₺${fx.usdToTry.toFixed(2)}${num(c.sandbox_paid_invoices) > 0 ? ` · ${c.sandbox_paid_invoices} sandbox hariç` : ""}`}
                    </p>
                  )}
                  <AsyncSection
                    state={revenue}
                    empty={{
                      when: (rows: AdminRevenueMonth[]) => rows.length === 0,
                      render: <SalesAnalytics rows={[]} fx={fx} />,
                    }}
                  >
                    {(rows: AdminRevenueMonth[]) => <SalesAnalytics rows={rows} fx={fx} />}
                  </AsyncSection>
                </div>}

                <div>
                  <Link to="/tiramisu/mobile-devices" className="nv-btn nv-btn-ghost panel-btn-sm"><Smartphone size={14} aria-hidden="true" />{pick({ tr: "Telefonu eşle", en: "Pair phone", de: "Telefon koppeln", fr: "Associer le téléphone", zh: "配对手机" })}</Link>
                </div>

                {/* Faturalama döngüsü günde bir kez kendiliğinden çalışıyor;
                    bu düğme onu beklemeden tetikler: test ya da acil durum için. */}
                {!internalMode && <Card className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-start gap-2.5">
                      <Clock size={17} className="mt-0.5 shrink-0 text-accent" />
                      <div>
                        <h2 className="text-sm font-semibold text-fg">{t("ad.billingCron")}</h2>
                        <p className="mt-1 text-xs leading-relaxed text-panel-muted">{t("ad.billingCronLead")}</p>
                      </div>
                    </div>
                    <button type="button" disabled={cronBusy} onClick={() => void runCron()} className="adm-btn shrink-0">
                      {cronBusy ? t("auth.pending") : t("ad.billingCronRun")}
                    </button>
                  </div>
                  {cronError && <p className="mt-3 text-xs text-danger">{t(cronError.key, cronError.vars)}</p>}
                  {cronResult && (
                    <p className="mt-3 text-xs text-panel-muted">
                      {t("ad.billingCronResult", { renewed: cronResult.renewed, reminded: cronResult.reminded, suspended: cronResult.suspended })}
                    </p>
                  )}
                </Card>}

                {reviews.data && reviews.data.reviews.length > 0 && (
                  <Card className="p-5 sm:p-6">
                    <h2 className="text-sm font-semibold text-fg">
                      {pick({ tr: "Kullanıcı Deneyim Yorumları", en: "Customer Reviews", de: "Kundenbewertungen", fr: "Avis clients", zh: "用户评价" })}
                    </h2>
                    <div className="mt-3 divide-y divide-panel-border">
                      {reviews.data.reviews.slice(0, 8).map((rev) => (
                        <div key={rev.id} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-fg">{rev.user_email} {rev.deployment_name ? `· ${rev.deployment_name}` : ""}</span>
                            <span className="text-amber-400">{"★".repeat(rev.rating)}{"☆".repeat(5 - rev.rating)}</span>
                          </div>
                          <p className="mt-1 text-sm text-panel-muted">{rev.comment}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

                {reviews.data?.uiFeedback && reviews.data.uiFeedback.length > 0 && (
                  <Card className="p-5 sm:p-6">
                    <h2 className="text-sm font-semibold text-fg">
                      {pick({ tr: "Eski görünüme geçenler", en: "Left the new view", de: "Zur klassischen Ansicht gewechselt", fr: "Retour à la vue classique", zh: "切回经典视图的用户" })}
                    </h2>
                    <div className="mt-3 divide-y divide-panel-border">
                      {reviews.data.uiFeedback.slice(0, 8).map((item) => (
                        <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                          <span className="text-xs font-medium text-fg">{item.user_email}</span>
                          <p className="mt-1 text-xs text-panel-muted">{item.reasons.map((reason) => pick(hc[REASON_COPY[reason] ?? "reasonOther"])).join(" · ")}</p>
                          {item.note && <p className="mt-1 text-sm text-panel-muted">{item.note}</p>}
                        </div>
                      ))}
                    </div>
                  </Card>
                )}
              </div>
          );
        }}
      </AsyncSection>
    </div>
  );
}
