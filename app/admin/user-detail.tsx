import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import {
  ArrowLeft, ExternalLink, FileText, Gift, KeyRound, LogIn, Play,
  Receipt, RefreshCw, Rocket, Server, Square, Terminal, UserRound,
} from "lucide-react";
import {
  adminActionIntent, api, type AdminCustomerWorkspace, type AdminDeployment, type AdminService,
} from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";
import { formatPrice } from "../data/plans";
import { DeployStatus } from "../clientarea/deployments/status";
import { isReauthCancelled, useReauth } from "./use-reauth";
import { AdminDeploymentBuilds } from "./deployment-builds";
import { AdminRuntimeLogs } from "./runtime-logs";
import { safeExternalUrl } from "../lib/safe-external-url";

const copy = {
};

const replace = (value: string, vars: Record<string, string>) =>
  Object.entries(vars).reduce((text, [key, part]) => text.replaceAll(`{${key}}`, part), value);

function Section({ title, icon: Icon, children }: { title: string; icon: typeof Server; children: React.ReactNode }) {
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
      </div>

      <AsyncSection state={state}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          </div>





        </div>}
      </AsyncSection>
    </div>
  );
}
