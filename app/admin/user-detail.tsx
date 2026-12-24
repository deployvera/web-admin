import { confirmAction } from "../components/confirmation-dialog";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import {
  ArrowLeft, ExternalLink, FileText, Gift, KeyRound, LogIn, Play,
  Receipt, RefreshCw, Rocket, Server, Square, Terminal, UserRound,
} from "lucide-react";
import {
  adminActionIntent, api, type AdminCustomerWorkspace, type AdminDeployment, type AdminService,
} from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";
import { formatPrice } from "../data/plans";
import { Card, AsyncSection, RefreshButton, Section as FoldSection, StatusBadge } from "../clientarea/ui";
import { DeployStatus } from "../clientarea/deployments/status";
import { isReauthCancelled, useReauth } from "./use-reauth";
import { AdminDeploymentBuilds } from "./deployment-builds";
import { AdminRuntimeLogs } from "./runtime-logs";
import { safeExternalUrl } from "../lib/safe-external-url";
import { countryFlag, languageBadgeInfo, SourceBadge } from "./audience-map";
import { UserIpAudit } from "./user-ip-audit";
import { internalMode } from "../lib/internal-mode";

const PAY_STATUS_KEYS = { SUCCEEDED: "st.succeeded", FAILED: "st.failed", PENDING: "st.pending", CANCELLED: "st.cancelled", REFUNDED: "st.refunded" } as const;
/** Payment status through the shared st.* labels; unknown codes stay raw. */
const payStatusLabel = (t: (key: typeof PAY_STATUS_KEYS[keyof typeof PAY_STATUS_KEYS]) => string, status: string) => {
  const key = PAY_STATUS_KEYS[status as keyof typeof PAY_STATUS_KEYS];
  return key ? t(key) : status;
};

const copy = {
  back: { tr: "Kullanıcılara dön", en: "Back to users",
 de: "Zurück zu den Benutzern",
 fr: "Retour aux utilisateurs", zh: "返回用户列表" },
  title: { tr: "Müşteri detayı", en: "Customer details",
 de: "Angaben zum Kunden",
 fr: "Détails du client", zh: "客户详情" },
  leadInternal: { tr: "Hesap, proje, dağıtım ve erişim geçmişi tek yerde.", en: "Account, projects, deployments, and access history in one place.", de: "Konto, Projekte, Bereitstellungen und Zugriffshistorie an einem Ort.", fr: "Compte, projets, déploiements et historique d'accès en un seul endroit.", zh: "集中查看账户、项目、部署和访问历史。" },
  lead: { tr: "Hesap, hizmet, dağıtım, ödeme ve erişim geçmişi tek yerde.", en: "Account, services, deployments, payments, and access history in one place.",
 de: "Konto, Dienste, Bereitstellungen, Zahlungen und Zugriffshistorie an einem Ort.",
 fr: "Compte, services, déploiements, paiements et historique d'accès en un seul endroit.", zh: "集中查看账户、服务、部署、付款和访问历史。" },
  identity: { tr: "Hesap bilgileri", en: "Account information",
 de: "Kontoinformationen",
 fr: "Informations sur le compte", zh: "账户信息" },
  contact: { tr: "İletişim ve adres", en: "Contact and address",
 de: "Ansprechpartner und Anschrift",
 fr: "Contact et adresse", zh: "联系方式与地址" },
  paidTotal: { tr: "Toplam ödeme", en: "Total paid",
 de: "Gezahlt insgesamt",
 fr: "Total des paiements", zh: "付款总额" },
  lastLogin: { tr: "Son başarılı giriş", en: "Last successful login",
 de: "Letzte erfolgreiche Anmeldung",
 fr: "Dernière connexion réussie", zh: "最近成功登录" },
  services: { tr: "Sahip olduğu hizmetler", en: "Owned services",
 de: "Gebuchte Dienste",
 fr: "Services du client", zh: "所拥有的服务" },
  deployments: { tr: "Dağıtımlar ve teknik müdahale", en: "Deployments and technical actions",
 de: "Maßnahmen und technische Maßnahmen",
 fr: "Déploiements et actions techniques", zh: "部署与技术操作" },
  invoices: { tr: "Faturalar", en: "Invoices",
 de: "Rechnungen",
 fr: "Factures", zh: "账单" },
  payments: { tr: "Ödeme hareketleri", en: "Payment history",
 de: "Zahlungsverlauf",
 fr: "Historique des paiements", zh: "付款记录" },
  attempts: { tr: "Ödeme denemeleri", en: "Payment attempts",
 de: "Zahlungsversuche",
 fr: "Tentatives de paiement", zh: "付款尝试" },
  logins: { tr: "Giriş geçmişi", en: "Login history",
 de: "Verlauf der Anmeldung",
 fr: "Historique des connexions", zh: "登录历史" },
  tickets: { tr: "Destek talepleri", en: "Support tickets",
 de: "Support-Tickets",
 fr: "Tickets d’assistance", zh: "支持工单" },
  empty: { tr: "Kayıt yok", en: "No records",
 de: "Keine Aufzeichnungen",
 fr: "Pas d'enregistrements", zh: "暂无记录" },
  site: { tr: "Siteyi aç", en: "Open site",
 de: "Seite öffnen",
 fr: "Ouvrir le site", zh: "打开网站" },
  repo: { tr: "Depoyu aç", en: "Open repository",
 de: "Repository öffnen",
 fr: "Ouvrir le dépôt", zh: "打开仓库" },
  logs: { tr: "Logları göster", en: "Show logs",
 de: "Protokolle anzeigen",
 fr: "Afficher les journaux", zh: "显示日志" },
  hideLogs: { tr: "Logları kapat", en: "Hide logs",
 de: "Protokolle ausblenden",
 fr: "Cacher les journaux", zh: "隐藏日志" },
  deploy: { tr: "Yeniden dağıt", en: "Redeploy",
 de: "Erneut bereitstellen",
 fr: "Redéployer", zh: "重新部署" },
  confirmAction: { tr: "{name} dağıtımında {action} işlemini uygulamak istiyor musunuz?", en: "Run {action} on deployment {name}?",
 de: "Ausführen {action} über den Einsatz {name}?",
 fr: "Exécuter {action} sur le déploiement {name}?", zh: "确定要对部署 {name} 执行 {action} 吗？" },
  cycle: { tr: "Dönem", en: "Cycle",
 de: "Zyklus",
 fr: "Cycle", zh: "周期" },
  renews: { tr: "Yenileme", en: "Renews",
 de: "Verlängerung",
 fr: "Renouvellement", zh: "续订" },
  amount: { tr: "Tutar", en: "Amount",
 de: "Betrag",
 fr: "Montant", zh: "金额" },
  date: { tr: "Tarih", en: "Date",
 de: "Zeitpunkt",
 fr: "Date", zh: "日期" },
  method: { tr: "Yöntem / sağlayıcı", en: "Method / provider",
 de: "Methode / Anbieter",
 fr: "Méthode/fournisseur", zh: "方式 / 提供商" },
  result: { tr: "Sonuç", en: "Result",
 de: "Ergebnis",
 fr: "Résultat", zh: "结果" },
  ip: { tr: "IP adresi", en: "IP address",
 de: "IP-Adresse",
 fr: "Adresse IP", zh: "IP 地址" },
  device: { tr: "Tarayıcı / cihaz", en: "Browser / device",
 de: "Browser / Gerät",
 fr: "Navigateur / périphérique", zh: "浏览器 / 设备" },
  paid: { tr: "Ödendi", en: "Paid",
 de: "Bezahlt",
 fr: "Payés", zh: "已支付" },
  notPaid: { tr: "Ödenmedi", en: "Not paid",
 de: "Nicht gezahlt",
 fr: "Non payé", zh: "未支付" },
  openTicket: { tr: "Talebe git", en: "Open ticket",
 de: "Ticket öffnen",
 fr: "Ouvrir le ticket", zh: "打开工单" },
  summary: { tr: "Özet", en: "Summary", de: "Übersicht", fr: "Résumé", zh: "概览" },
  details: { tr: "Ayrıntılar: ülke, dil, kaynak ve IP", en: "Details: country, language, source and IP", de: "Details: Land, Sprache, Quelle und IP", fr: "Détails : pays, langue, source et IP", zh: "详情：国家、语言、来源与 IP" },
  detailsLead: { tr: "Güvenlik ve kötüye kullanım incelemesi için.", en: "For security and abuse reviews.", de: "Für Sicherheits- und Missbrauchsprüfungen.", fr: "Pour les contrôles de sécurité et d’abus.", zh: "用于安全与滥用审查。" },
  signupIp: { tr: "Kayıt IP", en: "Sign-up IP", de: "Registrierungs-IP", fr: "IP d’inscription", zh: "注册 IP" },
  lastIp: { tr: "Son IP", en: "Last IP", de: "Letzte IP", fr: "Dernière IP", zh: "最近 IP" },
};

const replace = (value: string, vars: Record<string, string>) =>
  Object.entries(vars).reduce((text, [key, part]) => text.replaceAll(`{${key}}`, part), value);

function Section({ title, icon: Icon, children }: { title: string; icon: typeof Server; children: React.ReactNode }) {
  return <section className="space-y-3"><h2 className="flex items-center gap-2 text-base font-semibold text-fg"><Icon size={18} className="text-accent" />{title}</h2>{children}</section>;
}

function Empty({ label }: { label: string }) {
  return <Card className="p-6 text-sm text-panel-muted">{label}</Card>;
}

const deploymentSiteUrl = (deployment: AdminDeployment) => deployment.custom_domain
  ? safeExternalUrl(deployment.custom_domain, true)
  : safeExternalUrl(deployment.domain);

const deploymentRepositoryUrl = (deployment: AdminDeployment) =>
  safeExternalUrl(deployment.repo_url);

export default function AdminUserDetail() {
  const { id } = useParams();
  const { t, pick, lang } = usePreferences();
  const { ensureReauth } = useReauth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);
  const [openLogs, setOpenLogs] = useState<string | null>(null);
  const [tab, setTab] = useState<"all" | "projects" | "billing" | "security" | "ip">("all");

  const state = useApi(() => api.adminUserWorkspace(id ?? ""), [id]);
  usePolling(() => void state.refresh(), 30_000);

  const paidTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const payment of state.data?.payments ?? []) {
      if (payment.status !== "SUCCEEDED") continue;
      totals.set(payment.currency, (totals.get(payment.currency) ?? 0) + Number(payment.amount));
    }
    return [...totals.entries()].map(([currency, value]) => formatPrice(value, lang, currency)).join(" · ") || formatPrice(0, lang, "TRY");
  }, [state.data?.payments, lang]);

  const lastLogin = state.data?.logins.find((item) => item.success);

  const serviceAction = async (service: AdminService, status: "ACTIVE" | "SUSPENDED" | "TERMINATED") => {
    if (status === "TERMINATED" && !(await confirmAction(t("ad.terminateConfirm")))) return;
    setBusy(service.id); setError(null);
    try {
      await ensureReauth(adminActionIntent.serviceStatus(service.id));
      await api.adminSetServiceStatus(service.id, status);
      await state.reload();
    } catch (caught) {
      if (!isReauthCancelled(caught)) setError(apiMessage(caught));
    } finally { setBusy(null); }
  };

  const deploymentAction = async (deployment: AdminDeployment, action: "deploy" | "start" | "stop" | "restart") => {
    if (!(await confirmAction(replace(pick(copy.confirmAction), { name: deployment.name, action })))) return;
    setBusy(deployment.id); setError(null);
    try {
      await ensureReauth(adminActionIntent.deploymentAction(deployment.id, action));
      await api.adminDeploymentAction(deployment.id, action);
      await state.reload();
    } catch (caught) {
      if (!isReauthCancelled(caught)) setError(apiMessage(caught));
    } finally { setBusy(null); }
  };

  return (
    <div className="space-y-8">
      <Link to="/tiramisu/users" className="inline-flex items-center gap-2 text-sm text-panel-muted transition-colors hover:text-fg"><ArrowLeft size={16} />{pick(copy.back)}</Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">{pick(copy.title)}</p><h1 className="mt-2 text-2xl tracking-[-0.035em] text-fg sm:text-3xl">{state.data?.user.email ?? pick(copy.title)}</h1><p className="mt-2 text-sm text-panel-muted">{pick(internalMode ? copy.leadInternal : copy.lead)}</p></div>
        <div className="flex flex-wrap gap-2"><Link to={`/tiramisu/users/${id}/deployments`} className="adm-btn"><Rocket size={13} />{pick({ tr: "Dağıtımları yapılandır", en: "Configure deployments", de: "Bereitstellungen konfigurieren", fr: "Configurer les déploiements", zh: "配置部署" })}</Link><RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} /></div>
      </div>
      {error && <p className="text-sm text-danger">{t(error.key, error.vars)}</p>}

      <AsyncSection state={state}>
        {(data: AdminCustomerWorkspace) => <div className="space-y-8">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card className="p-5">
              <UserRound size={19} className="text-accent" />
              <p className="mt-4 text-xs text-panel-muted">{pick(copy.identity)}</p>
              <p className="mt-1 font-semibold text-fg">{[data.user.name, data.user.surname].filter(Boolean).join(" ") || "—"}</p>
              <p className="mt-1 text-xs text-panel-muted">{data.user.status} · {data.user.role}</p>
            </Card>
            <Card className="p-5"><KeyRound size={19} className="text-accent" /><p className="mt-4 text-xs text-panel-muted">{pick(copy.contact)}</p><p className="mt-1 font-semibold text-fg">{data.user.phone || "—"}</p><p className="mt-1 truncate text-xs text-panel-muted" title={[data.user.address, data.user.city, data.user.country].filter(Boolean).join(", ")}>{[data.user.city, data.user.country].filter(Boolean).join(", ") || (data.audience?.city || data.audience?.country_name ? [data.audience.city, data.audience.country_name].filter(Boolean).join(", ") : "—")}</p></Card>
            {!internalMode && <Card className="p-5"><Receipt size={19} className="text-success" /><p className="mt-4 text-xs text-panel-muted">{pick(copy.paidTotal)}</p><p className="mt-1 text-xl font-semibold text-fg">{paidTotals}</p><p className="mt-1 text-xs text-panel-muted">{data.payments.filter((item) => item.status === "SUCCEEDED").length} {pick(copy.payments).toLocaleLowerCase()}</p></Card>}
            <Card className="p-5"><LogIn size={19} className="text-accent" /><p className="mt-4 text-xs text-panel-muted">{pick(copy.lastLogin)}</p><p className="mt-1 font-semibold text-fg">{(lastLogin?.created_at || data.user.last_login_at) ? <DateText value={lastLogin?.created_at ?? data.user.last_login_at!} withTime /> : "—"}</p><p className="mt-1 text-xs text-panel-muted">Son kullanım: {(data.user.last_active_at || data.audience?.last_seen_at) ? <DateText value={(data.user.last_active_at || data.audience?.last_seen_at)!} withTime /> : "—"}</p></Card>
          </div>

          <FoldSection collapsible title={pick(copy.details)} description={pick(copy.detailsLead)}>
            <div className="space-y-2 text-xs text-panel-muted">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {data.audience?.country_code && (
                  <span className="inline-flex items-center gap-1 rounded bg-elev px-1.5 py-0.5 text-fg">
                    <span>{countryFlag(data.audience.country_code)}</span>
                    <span className="font-mono text-accent">{data.audience.country_code}</span>
                    {data.audience.city ? <span>· {data.audience.city}</span> : null}
                  </span>
                )}
                {data.audience?.preferred_language && (
                  <span className="rounded bg-elev px-1.5 py-0.5 text-panel-muted">
                    {languageBadgeInfo(data.audience.preferred_language).flag} {data.audience.preferred_language.toUpperCase()}
                  </span>
                )}
                {(data.audience?.source || data.audience?.referrer_host) && (
                  <SourceBadge source={data.audience.source} medium={data.audience.medium} referrerHost={data.audience.referrer_host} campaign={data.audience.campaign} />
                )}
              </div>
              {(data.audience?.campaign || data.audience?.landing_path || data.audience?.referrer_host) && (
                <p className="mt-1.5 truncate text-[11px] text-panel-muted">
                  {data.audience.campaign ? `Detay: ${data.audience.campaign}` : ""}
                  {data.audience.campaign && data.audience.landing_path ? " · " : ""}
                  {data.audience.landing_path ? `Giriş: ${data.audience.landing_path}` : ""}
                </p>
              )}
              <p className="font-mono text-[11px]">{pick(copy.signupIp)}: {data.audience?.signup_ip ?? "—"}{data.audience?.isp ? ` · ${data.audience.isp}` : ""}</p>
              <p className="font-mono text-[11px]">{pick(copy.lastIp)}: {lastLogin?.ip ?? data.audience?.last_seen_ip ?? "—"}</p>
            </div>
          </FoldSection>

          <div className="flex flex-wrap gap-2 border-b border-panel-border pb-3">
            {([
              ["all", pick(copy.summary)],
              ["projects", `Projeler & Hizmetler (${data.deployments.length + data.services.length})`],
              ...(internalMode ? [] : [["billing", `Faturalar & Ödemeler (${data.invoices.length})`] as const]),
              ["security", `Giriş, IP Geçmişi & Destek (${(data.audience?.ip_history?.length ?? 0) + data.logins.length})`],
              ["ip", pick({ tr: "IP Geçmişi", en: "IP history", de: "IP-Verlauf", fr: "Historique des IP", zh: "IP历史" })],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`adm-btn ${tab === key ? "adm-btn-active" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "ip" && id && <UserIpAudit userId={id} />}

          {(tab === "all" || tab === "projects") && (
            <>
              <Section title={pick(copy.deployments)} icon={Rocket}>
                {!data.deployments.length ? <Empty label={pick(copy.empty)} /> : <div className="space-y-3">{data.deployments.map((deployment) => <Card key={deployment.id} className="overflow-hidden"><div className="p-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2"><p className="font-semibold text-fg">{deployment.name}</p><DeployStatus status={deployment.status} lastError={deployment.last_error} /></div><p className="mt-1 font-mono text-xs text-panel-muted">{deployment.repo_url?.replace(/^https:\/\/[^/]+\//, "") ?? "—"} · {deployment.branch}</p>{deployment.last_error && <p className="mt-2 text-xs text-danger">{deployment.last_error}</p>}</div><div className="flex flex-wrap gap-2">{deploymentSiteUrl(deployment) && <a href={deploymentSiteUrl(deployment)!} target="_blank" rel="noopener noreferrer" className="adm-btn"><ExternalLink size={13} />{pick(copy.site)}</a>}{deploymentRepositoryUrl(deployment) && <a href={deploymentRepositoryUrl(deployment)!} target="_blank" rel="noopener noreferrer" className="adm-btn"><ExternalLink size={13} />{pick(copy.repo)}</a>}</div></div><div className="mt-4 flex flex-wrap gap-2"><button disabled={busy === deployment.id} onClick={() => void deploymentAction(deployment, "deploy")} className="adm-btn"><Rocket size={13} />{pick(copy.deploy)}</button><button disabled={busy === deployment.id} onClick={() => void deploymentAction(deployment, "start")} className="adm-btn"><Play size={13} />{t("dp.start")}</button><button disabled={busy === deployment.id} onClick={() => void deploymentAction(deployment, "stop")} className="adm-btn"><Square size={13} />{t("dp.stop")}</button><button disabled={busy === deployment.id} onClick={() => void deploymentAction(deployment, "restart")} className="adm-btn"><RefreshCw size={13} />{t("dp.restart")}</button><button onClick={() => setOpenLogs((current) => current === deployment.id ? null : deployment.id)} className={`adm-btn ${openLogs === deployment.id ? "adm-btn-active" : ""}`}><Terminal size={13} />{pick(openLogs === deployment.id ? copy.hideLogs : copy.logs)}</button></div></div>{openLogs === deployment.id && <AdminRuntimeLogs deploymentId={deployment.id} />}<AdminDeploymentBuilds deploymentId={deployment.id} /></Card>)}</div>}
              </Section>

              <Section title={pick(copy.services)} icon={Server}>
                {!data.services.length ? <Empty label={pick(copy.empty)} /> : <div className="grid gap-3 lg:grid-cols-2">{data.services.map((service) => <Card key={service.id} className="p-5"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-fg">{service.label || (internalMode ? "DV-" + service.id.slice(0, 8).toUpperCase() : service.plan_name?.tr || service.plan_id)}</p>{!internalMode && <p className="mt-1 text-xs text-panel-muted">{service.plan_id} · {t(service.billing_cycle === "YEARLY" ? "sv.yearly" : "sv.monthly")}</p>}</div><StatusBadge status={service.status} /></div><div className="mt-4 flex items-center justify-between text-sm">{!internalMode && <span className="text-panel-muted">{pick(copy.renews)}: {service.period_ends_at ? <DateText value={service.period_ends_at} /> : "—"}</span>}{!internalMode && <span className="font-medium text-fg">{formatPrice(Number(service.unit_price), lang, service.currency)}</span>}</div>{service.status !== "TERMINATED" && <div className="mt-4 flex flex-wrap gap-2">{service.status === "SUSPENDED" || service.status === "CANCELLED" ? <button disabled={busy === service.id} onClick={() => void serviceAction(service, "ACTIVE")} className="adm-btn">{t("ad.activate")}</button> : <button disabled={busy === service.id} onClick={() => void serviceAction(service, "SUSPENDED")} className="adm-btn">{t("ad.suspend")}</button>}<button disabled={busy === service.id} onClick={() => void serviceAction(service, "TERMINATED")} className="adm-btn adm-btn-danger">{t("ad.terminate")}</button></div>}</Card>)}</div>}
              </Section>
            </>
          )}

          {!internalMode && (tab === "all" || tab === "billing") && (
            <>
              <Section title={pick(copy.invoices)} icon={FileText}>
                {!data.invoices.length ? <Empty label={pick(copy.empty)} /> : <Card className="overflow-hidden"><table className="w-full table-fixed text-sm [&_td]:break-words [&_th]:break-words"><thead><tr className="border-b border-panel-border text-left text-xs text-panel-muted"><th className="p-4">#</th><th className="p-4">{pick(copy.date)}</th><th className="p-4">{pick(copy.amount)}</th><th className="p-4">{pick(copy.result)}</th><th className="p-4">{pick(copy.paid)}</th></tr></thead><tbody>{data.invoices.map((invoice) => <tr key={invoice.id} className="border-b border-panel-border last:border-0"><td className="p-4 font-mono text-xs text-fg">{invoice.number}</td><td className="p-4 text-panel-muted"><DateText value={invoice.issued_at} /></td><td className="p-4 font-medium text-fg">{formatPrice(Number(invoice.total), lang, invoice.currency)}</td><td className="p-4"><StatusBadge status={invoice.status} /></td><td className="p-4 text-panel-muted">{invoice.paid_at ? <DateText value={invoice.paid_at} withTime /> : pick(copy.notPaid)}</td></tr>)}</tbody></table></Card>}
              </Section>

              <div className="grid gap-8 xl:grid-cols-2">
                <Section title={pick(copy.payments)} icon={Receipt}>{!data.payments.length ? <Empty label={pick(copy.empty)} /> : <Card className="divide-y divide-panel-border">{data.payments.map((payment) => <div key={payment.id} className="flex items-center justify-between gap-4 p-4"><div><p className="text-sm font-medium text-fg">{payment.provider || payment.method}</p><p className="mt-1 text-xs text-panel-muted"><DateText value={payment.paid_at} withTime /> · {payment.provider_ref || "—"}</p></div><div className="text-right"><p className="font-semibold text-fg">{formatPrice(Number(payment.amount), lang, payment.currency)}</p><p className="text-xs text-success">{payStatusLabel(t, payment.status)}</p></div></div>)}</Card>}</Section>
                <Section title={pick(copy.attempts)} icon={RefreshCw}>{!data.payment_attempts.length ? <Empty label={pick(copy.empty)} /> : <Card className="divide-y divide-panel-border">{data.payment_attempts.map((attempt) => <div key={attempt.id} className="p-4"><div className="flex justify-between gap-3"><p className="text-sm font-medium text-fg">{attempt.provider} · {formatPrice(Number(attempt.amount), lang, attempt.currency)}</p><span className={`text-xs ${attempt.status === "FAILED" ? "text-danger" : attempt.status === "SUCCEEDED" ? "text-success" : "text-warning"}`}>{payStatusLabel(t, attempt.status)}</span></div><p className="mt-1 text-xs text-panel-muted"><DateText value={attempt.created_at} withTime /></p>{attempt.error_message && <p className="mt-2 text-xs text-danger">{attempt.error_message}</p>}</div>)}</Card>}</Section>
              </div>
            </>
          )}

          {tab === "security" && (
              <Section title="Geçmiş IP, bağlantı kaynakları ve ortak IP tespiti" icon={KeyRound}>
                {!data.audience?.ip_history?.length ? <Empty label={pick(copy.empty)} /> : (
                  <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[780px] text-sm">
                        <thead>
                          <tr className="border-b border-panel-border text-left text-xs text-panel-muted">
                            <th className="p-3.5">IP & Kaynak</th>
                            <th className="p-3.5">Konum</th>
                            <th className="p-3.5">İSS & Cihaz</th>
                            <th className="p-3.5">Ortak Hesaplar</th>
                            <th className="p-3.5 text-right">Görülme</th>
                            <th className="p-3.5 text-right">İlk / Son Erişim</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.audience.ip_history.map((item) => (
                            <tr key={item.ip} className="border-b border-panel-border last:border-0">
                              <td className="p-3.5">
                                <p className="font-mono text-xs font-semibold text-fg">{item.ip}</p>
                                {item.sources && item.sources.length > 0 && (
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {item.sources.map((src) => (
                                      <span key={src} className="rounded bg-elev px-1.5 py-0.5 font-mono text-[10px] text-accent">
                                        {src}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="p-3.5 text-xs text-fg">
                                {item.country_code ? <span className="mr-1.5">{countryFlag(item.country_code)}</span> : null}
                                {[item.city, item.country_name].filter(Boolean).join(", ") || item.country_code || "—"}
                              </td>
                              <td className="p-3.5 text-xs text-panel-muted">
                                <p>{item.isp || "—"}</p>
                                {item.last_user_agent && (
                                  <p className="mt-0.5 max-w-[240px] truncate text-[11px] text-panel-muted/80" title={item.last_user_agent}>
                                    {item.last_user_agent}
                                  </p>
                                )}
                              </td>
                              <td className="p-3.5 text-xs">
                                {item.shared_accounts && item.shared_accounts.length > 0 ? (
                                  <div className="flex flex-col gap-1">
                                    {item.shared_accounts.map((acc) => (
                                      <Link
                                        key={acc.user_id}
                                        to={`/tiramisu/users/${acc.user_id}`}
                                        className="inline-flex items-center gap-1.5 text-warning hover:underline"
                                      >
                                        <span>⚠️ {acc.email}</span>
                                        <span className="rounded bg-warning/15 px-1 py-0.2 text-[10px]">{acc.status}</span>
                                      </Link>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-panel-muted">Yok</span>
                                )}
                              </td>
                              <td className="p-3.5 text-right text-xs tabular-nums text-fg font-medium">{item.seen_count}</td>
                              <td className="p-3.5 text-right text-xs text-panel-muted">
                                <div>Son: <DateText value={item.last_seen_at} withTime /></div>
                                <div className="text-[11px] opacity-75">İlk: <DateText value={item.first_seen_at} withTime /></div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                )}
              </Section>
          )}

          {(tab === "all" || tab === "security") && (
              <div className="grid gap-8 xl:grid-cols-2">
                {tab === "security" && <Section title={pick(copy.logins)} icon={LogIn}>{!data.logins.length ? <Empty label={pick(copy.empty)} /> : <Card className="divide-y divide-panel-border">{data.logins.map((login) => { const geo = login.ip ? data.audience?.login_geo?.[login.ip] : undefined; return <div key={login.id} className="p-4"><div className="flex items-center justify-between gap-3"><p className={`text-sm font-medium ${login.success ? "text-success" : "text-danger"}`}>{login.success ? t("ad.loginSuccess") : login.reason || t("ad.loginFailed")}</p><DateText value={login.created_at} withTime /></div><p className="mt-2 font-mono text-xs text-fg">{pick(copy.ip)}: {login.ip || "—"}{geo?.country_code ? <span className="ml-2 font-sans text-panel-muted">({countryFlag(geo.country_code)} {geo.country_code}{geo.city ? ` · ${geo.city}` : ""}{geo.isp ? ` · ${geo.isp}` : ""})</span> : null}</p><p className="mt-1 break-all text-xs text-panel-muted">{pick(copy.device)}: {login.user_agent || "—"}</p></div>; })}</Card>}</Section>}
                <Section title={pick(copy.tickets)} icon={Gift}>{!data.tickets.length ? <Empty label={pick(copy.empty)} /> : <Card className="divide-y divide-panel-border">{data.tickets.map((ticket) => <div key={ticket.id} className="flex items-center justify-between gap-4 p-4"><div><p className="text-sm font-medium text-fg">{ticket.subject}</p><p className="mt-1 text-xs text-panel-muted">{ticket.department} · {ticket.priority} · {ticket.status}</p></div><Link to={`/tiramisu/tickets/${ticket.id}`} className="adm-btn shrink-0">{pick(copy.openTicket)}<ExternalLink size={12} /></Link></div>)}</Card>}</Section>
              </div>
          )}
        </div>}
      </AsyncSection>
    </div>
  );
}
