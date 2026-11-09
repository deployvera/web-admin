import { useState } from "react";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReturnType<typeof apiMessage> | null>(null);
  const value = draft || current.data?.state || "";

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.deploymentSecurityNotice(deploymentId));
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
          {pick({ tr: "Panelde yayınla", en: "Publish to dashboard", de: "Im Dashboard veröffentlichen", fr: "Publier dans le tableau de bord", zh: "发布到控制面板" })}
        </button>
      </form>
      {(error || current.error) && <p role="alert" className="mt-3 text-sm text-danger">{t((error || current.error)!.key, (error || current.error)!.vars)}</p>}
    </Card>
  );
}
