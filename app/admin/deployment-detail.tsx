import { useState } from "react";
import {
} from "lucide-react";
import { adminActionIntent, api, type AdminDeployment } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { Card, AsyncSection, RefreshButton } from "../clientarea/ui";
import { DeployStatus } from "../clientarea/deployments/status";
import { safeExternalUrl } from "../lib/safe-external-url";
import { AdminDeploymentBuilds } from "./deployment-builds";
import { AdminRuntimeLogs } from "./runtime-logs";
import { isReauthCancelled, useReauth } from "./use-reauth";

const copy = {
};

const siteUrl = (deployment: AdminDeployment) => deployment.custom_domain
  ? safeExternalUrl(deployment.custom_domain, true)
  : safeExternalUrl(deployment.domain);

export default function AdminDeploymentDetail() {
  const { id = "" } = useParams();
  const { t, pick } = usePreferences();
  const { ensureReauth } = useReauth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);
  const [logsOpen, setLogsOpen] = useState(false);
  const [subject, setSubject] = useState(() => pick(copy.defaultSubject));
  const [message, setMessage] = useState(() => pick(copy.defaultMessage));
  const [sent, setSent] = useState(false);

  const runAction = async (action: "deploy" | "start" | "stop" | "restart") => {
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

        </div>


        <div className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
        </div>
      </div>;
    }}</AsyncSection>
  </div>;
}
