import { useEffect, useState } from "react";
import { Link } from "react-router";
import { adminActionIntent, api, type AdminUser } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";
import { isReauthCancelled, useReauth } from "./use-reauth";

const STATUS_TONES: Record<string, string> = {
};

const pilotCopy = {
};

function PilotDialog({ user, onClose, onDone }: { user: AdminUser; onClose: () => void; onDone: () => void }) {
  const { pick, t } = usePreferences();
  const { ensureReauth } = useReauth();
  const [projectName, setProjectName] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [stack, setStack] = useState("");
  const [targetLaunchDate, setTargetLaunchDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.designPartnerPilot(user.id));
      await api.adminGrantDesignPartnerPilot(user.id, {
        projectName: projectName.trim(), repoUrl: repoUrl.trim(),
        stack: stack.trim() || undefined,
        targetLaunchDate: targetLaunchDate || undefined,
      });
      onDone();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <form onSubmit={(event) => void submit(event)} className="w-full max-w-lg rounded-2xl border border-panel-border bg-panel-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="font-semibold text-fg">{pick(pilotCopy.title)}</h2><p className="mt-1 text-xs text-panel-muted">{user.email} · @{user.github_login}</p></div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-panel-muted hover:bg-panel-hover"><X size={16} /></button>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-panel-muted">{pick(pilotCopy.lead)}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
        </div>
      </form>
    </div>
  );
}

/**
 * Şifre sıfırlama kutusu.
 *
 * İki yol var ve ikisi de yerinde: bağlantı göndermek (hiçbir yerde düz
 * metin şifre durmaz — önerilen), ya da geçici şifre atamak (kullanıcıya
 * telefonla söylenecekse). Geçici şifre YALNIZCA burada bir kez görünüyor.
 */
function ResetDialog({
  user,
  onClose,
  onDone,
}: {
  user: AdminUser;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = usePreferences();
  const { ensureReauth } = useReauth();
  const [busy, setBusy] = useState(false);
  const [temp, setTemp] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  const run = async (mode: "link" | "temp") => {
    setBusy(true);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.userPasswordReset(user.id));
      const result = await api.adminResetPassword(user.id, mode);
      if (mode === "temp") setTemp(result.tempPassword ?? null);
      else setSent(true);
      onDone();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-panel-border bg-panel-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-fg">{t("ad.resetPassword")}</h2>
            <p className="mt-1 truncate text-xs text-panel-muted">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.cancel")}
            className="shrink-0 rounded-lg p-1.5 text-panel-muted transition-colors hover:bg-panel-hover hover:text-fg"
          >
            <X size={16} />
          </button>
        </div>

        {temp ? (
          <div className="mt-5">
            <code className="mt-3 block rounded-xl bg-panel-bg p-4 text-center font-mono text-lg text-fg">
              {temp}
            </code>
          </div>
        ) : sent ? (
          <p className="mt-5 text-sm text-fg">{t("ad.resetLinkSent")}</p>
        ) : (
          <>
            <p className="mt-4 text-xs leading-relaxed text-panel-muted">{t("ad.resetHint")}</p>

            <div className="mt-5 space-y-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void run("link")}
              >
                <Link2 size={15} />
                {t("ad.resetLink")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run("temp")}
                className="flex w-full items-center gap-2.5 rounded-xl border border-panel-border px-4 py-2.5 text-sm text-fg transition-colors hover:bg-panel-hover disabled:opacity-50"
              >
                <KeyRound size={15} />
                {t("ad.resetTemp")}
              </button>
            </div>
          </>
        )}

      </div>
    </div>
  );
}

export default function AdminUsers() {
  const { t, pick } = usePreferences();
  const { ensureReauth } = useReauth();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);
  const [resetting, setResetting] = useState<AdminUser | null>(null);
  const [piloting, setPiloting] = useState<AdminUser | null>(null);
  const [scope, setScope] = useState<"VERIFIED" | "PENDING">("VERIFIED");

  // Yazmayı bitirdikten kısa süre sonra aramayı gönderir. Böylece Enter'a
  // gerek kalmaz, fakat her tuş vuruşunda API'ye istek de yağdırılmaz.
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const state = useApi(() => api.adminUsers(query || undefined, scope).then((r) => r.users), [query, scope]);

  const toggleStatus = async (user: AdminUser) => {
    const next = user.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    setBusy(user.id);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.userStatus(user.id));
      await api.adminSetUserStatus(user.id, next);
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  return (
      <PageHeader
        title={t("ad.users")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />



      <AsyncSection state={state}>
        )}
      </AsyncSection>

      {resetting && (
        <ResetDialog
          user={resetting}
          onClose={() => setResetting(null)}
          onDone={() => void state.reload()}
        />
      )}
    </div>
  );
}
