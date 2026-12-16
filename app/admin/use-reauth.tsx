import { createContext, useCallback, useContext, useRef, useState } from "react";
import { X } from "lucide-react";
import { api, hasValidAdminReauth, setAdminReauth, type ReauthIntent } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import OtpInput, { EMPTY_OTP, OTP_LENGTH } from "../auth/otp-input";

/**
 * Admin DEĞİŞİKLİK işlemlerinden önce "şifre + TOTP" ile ikinci onay.
 * Görüntüleme (detay, log) yalnız yönetim kilidiyle açılır; burada şifre
 * sorulmaz (kurucu kararı).
 *
 * Kilit (admin/unlock) zaten 30 dakika açık kalıyor — o pencerede
 * tarayıcı sekmesi başkasının eline geçerse fiyat değiştirebilir, hizmet
 * kapatabilirdi. `ensureReauth(intent)` her değişiklikten HEMEN önce
 * çağrılır: geçerli bir onay varsa anında döner, yoksa modal açıp
 * bekler. Onay reddedilirse (yanlış şifre/kod, vazgeçme) çağıran taraf
 * işlemi hiç göndermez.
 */

type ReauthContextValue = {
  ensureReauth: (intent?: ReauthIntent) => Promise<void>;
};

const ReauthContext = createContext<ReauthContextValue | null>(null);

/** Kullanıcı modalı vazgeçerek kapattı — hata değil, hiç göstermemeli. */
export const isReauthCancelled = (error: unknown) =>
  error instanceof Error && error.message === "REAUTH_CANCELLED";

export function useReauth(): ReauthContextValue {
  const value = useContext(ReauthContext);
  if (!value) throw new Error("useReauth yalnızca <ReauthProvider> içinde kullanılabilir");
  return value;
}

export function ReauthProvider({ children, mfaRequired }: { children: React.ReactNode; mfaRequired: boolean }) {
  const { t, pick } = usePreferences();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [digits, setDigits] = useState(EMPTY_OTP);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  // Bekleyen çağıranın promise'ini burada tutuyoruz; modal kapanınca
  // resolve/reject edilir.
  const pending = useRef<{
    promise: Promise<void>;
    resolve: () => void;
    reject: (reason: Error) => void;
    intent?: ReauthIntent;
  } | null>(null);

  const closeAndReject = useCallback(() => {
    pending.current?.reject(new Error("REAUTH_CANCELLED"));
    pending.current = null;
    setOpen(false);
    setPassword("");
    setDigits(EMPTY_OTP);
    setError(null);
  }, []);

  const startReauth = useCallback((intent?: ReauthIntent) => {
    let resolvePromise!: () => void;
    let rejectPromise!: (reason: Error) => void;
    const promise = new Promise<void>((resolve, reject) => {
      resolvePromise = resolve;
      rejectPromise = reject;
    });
    pending.current = {
      promise,
      resolve: resolvePromise,
      reject: rejectPromise,
      intent,
    };
    setError(null);
    setOpen(true);
    return promise;
  }, []);

  const ensureReauth = useCallback((intent?: ReauthIntent) => {
    if (hasValidAdminReauth(intent)) return Promise.resolve();

    const current = pending.current;
    if (current) {
      const sameIntent = current.intent?.method === intent?.method
        && current.intent?.path === intent?.path;
      // Otomatik log/derleme yenilemeleri aynı anda çalışabilir. Aynı
      // doğrulama gereksinimi için tek modal ve tek promise paylaşılır.
      if (sameIntent) return current.promise;

      // Farklı bir hassas işlem mevcut doğrulamanın üzerine yazılmaz;
      // ilk doğrulama tamamlandıktan sonra kendi kapsamı kontrol edilir.
      return current.promise.then(() => {
        if (hasValidAdminReauth(intent)) return;
        return startReauth(intent);
      });
    }

    return startReauth(intent);
  }, [startReauth]);

  const submit = async (code: string) => {
    if (busy || !password) return;
    setBusy(true);
    setError(null);
    setDigits(EMPTY_OTP);
    try {
      const intent = pending.current?.intent;
      const result = await api.adminReauth(password, code, intent);
      setAdminReauth(result.token, result.expiresInSeconds, intent);
      // İşlem için girilen şifre görüntüleme onayını da tazeler; işlemden
      // sonra sayfa yenilenirken şifre yeniden sorulmaz.
      if (intent && result.view) setAdminReauth(result.view.token, result.view.expiresInSeconds);
      pending.current?.resolve();
      pending.current = null;
      setOpen(false);
      setPassword("");
      setDigits(EMPTY_OTP);
    } catch (caught) {
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ReauthContext.Provider value={{ ensureReauth }}>
      {children}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="panel-modal-surface w-full max-w-sm rounded-2xl border border-panel-border bg-panel-card p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-fg">{t("ad.reauthTitle")}</h2>
                <p className="mt-1 text-xs leading-relaxed text-panel-muted">{mfaRequired ? t("ad.reauthHint") : pick({ tr: "Bu bölüm hassas bilgiler veya işlemler içeriyor. Devam etmek için parolanızı tekrar girin.", en: "This area contains sensitive information or actions. Re-enter your password to continue.", de: "Dieser Bereich enthält sensible Informationen oder Aktionen. Geben Sie zum Fortfahren Ihr Passwort erneut ein.", fr: "Cette zone contient des informations ou actions sensibles. Saisissez à nouveau votre mot de passe pour continuer.", zh: "此区域包含敏感信息或操作。请重新输入密码以继续。" })}</p>
              </div>
              <button
                type="button"
                onClick={closeAndReject}
                aria-label={t("common.cancel")}
                className="shrink-0 rounded-lg p-1.5 text-panel-muted transition-colors hover:bg-panel-hover hover:text-fg"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={(event) => { event.preventDefault(); void submit(digits.join("")); }} className="mt-5 space-y-3">
              <div>
                <label className="block text-xs font-medium text-panel-muted">
                  {t("pc.current")}
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  autoFocus
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-panel-border bg-panel-bg px-3.5 py-2.5 text-sm text-fg outline-none transition-colors focus:border-accent/60"
                />
              </div>

              {mfaRequired && (
                <OtpInput
                  digits={digits}
                  onChange={setDigits}
                  onComplete={(code) => void submit(code)}
                  disabled={busy}
                  invalid={Boolean(error)}
                  autoFocus={false}
                  label={t("ad.reauthCode")}
                />
              )}

              {error && <p className="text-xs text-danger">{t(error.key, error.vars)}</p>}

              <button
                type="submit"
                disabled={busy || !password || (mfaRequired && digits.join("").length !== OTP_LENGTH)}
                className="nv-btn nv-btn-primary w-full"
              >
                {busy ? t("auth.pending") : t("ad.reauthConfirm")}
              </button>
            </form>
          </div>
        </div>
      )}
    </ReauthContext.Provider>
  );
}
