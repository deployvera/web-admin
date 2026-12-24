import { useEffect, useState } from "react";
import { ExternalLink, Globe2 } from "lucide-react";
import { adminActionIntent, api, HostingApiError } from "../api/client";
import { useApi } from "../api/use-api";
import { apiMessage } from "../api/errors";
import { confirmAction } from "../components/confirmation-dialog";
import { usePreferences } from "../i18n/context";
import { safeExternalUrl } from "../lib/safe-external-url";
import { Card } from "../clientarea/ui";
import { isReauthCancelled, useReauth } from "./use-reauth";
import {
  checkPublicLabel, defaultPublicLabel, fill, publicAccessCopy as copy, publicAccessErrorText, publicUrlFor, publicUrlFromHost,
} from "../shared/public-access";

/**
 * Yönetici: uygulamayı dış ağa (internete) açar/kapatır. Yalnız Internal kurulumunda çizilir
 * (çağıran `internalMode` ile sınar). Durum `/admin/public-apps` listesinden okunur; yazma işlem kanıtı ister.
 */
export function PublicAccessCard({ deploymentId, name, internalUrl, unsupported = false }: {
  deploymentId: string;
  name: string;
  internalUrl: string | null;
  /** Compose/servis/devralınmış/erişimi kapalı kaynak: düğmeler gizlenir. */
  unsupported?: boolean;
}) {
  const { pick, t } = usePreferences();
  const { ensureReauth } = useReauth();
  const state = useApi(async () => (await api.adminPublicApps()).apps.find((app) => app.id === deploymentId) ?? null, [deploymentId]);
  const current = state.data ?? null;
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { if (current?.publicDomain) setLabel(current.publicDomain.split(".")[0]); }, [current?.publicDomain]);

  const check = checkPublicLabel(label);
  const effective = check === "empty" ? defaultPublicLabel(internalUrl, name) : label.trim().toLowerCase();
  const labelProblem = check === "invalid" ? "PUBLIC_SUBDOMAIN_INVALID" : check === "reserved" ? "PUBLIC_SUBDOMAIN_RESERVED" : null;
  const previewUrl = publicUrlFor(effective);
  const liveUrl = publicUrlFromHost(current?.publicDomain);
  const liveHref = liveUrl ? safeExternalUrl(liveUrl) : null;

  const failure = (caught: unknown) => {
    const code = caught instanceof HostingApiError ? caught.code : undefined;
    const text = publicAccessErrorText(code);
    if (code === "PUBLIC_SUBDOMAIN_TAKEN" && caught instanceof HostingApiError && caught.suggestion) {
      setLabel(caught.suggestion);
      return `${pick(copy.errors.PUBLIC_SUBDOMAIN_TAKEN)} ${caught.suggestion}`;
    }
    return text ? pick(text) : t(apiMessage(caught).key);
  };

  const run = async (enabled: boolean) => {
    if (busy || (enabled && labelProblem)) return;
    const prompt = enabled ? fill(pick(copy.confirmOpen), { url: previewUrl }) : pick(copy.confirmClose);
    if (!(await confirmAction(prompt))) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await ensureReauth(adminActionIntent.deploymentPublicAccess(deploymentId));
      await api.adminSetPublicAccess(deploymentId, enabled ? { enabled, subdomain: check === "empty" ? undefined : effective } : { enabled });
      setMessage(pick(enabled ? copy.opened : copy.closedDone));
      if (!enabled) setLabel("");
      await state.reload();
    } catch (caught) {
      if (!isReauthCancelled(caught)) setError(failure(caught));
    } finally { setBusy(false); }
  };

  return (
    <Card className="p-5" data-testid="public-access-card">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-accent/10 p-2 text-accent"><Globe2 size={18} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-medium text-fg">{pick(copy.title)}</h2>
          <p className="mt-1 text-xs text-panel-muted" role="status">{pick(current ? copy.open : copy.closedAdmin)}</p>
          {internalUrl && <p className="mt-2 break-all text-xs text-panel-muted">{pick(copy.internalAddress)}: <span className="font-mono">{internalUrl}</span></p>}
          {liveHref && (
            <p className="mt-1 text-xs">
              <span className="text-panel-muted">{pick(copy.publicAddress)}: </span>
              <a href={liveHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all font-mono text-accent hover:underline">{liveUrl}<ExternalLink size={11} aria-hidden="true" /></a>
            </p>
          )}
          {unsupported ? (
            <p className="mt-3 text-xs text-panel-muted">{pick(copy.unsupported)}</p>
          ) : (
            <div className="mt-3 space-y-2">
              <label className="block text-xs font-medium text-panel-muted">{pick(copy.subdomain)}
                <input value={label} maxLength={40} onChange={(event) => setLabel(event.target.value)} placeholder={defaultPublicLabel(internalUrl, name)} aria-invalid={Boolean(labelProblem)} className="adm-input mt-1.5 block w-full max-w-sm font-mono" />
              </label>
              <p className="text-xs text-panel-muted">{pick(copy.subdomainHint)}</p>
              <p className="text-xs text-panel-muted">{pick(copy.willCreate)}: <span className="break-all font-mono text-fg">{previewUrl}</span></p>
              {labelProblem && <p role="alert" className="text-xs text-danger">{pick(copy.errors[labelProblem])}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy || Boolean(labelProblem) || state.loading} onClick={() => void run(true)} className="nv-btn nv-btn-primary panel-btn-sm">{pick(current ? copy.changeButton : copy.openButton)}</button>
                {current && <button type="button" disabled={busy} onClick={() => void run(false)} className="nv-btn nv-btn-ghost panel-btn-sm">{pick(copy.closeButton)}</button>}
              </div>
            </div>
          )}
          {message && <p role="status" className="mt-2 text-xs text-success">{message}</p>}
          {error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}
        </div>
      </div>
    </Card>
  );
}
