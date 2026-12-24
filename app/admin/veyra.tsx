import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, ExternalLink, RefreshCw } from "lucide-react";
import { api } from "../api/client";
import { useApi } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { Card, PageHeader } from "../clientarea/ui";
import { usePreferences } from "../i18n/context";
import { veyraCopy as copy } from "./veyra";

/**
 * Yönetim alanı "Veyra" sayfası: Veyra bu sayfanın içinde, yan panelde açılır (split view).
 * Bağlantı 60 sn ömürlü ve tek kullanımlıktır; gömülü pencere onu hemen tüketir. Veyra salt okunur olduğu için
 * açık yönetici kilidi yeter (API: /admin/veyra/open). Veyra yalnız bu panelin kökenlerinden çerçevelenebilir
 * (Veyra: VEYRA_FRAME_ANCESTORS; panel CSP frame-src: veyra.deployvera.com).
 */
export default function AdminVeyra() {
  const { pick, lang } = usePreferences();
  const status = useApi(() => api.adminVeyraStatus(), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | string | null>(null);
  const [frameUrl, setFrameUrl] = useState<string | null>(null);
  const opened = useRef(false);
  const enabled = status.data?.enabled !== false;

  const connect = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const { url } = await api.adminVeyraOpen();
      setFrameUrl(url);
    } catch (caught) {
      setError(apiMessage(caught) ?? pick(copy.failed));
    } finally {
      setBusy(false);
    }
  }, [pick]);

  // Sayfa açılınca bir kez bağlan (durum yüklendikten ve Veyra açıkken).
  useEffect(() => {
    if (opened.current || !status.data?.enabled) return;
    opened.current = true;
    void connect();
  }, [status.data?.enabled, connect]);

  const openInNewTab = async () => {
    // Boş sekme tıklama anında açılır (açılır pencere engelleyicisi); tek kullanımlık yeni bağlantı sonra atanır.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const { url } = await api.adminVeyraOpen();
      if (!tab) {
        setError(pick(copy.popup));
        return;
      }
      tab.location.href = url;
    } catch (caught) {
      tab?.close();
      setError(apiMessage(caught) ?? pick(copy.failed));
    }
  };

  const when = (value: string | null) => (value ? new Date(value).toLocaleString(lang) : pick(copy.never));

  return (
    <div className="space-y-4">
      <PageHeader
        title={pick(copy.title)}
        description={pick(copy.lead)}
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void connect()} disabled={busy || !enabled} className="nv-btn nv-btn-secondary">
              <RefreshCw size={15} className={busy ? "animate-spin" : undefined} />
              {busy ? pick(copy.opening) : pick(copy.reload)}
            </button>
            <button type="button" onClick={() => void openInNewTab()} disabled={!enabled} className="nv-btn nv-btn-secondary">
              <ExternalLink size={15} />
              {pick(copy.newTab)}
            </button>
          </div>
        }
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {typeof error === "string" ? error : pick(copy.failed)}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <Card className="h-fit p-5">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <Bot size={20} />
            </span>
            <div className="min-w-0 space-y-3 text-sm text-fg-muted">
              <p>{enabled ? pick(copy.note) : pick(copy.disabled)}</p>
              <h2 className="text-sm font-semibold text-fg">{pick(copy.tokens)}</h2>
              {status.data && status.data.tokens.filter((token) => !token.revokedAt).length === 0 && <p>{pick(copy.noTokens)}</p>}
              <ul className="space-y-2">
                {(status.data?.tokens ?? []).map((token) => (
                  <li key={token.id} className="rounded-lg border border-panel-border px-3 py-2 text-xs">
                    <span className="font-mono text-fg">{token.prefix}…</span>{" "}
                    {token.revokedAt ? <span>({pick(copy.revoked)})</span> : null}
                    <div>{pick(copy.expires)}: {when(token.expiresAt)}</div>
                    <div>{pick(copy.lastUsed)}: {when(token.lastUsedAt)}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
        <div className="min-h-[32rem] overflow-hidden rounded-2xl border border-panel-border bg-panel lg:h-[calc(100vh-11rem)]">
          {frameUrl ? (
            <iframe
              key={frameUrl}
              src={frameUrl}
              title={pick(copy.frameTitle)}
              className="h-full min-h-[32rem] w-full border-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-full min-h-[32rem] items-center justify-center text-sm text-fg-muted">
              {enabled ? (busy ? pick(copy.opening) : pick(copy.reload)) : pick(copy.disabled)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
