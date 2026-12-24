import { useState } from "react";
import { Link } from "react-router";
import { ExternalLink, Globe2 } from "lucide-react";
import { adminActionIntent, api, HostingApiError, type PublicApp } from "../api/client";
import { useApi } from "../api/use-api";
import { apiMessage } from "../api/errors";
import { confirmAction } from "../components/confirmation-dialog";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { brandName } from "../lib/brand";
import { safeExternalUrl } from "../lib/safe-external-url";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";
import { isReauthCancelled, useReauth } from "./use-reauth";
import { pageCopy as page, publicAccessCopy as copy, publicAccessErrorText } from "../shared/public-access";

export function meta() {
  return [{ title: `${page.title.tr} — ${brandName()}` }, { name: "robots", content: "noindex, nofollow" }];
}

const link = (url: string | null) => {
  const href = url ? safeExternalUrl(url) : null;
  return href ? <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all font-mono text-accent hover:underline">{new URL(href).host}<ExternalLink size={12} aria-hidden="true" /></a> : "—";
};

export default function PublicApps() {
  const { pick, t } = usePreferences();
  const { ensureReauth } = useReauth();
  const state = useApi(() => api.adminPublicApps(), []);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const close = async (app: PublicApp) => {
    if (!(await confirmAction(pick(copy.confirmClose)))) return;
    setBusyId(app.id); setError(""); setMessage("");
    try {
      await ensureReauth(adminActionIntent.deploymentPublicAccess(app.id));
      await api.adminSetPublicAccess(app.id, { enabled: false });
      setMessage(pick(copy.closedDone));
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      const text = publicAccessErrorText(caught instanceof HostingApiError ? caught.code : undefined);
      setError(text ? pick(text) : t(apiMessage(caught).key));
    } finally { setBusyId(null); }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={pick(page.title)} description={pick(page.lead)} action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />} />
      {message && <p role="status" className="text-sm text-accent">{message}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <AsyncSection state={state}>
        {(data: { apps: PublicApp[] }) => data.apps.length === 0 ? (
          <EmptyState icon={<Globe2 size={26} />} title={pick(page.empty)} description="" />
        ) : (
          <Card className="overflow-x-auto">
            <table className="adm-table-fixed">
              <caption className="sr-only">{pick(page.title)}</caption>
              <thead>
                <tr>
                  <th>{pick(page.app)}</th><th>{pick(page.owner)}</th><th>{pick(copy.internalAddress)}</th><th>{pick(copy.publicAddress)}</th>
                  <th>{pick(page.exposedAt)}</th><th>{pick(page.exposedBy)}</th><th>{pick(page.actions)}</th>
                </tr>
              </thead>
              <tbody>
                {data.apps.map((app) => (
                  <tr key={app.id}>
                    <td><Link to={`/tiramisu/deployments/${encodeURIComponent(app.id)}`} className="font-medium text-fg hover:text-accent">{app.name}</Link></td>
                    <td>{app.owner.email}</td>
                    <td>{link(app.internalUrl)}</td>
                    <td>{link(app.publicUrl)}</td>
                    <td>{app.exposedAt ? <DateText value={app.exposedAt} withTime /> : "—"}</td>
                    <td>{app.exposedBy?.email ?? "—"}</td>
                    <td><button type="button" className="adm-btn" disabled={busyId !== null} onClick={() => void close(app)}>{pick(copy.closeButton)}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </AsyncSection>
    </div>
  );
}
