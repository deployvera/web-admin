import { useState } from "react";
import { adminActionIntent, api, type SecurityAdvisory, type SecurityNoticeState } from "../api/client";
import { apiMessage } from "../api/errors";
import { useApi } from "../api/use-api";
import { Card } from "../clientarea/ui";
import { securityNoticeLabels } from "../clientarea/security-notices";
import { usePreferences } from "../i18n/context";
import { isReauthCancelled, useReauth } from "./use-reauth";

export function DeploymentSecurityNoticeForm({ deploymentId }: { deploymentId: string }) {
  const { pick, t } = usePreferences();
  const { ensureReauth } = useReauth();
  const current = useApi(() => api.adminDeploymentSecurityNotice(deploymentId), [deploymentId]);
  const [draft, setDraft] = useState<SecurityNoticeState | "">("");
  const [draftAdvisory, setDraftAdvisory] = useState<SecurityAdvisory | null>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReturnType<typeof apiMessage> | null>(null);
  const value = draft || current.data?.state || "";
  const advisory = draftAdvisory === undefined ? current.data?.advisory ?? null : draftAdvisory;
  const validAdvisory = !advisory || value === "RESOLVED" ||
    (/^CVE-[0-9]{4}-[0-9]{4,10}$/.test(advisory.cve)
      && /^[A-Za-z0-9@][A-Za-z0-9 @./_+()-]{0,79}$/.test(advisory.component)
      && /^[A-Za-z0-9][A-Za-z0-9._+-]{0,49}$/.test(advisory.fixedVersion));
  const canPublish = Boolean(value && current.data && validAdvisory &&
    (value !== current.data.state || draftAdvisory !== undefined));


  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (!value || busy || !canPublish) return;
    setBusy(true);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.deploymentSecurityNotice(deploymentId));
      await api.updateAdminDeploymentSecurityNotice(deploymentId, value, value === "RESOLVED" ? null : advisory);
      current.setData({ state: value, advisory: value === "RESOLVED" ? current.data?.advisory : advisory });
      setDraftAdvisory(undefined);
      setDraft("");
    } catch (caught) {
      if (!isReauthCancelled(caught)) setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <h2 className="font-medium text-fg">
        {pick({ tr: "Müşteriye güvenlik bildirimi", en: "Customer security notice", de: "Sicherheitshinweis für Kunden", fr: "Alerte de sécurité au client", zh: "客户安全通知" })}
      </h2>
      <p className="mt-1 text-sm text-panel-muted">
        {pick({ tr: "Yalnızca doğrulanmış olaylarda kullanın. Bildirim proje sahibinin panelinde görünür.", en: "Use for confirmed incidents. The project owner sees the notice in their dashboard.", de: "Nur für bestätigte Vorfälle. Der Projekteigentümer sieht den Hinweis im Dashboard.", fr: "Pour les incidents confirmés. Le propriétaire voit l’alerte dans son tableau de bord.", zh: "仅用于已确认的事件。项目所有者将在控制面板中看到通知。" })}
      </p>
      <form className="mt-4 space-y-3" onSubmit={publish}>
        <select
          aria-label={pick({ tr: "Olay durumu", en: "Incident state", de: "Vorfallstatus", fr: "État de l’incident", zh: "事件状态" })}
          className="min-h-10 rounded-lg border border-panel-border bg-panel-bg px-3 text-sm text-fg"
          disabled={busy || !current.data}
          value={value}
          onChange={event => setDraft(event.target.value as SecurityNoticeState)}
        >
          <option value="" disabled>{pick({ tr: "Durum seçin", en: "Select state", de: "Status auswählen", fr: "Choisir un état", zh: "选择状态" })}</option>
          {(Object.keys(securityNoticeLabels) as SecurityNoticeState[]).map(option => (
            <option key={option} value={option} disabled={option === "RESOLVED" && !current.data?.state}>{pick(securityNoticeLabels[option])}</option>
          ))}
        </select>
      {current.data && value !== "RESOLVED" && <fieldset className="mt-4 space-y-3 border-t border-panel-border pt-4" disabled={busy}>
        <label className="flex items-center gap-2 text-sm font-medium text-fg">
          <input type="checkbox" checked={Boolean(advisory)} onChange={event => setDraftAdvisory(
            event.target.checked ? { cve: "", component: "", fixedVersion: "" } : null
          )} />
          {pick({ tr: "Doğrulanmış kritik açık için e-posta bildirimi", en: "Email a verified critical advisory", de: "Bestätigte kritische Schwachstelle per E-Mail melden", fr: "Envoyer un avis critique vérifié par e-mail", zh: "发送已验证的严重漏洞邮件" })}
        </label>
        {advisory && <>
          <p className="text-sm text-panel-muted">{pick({
            tr: "Proje sahibi ayrıntıları panelde görür. Açık kaldığı sürece 24 saatte en fazla bir e-posta, en çok yedi gün gönderilir.",
            en: "The project owner sees details in the dashboard. While open, at most one email per 24 hours for seven days.",
            de: "Details stehen im Dashboard des Projekteigentümers. Solange offen, höchstens eine E-Mail pro 24 Stunden für sieben Tage.",
            fr: "Le propriétaire voit les détails dans son tableau de bord. Tant que l’alerte est ouverte, un e-mail au plus par 24 h pendant sept jours.",
            zh: "项目所有者在控制面板查看详情。未关闭时七天内每24小时最多发送一封邮件。",
          })}</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {([
              ["cve", "CVE", 19],
              ["component", pick({ tr: "Bileşen", en: "Component", de: "Komponente", fr: "Composant", zh: "组件" }), 80],
              ["fixedVersion", pick({ tr: "Yamalı sürüm", en: "Fixed version", de: "Korrigierte Version", fr: "Version corrigée", zh: "修复版本" }), 50],
            ] as const).map(([key, label, limit]) => <label key={key} className="block text-sm text-panel-muted">
              {label}
              <input className="mt-1 min-h-10 w-full rounded-lg border border-panel-border bg-panel-bg px-3 text-fg"
                maxLength={limit} value={advisory[key]}
                onChange={event => setDraftAdvisory({ ...advisory, [key]: key === "cve" ? event.target.value.toUpperCase() : event.target.value })} />
            </label>)}
          </div>
        </>}
      </fieldset>}
        <button type="submit" disabled={busy || !canPublish} className="nv-btn nv-btn-primary">
          {pick({ tr: "Panelde yayınla", en: "Publish to dashboard", de: "Im Dashboard veröffentlichen", fr: "Publier dans le tableau de bord", zh: "发布到控制面板" })}
        </button>
      </form>
      {(error || current.error) && <p role="alert" className="mt-3 text-sm text-danger">{t((error || current.error)!.key, (error || current.error)!.vars)}</p>}
    </Card>
  );
}
