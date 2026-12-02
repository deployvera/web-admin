import { confirmAction } from "../components/confirmation-dialog";
import { useState } from "react";
import { Link, useParams } from "react-router";
import {
  Network, Rocket, Send, Server, Square, Terminal, UserRound,
} from "lucide-react";
import { adminActionIntent, api, type AdminDeployment } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { useApi, usePolling } from "../api/use-api";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { Card, AsyncSection, RefreshButton } from "../clientarea/ui";
import { DeployStatus } from "../clientarea/deployments/status";
import { BuildSettings } from "../clientarea/deployments/build-settings";
import { safeExternalUrl } from "../lib/safe-external-url";
import { AdminDeploymentBuilds } from "./deployment-builds";
import { DeploymentSecurityNoticeForm } from "./deployment-security-notice";
import { AdminRuntimeLogs } from "./runtime-logs";
import { isReauthCancelled, useReauth } from "./use-reauth";
import { countryFlag } from "./audience-map";
import { internalMode } from "../lib/internal-mode";
import { PublicAccessCard } from "./public-access-card";

const copy = {
  back: { tr: "Dağıtımlara dön", en: "Back to deployments",
 de: "Zurück zu den Bereitstellungen",
 fr: "Retour aux déploiements", zh: "返回部署列表" },
  lead: { tr: "Hata inceleme, derleme geçmişi, çalışma logları ve müşteri iletişimi tek yerde.", en: "Failure analysis, build history, runtime logs, and customer contact in one place.",
 de: "Fehleranalyse, Erstellung von Historien, Laufzeitprotokollen und Kundenkontakt an einem Ort.",
 fr: "Analyse des défaillances, construction de l'historique, registres d'exécution et contact avec le client en un seul endroit.", zh: "集中查看故障分析、构建历史、运行日志和客户联系。" },
  access: { tr: "Erişim", en: "Access", de: "Zugriff", fr: "Accès", zh: "访问" },
  accessLink: { tr: "Kim eriştiğini gör", en: "See who accessed it", de: "Zugriffe ansehen", fr: "Voir qui y accède", zh: "查看访问情况" },
  customer: { tr: "Müşteri", en: "Customer",
 de: "Kunde",
 fr: "Client", zh: "客户" },
  service: { tr: "Hizmet", en: "Service",
 de: "Dienst",
 fr: "Service", zh: "服务" },
  source: { tr: "Kaynak", en: "Source",
 de: "Quelle",
 fr: "Source", zh: "来源" },
  domain: { tr: "Domain", en: "Domain",
 de: "Domain",
 fr: "Domaine", zh: "域名" },
  lastDeploy: { tr: "Son dağıtım", en: "Last deployment",
 de: "Letzter Einsatz",
 fr: "Dernier déploiement", zh: "最近部署" },
  failedTitle: { tr: "Bu dağıtım başarısız", en: "This deployment failed",
 de: "Dieser Einsatz ist fehlgeschlagen",
 fr: "Ce déploiement a échoué", zh: "此部署失败" },
  failedLead: { tr: "Aşağıdaki derleme denemesini açarak hatanın son satırlarını inceleyin. Müdahale öncesinde müşteriye bilgi verebilirsiniz.", en: "Open the build attempt below to inspect the final error lines. You can notify the customer before intervening.",
 de: "Öffnen Sie den Build-Versuch unten, um die endgültigen Fehlerzeilen zu überprüfen. Sie können den Kunden benachrichtigen, bevor Sie eingreifen.",
 fr: "Ouvrez la tentative de construction ci-dessous pour inspecter les lignes d'erreur finales. Vous pouvez informer le client avant d'intervenir.", zh: "打开下面的构建尝试以检查最后的错误行。干预前可以通知客户。" },
  deploy: { tr: "Yeniden dağıt", en: "Redeploy",
 de: "Erneut bereitstellen",
 fr: "Redéployer", zh: "重新部署" },
  logs: { tr: "Çalışma loglarını göster", en: "Show runtime logs",
 de: "Laufzeitprotokolle anzeigen",
 fr: "Afficher les journaux d'exécution", zh: "显示运行日志" },
  hideLogs: { tr: "Logları kapat", en: "Hide logs",
 de: "Protokolle ausblenden",
 fr: "Cacher les journaux", zh: "隐藏日志" },
  contactTitle: { tr: "Müşteriyle iletişime geç", en: "Contact customer",
 de: "Kunden kontaktieren",
 fr: "Contacter le client", zh: "联系客户" },
  contactLead: { tr: "Mesaj DeployVera Teknik Destek tarafından sistem e-postası olarak gönderilir ve işlem kaydına işlenir.", en: "The message is sent as a DeployVera Technical Support system email and recorded in the audit log.",
 de: "Die Nachricht wird als DeployVera Technical Support System E-Mail gesendet und im Audit-Log erfasst.",
 fr: "Le message est envoyé sous la forme d'un courriel du système de support technique DeployVera et enregistré dans le journal d'audit.", zh: "消息将以 DeployVera 技术支持系统邮件发送并记录在审计日志中。" },
  subject: { tr: "Konu", en: "Subject",
 de: "Betreff",
 fr: "Objet", zh: "主题" },
  message: { tr: "Mesaj", en: "Message",
 de: "Nachricht",
 fr: "Message", zh: "消息" },
  send: { tr: "Sistem e-postasını gönder", en: "Send system email",
 de: "System-E-Mail senden",
 fr: "Envoyer l'e-mail du système", zh: "发送系统邮件" },
  sent: { tr: "E-posta müşteriye gönderildi ve denetim kaydı oluşturuldu.", en: "The email was sent and recorded in the audit log.",
 de: "Die E-Mail wurde gesendet und im Audit-Log erfasst.",
 fr: "Le courriel a été envoyé et consigné dans le registre de vérification.", zh: "邮件已发送并记录在审计日志中。" },
  defaultSubject: { tr: "Dağıtımınız hakkında teknik destek", en: "Technical support regarding your deployment",
 de: "Technische Unterstützung für Ihren Einsatz",
 fr: "Assistance technique concernant votre déploiement", zh: "有关您部署的技术支持" },
  defaultMessage: { tr: "Dağıtımınızda teknik bir sorun tespit ettik. Ekibimiz durumu inceliyor. Gerekli işlemler ve sizden ihtiyaç duyabileceğimiz bilgiler için bu e-posta üzerinden iletişime geçebilirsiniz.", en: "We detected a technical issue with your deployment. Our team is investigating it. You can reply to this email regarding the next steps or any information we may need.",
 de: "Wir haben ein technisches Problem mit Ihrem Einsatz erkannt. Unser Team untersucht es. Sie können auf diese E-Mail bezüglich der nächsten Schritte oder Informationen, die wir benötigen, antworten.",
 fr: "Nous avons détecté un problème technique avec votre déploiement. Notre équipe est en train de l'étudier. Vous pouvez répondre à ce courriel concernant les prochaines étapes ou toute information dont nous pourrions avoir besoin.", zh: "我们发现您的部署存在技术问题，团队正在调查。您可以回复此邮件了解后续步骤或提供所需信息。" },
  related: { tr: "Bu dağıtıma bağlı destek talepleri", en: "Support tickets linked to this deployment",
 de: "Support-Tickets im Zusammenhang mit dieser Bereitstellung",
 fr: "Billets de soutien liés à ce déploiement", zh: "与此部署关联的支持工单" },
  none: { tr: "Bağlı destek talebi yok.", en: "No linked support tickets.",
 de: "Keine verlinkten Support-Tickets.",
 fr: "Pas de tickets d'assistance liés.", zh: "没有关联的支持工单。" },
  confirm: { tr: "Bu teknik müdahaleyi uygulamak istediğinize emin misiniz?", en: "Are you sure you want to perform this technical action?",
 de: "Sind Sie sicher, dass Sie diese technische Aktion durchführen wollen?",
 fr: "Voulez-vous vraiment effectuer cette action technique ?", zh: "确定要执行此技术操作吗？" },
};

const siteUrl = (deployment: AdminDeployment) => deployment.custom_domain
  ? safeExternalUrl(deployment.custom_domain, true)
  : safeExternalUrl(deployment.domain);

export default function AdminDeploymentDetail() {
  const { id = "" } = useParams();
  const { t, pick } = usePreferences();
  const { ensureReauth } = useReauth();
  const state = useApi(() => api.adminDeployment(id), [id]);
  usePolling(() => void state.refresh(), 30_000, Boolean(state.data));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);
  const [logsOpen, setLogsOpen] = useState(false);
  const [subject, setSubject] = useState(() => pick(copy.defaultSubject));
  const [message, setMessage] = useState(() => pick(copy.defaultMessage));
  const [sent, setSent] = useState(false);

  const runAction = async (action: "deploy" | "start" | "stop" | "restart") => {
    if (!(await confirmAction(pick(copy.confirm)))) return;
    setBusy(action); setError(null);
    try {
      await ensureReauth(adminActionIntent.deploymentAction(id, action));
      await api.adminDeploymentAction(id, action);
      await state.reload();
    } catch (caught) {
      if (!isReauthCancelled(caught)) setError(apiMessage(caught));
    } finally { setBusy(null); }
  };

  const sendMail = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy("mail"); setError(null); setSent(false);
    try {
      await ensureReauth(adminActionIntent.deploymentContact(id));
      await api.adminDeploymentContact(id, subject.trim(), message.trim());
      setSent(true); setMessage("");
    } catch (caught) {
      if (!isReauthCancelled(caught)) setError(apiMessage(caught));
    } finally { setBusy(null); }
  };

  return <div className="space-y-8">
    <Link to="/tiramisu/deployments" className="inline-flex items-center gap-2 text-sm text-panel-muted hover:text-fg"><ArrowLeft size={16} />{pick(copy.back)}</Link>
    <AsyncSection state={state}>{(data) => {
      const deployment = data.deployment;
      const repo = safeExternalUrl(deployment.repo_url);
      const site = siteUrl(deployment);
      return <div className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl tracking-[-0.035em] text-fg sm:text-3xl">{deployment.name}</h1><DeployStatus status={deployment.status} lastError={deployment.last_error} /></div><p className="mt-2 text-sm text-panel-muted">{pick(copy.lead)}</p></div><RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} /></div>
        {error && <p className="rounded-xl border border-danger/25 bg-danger/[0.07] p-3 text-sm text-danger">{t(error.key, error.vars)}</p>}
        {deployment.status === "FAILED" && <Card className="border-danger/30 bg-danger/[0.06] p-5"><div className="flex gap-3"><AlertTriangle className="mt-0.5 shrink-0 text-danger" size={20} /><div><h2 className="font-semibold text-danger">{pick(copy.failedTitle)}</h2><p className="mt-1 text-sm text-panel-muted">{deployment.last_error || pick(copy.failedLead)}</p></div></div></Card>}

        <div className={`grid gap-3 md:grid-cols-2 ${internalMode ? "xl:grid-cols-6" : "xl:grid-cols-5"}`}>
          <Card className="p-4"><UserRound size={17} className="text-accent" /><p className="mt-3 text-xs text-panel-muted">{pick(copy.customer)}</p><Link to={`/tiramisu/users/${data.userId}`} className="mt-1 block truncate text-sm font-medium text-fg hover:text-accent">{deployment.user_email}</Link></Card>
          <Card className="p-4"><Server size={17} className="text-accent" /><p className="mt-3 text-xs text-panel-muted">{pick(copy.service)}</p><p className="mt-1 truncate text-sm font-medium text-fg">{data.service?.label || deployment.service_label || deployment.plan_id}</p></Card>
          <Card className="p-4"><GitBranch size={17} className="text-accent" /><p className="mt-3 text-xs text-panel-muted">{pick(copy.source)}</p>{repo ? <a href={repo} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-sm font-medium text-fg hover:text-accent">{deployment.repo_url?.replace(/^https:\/\/[^/]+\//, "")} · {deployment.branch}</a> : <p className="mt-1 text-sm text-fg">—</p>}</Card>
          <Card className="p-4"><ExternalLink size={17} className="text-success" /><p className="mt-3 text-xs text-panel-muted">{pick(copy.domain)}</p>{site ? <a href={site} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-sm font-medium text-fg hover:text-accent">{site.replace(/^https?:\/\//, "")}</a> : <p className="mt-1 text-sm text-fg">—</p>}</Card>
          <Card className="p-4"><Rocket size={17} className="text-warning" /><p className="mt-3 text-xs text-panel-muted">{pick(copy.lastDeploy)}</p><p className="mt-1 text-sm font-medium text-fg">{deployment.last_deployed_at ? <DateText value={deployment.last_deployed_at} withTime /> : "—"}</p></Card>
          {internalMode && <Card className="p-4"><Network size={17} className="text-accent" /><p className="mt-3 text-xs text-panel-muted">{pick(copy.access)}</p><Link to={`/tiramisu/access?project=${encodeURIComponent(id)}`} className="mt-1 block truncate text-sm font-medium text-fg hover:text-accent">{pick(copy.accessLink)}</Link></Card>}
        </div>

        <Card className="overflow-hidden"><div className="flex flex-wrap gap-2 p-4"><button disabled={busy !== null} onClick={() => void runAction("deploy")} className="adm-btn"><Rocket size={14} />{pick(copy.deploy)}</button><button disabled={busy !== null} onClick={() => void runAction("start")} className="nv-btn nv-btn-ghost"><Play size={14} />{t("dp.start")}</button><button disabled={busy !== null} onClick={() => void runAction("stop")} className="nv-btn nv-btn-ghost"><Square size={14} />{t("dp.stop")}</button><button disabled={busy !== null} onClick={() => void runAction("restart")} className="nv-btn nv-btn-ghost"><RefreshCw size={14} />{t("dp.restart")}</button><button disabled={busy !== null} onClick={() => setLogsOpen((value) => !value)} className={`adm-btn ${logsOpen ? "adm-btn-active" : ""}`}><Terminal size={14} />{pick(logsOpen ? copy.hideLogs : copy.logs)}</button></div>{logsOpen && <AdminRuntimeLogs deploymentId={id} />}<AdminDeploymentBuilds deploymentId={id} /></Card>

        {internalMode && <PublicAccessCard deploymentId={id} name={deployment.name} internalUrl={deployment.domain} />}


        <DeploymentSecurityNoticeForm key={id} deploymentId={id} />

        <BuildSettings
          deployment={deployment}
          disabled={busy !== null}
          onUpdated={async () => {}}
          admin={{ authorize: async () => {
            try {
              await ensureReauth(adminActionIntent.deploymentBuildSettings(id));
              return true;
            } catch (caught) {
              if (isReauthCancelled(caught)) return false;
              throw caught;
            }
          } }}
        />

        <div className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
          <Card className="p-5"><div className="flex items-start gap-3"><Mail size={19} className="mt-0.5 text-accent" /><div><h2 className="font-semibold text-fg">{pick(copy.contactTitle)}</h2><p className="mt-1 text-xs leading-relaxed text-panel-muted">{pick(copy.contactLead)}</p></div></div><form onSubmit={(event) => void sendMail(event)} className="mt-5 space-y-3"><label className="block text-xs font-medium text-panel-muted">{pick(copy.subject)}<input required minLength={3} maxLength={160} value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1.5 w-full rounded-xl border border-panel-border bg-panel-bg px-4 py-2.5 text-sm text-fg outline-none focus:border-accent/60" /></label><label className="block text-xs font-medium text-panel-muted">{pick(copy.message)}<textarea required minLength={10} maxLength={4000} rows={6} value={message} onChange={(event) => setMessage(event.target.value)} className="mt-1.5 w-full resize-y rounded-xl border border-panel-border bg-panel-bg px-4 py-3 text-sm text-fg outline-none focus:border-accent/60" /></label>{sent && <p className="text-xs text-success">{pick(copy.sent)}</p>}<button disabled={busy !== null || subject.trim().length < 3 || message.trim().length < 10} className="nv-btn nv-btn-primary"><Send size={15} />{pick(copy.send)}</button></form></Card>
          <Card className="p-5"><h2 className="font-semibold text-fg">{pick(copy.related)}</h2>{data.tickets.length ? <div className="mt-4 divide-y divide-panel-border">{data.tickets.map((ticket) => <Link key={ticket.id} to={`/tiramisu/tickets/${ticket.id}`} className="block py-3 text-sm text-fg hover:text-accent"><span className="block font-medium">{ticket.subject}</span><span className="mt-1 block text-xs text-panel-muted">{ticket.status} · <DateText value={ticket.updated_at} withTime /></span></Link>)}</div> : <p className="mt-4 text-sm text-panel-muted">{pick(copy.none)}</p>}</Card>
        </div>
      </div>;
    }}</AsyncSection>
  </div>;
}
