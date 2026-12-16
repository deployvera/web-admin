import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router";
import { Lock } from "lucide-react";
import {
  adminUnlockMillisRemaining,
  api,
  clearAdminSecurity,
  HostingApiError,
  ensureAccessToken,
  syncAdminSecurityFromPeers,
  subscribeAdminSecurity,
} from "../api/client";
import { ReauthProvider } from "./use-reauth";
import OtpInput, { EMPTY_OTP } from "../auth/otp-input";
import { unlockAdminArea } from "../api/admin-unlock";
import { apiMessage, type ApiMessage } from "../api/errors";
import { readSessionHint } from "../api/session";
import { usePreferences } from "../i18n/context";
import { PanelErrorShell } from "../components/panel-error-shell";
import { brandName } from "../lib/brand";
import { AdminShell } from "./admin-shell";
import "../clientarea/com.css";
import "../clientarea/client-panel.css";
import "../clientarea/shell.css";
import "./admin.css";
import { isInternalBlockedPath, isInternalOnlyPath } from "../lib/internal-access";
import { internalMode as internalBuild } from "../lib/internal-mode";

/**
 * Yönetim alanı.
 *
 * Yetkisiz ziyaretçiye bu adres YOKMUŞ gibi görünüyor: uygulamanın kendi
 * 404 ekranının birebir aynısı çiziliyor, "yetkiniz yok" denmiyor. Böylece
 * adresin var olduğu doğrulanmış olmuyor.
 *
 * Ama şunu net söylemek gerekir: adresin gizli olması güvenlik DEĞİLDİR.
 * Bu dosya istemci paketinin parçası; isteyen kaynak koddan yolu bulur.
 * Asıl sınır API tarafındaki rol denetimi — orada da yetkisiz istek 404
 * alıyor. Buradaki kontrol de sunucuya soruyor (çerezdeki role bakmıyor),
 * çünkü çerez kullanıcının elle düzenleyebileceği bir ipucu.
 */

type Access = "checking" | "needsMfa" | "locked" | "granted" | "denied";

/** Kök ErrorBoundary'deki 404 ekranının aynısı (Dahili kurulumda herkese açık site çerçevesi yok). */
function NotFound() {
  return <PanelErrorShell brand={brandName()} lang={usePreferences().lang} notFound signedIn={readSessionHint() !== undefined} />;
}

export default function AdminLayout() {
  const { t, pick } = usePreferences();
  const location = useLocation();
  const [access, setAccess] = useState<Access>("checking");
  const [unlockEpoch, setUnlockEpoch] = useState(0);
  const [code, setCode] = useState("");
  const [digits, setDigits] = useState(EMPTY_OTP);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [password, setPassword] = useState("");
  const [internalMode, setInternalMode] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // Oturum yoksa hiç sormaya gerek yok — yine 404 gösteriyoruz ki
      // "giriş yapsan görürsün" ipucu bile verilmesin.
      if (readSessionHint()?.role !== "admin") {
        if (!cancelled) setAccess("denied");
        return;
      }

      await Promise.all([
        ensureAccessToken(),
        // Yeni sekme açıldığında açık kardeş sekmedeki 30 dakikalık kilit
        // ve 5 dakikalık reauth kanıtını kısa süre bekleyip devral.
        syncAdminSecurityFromPeers(),
      ]);

      try {
        // Bu uç kilit istemez; yetkisiz kullanıcıya yine 404 dönüyor.
        const session = await api.adminSession();
        if (cancelled) return;

        setInternalMode(session.internalMode);
        setMfaRequired(session.mfaEnabled);
        // MFA kurulumu yalnız standart modda zorunludur. Internal modunda
        // sunucu MFA'yı devre dışı sayar ve yönetici parola ile açar.
        if (session.mfaSetupRequired) setAccess("needsMfa");
        else setAccess(session.unlocked ? "granted" : "locked");
      } catch (error) {
        // Sunucu yetkisize 404 döndürüyor; ağ hatasında da açmıyoruz.
        void (error instanceof HostingApiError);
        if (!cancelled) setAccess("denied");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Kilit başka bir yoldan kapanırsa (sunucu jetonu reddetti, süre doldu, başka sekme kilitledi) ekran
  // hemen kilitlenir: önceden yüklenmiş veriler kilitliyken görünür kalmasın. Kardeş sekme yeniden
  // açarsa bu sekme de açılır.
  useEffect(() => subscribeAdminSecurity((event) => {
    setAccess((current) => {
      if (event === "locked" && current === "granted") return "locked";
      if (event === "unlocked" && current === "locked" && adminUnlockMillisRemaining() > 0) return "granted";
      return current;
    });
    setUnlockEpoch((n) => n + 1);
  }), []);

  useEffect(() => {
    if (access !== "granted") return;
    const remaining = adminUnlockMillisRemaining();
    if (remaining <= 0) {
      setAccess("locked");
      return;
    }
    const timer = window.setTimeout(() => {
      clearAdminSecurity();
      setAccess("locked");
    }, remaining);
    // Arka plandaki sekmede zamanlayıcı geç ateşlenebilir (uyku, güç tasarrufu): öne gelince süreyi yeniden denetle.
    const recheck = () => {
      if (adminUnlockMillisRemaining() > 0) return;
      clearAdminSecurity();
      setAccess("locked");
    };
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("focus", recheck);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("focus", recheck);
    };
  }, [access, unlockEpoch]);

  const unlock = async (credential: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    // Gönderilen kod durumda kalmaz; hata olursa yeniden girilir.
    setCode("");
    setDigits(EMPTY_OTP);
    try {
      // Aynı sekmede yenileme yapılsa da sunucunun verdiği süre boyunca açık kalır.
      await unlockAdminArea(credential, internalMode);
      setAccess("granted");
      setPassword("");
    } catch (caught) {
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  if (access === "denied") return <NotFound />;

  // Denetim sürerken boş ekran: kısa bir an "Yönetim" başlığı görünmesi
  // bile bilgi sızdırır.
  if (access === "checking")
    return <div className="min-h-screen bg-panel-bg" />;

  if (access === "needsMfa") {
    return (
      <main className="admin-workspace adm-center">
        <div className="adm-lock-card">
          <p className="nv-mono flex items-center gap-2 text-fg-subtle">
            <Lock size={13} className="text-accent" />
            {t("ad.title")}
          </p>
          <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.03em] text-fg">
            {t("ad.setupTitle")}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-panel-muted">
            {t("ad.setupLead")}
          </p>
          <Link to="/clientarea/settings" className="nv-btn nv-btn-primary mt-5 w-full">
            {t("mfa.start")}
          </Link>
          <Link
            to="/clientarea"
            className="adm-link-muted mt-3 block text-center text-xs"
          >
            {t("ad.backToPanel")}
          </Link>
        </div>
      </main>
    );
  }

  if (access === "locked") {
    return (
      <main className="admin-workspace adm-center">
        <div className="adm-lock-card">
          <p className="nv-mono flex items-center gap-2 text-fg-subtle">
            <Lock size={13} className="text-accent" />
            {t("ad.title")}
          </p>
          <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.03em] text-fg">
            {t("ad.unlockTitle")}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-panel-muted">
            {internalMode
              ? pick({ tr: "Parolanızla yönetim alanının kilidini açın. Kilit 30 dakika açık kalır.", en: "Unlock the admin area with your password. The lock stays open for 30 minutes.", de: "Entsperren Sie den Admin-Bereich mit Ihrem Passwort. Die Sperre bleibt 30 Minuten geöffnet.", fr: "Déverrouillez l’administration avec votre mot de passe. Le déverrouillage dure 30 minutes.", zh: "使用密码解锁管理区域。解锁状态保持 30 分钟。" })
              : t("ad.unlockLead")}
          </p>

          <form
            method="post"
            onSubmit={(event) => {
              event.preventDefault();
              void unlock(internalMode ? password : recoveryMode ? code : digits.join(""));
            }}
            className="mt-5 space-y-3"
          >
            {internalMode ? (
              <input
                type="password"
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t("pc.current")}
                aria-label={t("pc.current")}
                className="adm-input w-full"
              />
            ) : recoveryMode ? (
              <input
                autoComplete="one-time-code"
                autoFocus
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\s/g, ""))}
                placeholder="xxxxx-xxxxx"
                aria-label={t("mfa.code")}
                className="adm-input w-full text-center font-mono text-lg"
              />
            ) : (
              <OtpInput
                digits={digits}
                onChange={setDigits}
                onComplete={(value) => void unlock(value)}
                disabled={busy}
                invalid={Boolean(error)}
                label={t("mfa.code")}
              />
            )}

            {error && (
              <p role="alert" className="text-xs text-danger">
                {t(error.key, error.vars)}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || (internalMode ? !password : (recoveryMode ? code : digits.join("")).length < 6)}
              className="nv-btn nv-btn-primary w-full"
            >
              {t("ad.unlock")}
            </button>

            {!internalMode && (
              <button
                type="button"
                onClick={() => {
                  setRecoveryMode((value) => !value);
                  setCode("");
                  setDigits(EMPTY_OTP);
                }}
                className="adm-link-muted block w-full text-center text-xs"
              >
                {recoveryMode ? t("mfa.backToCode") : t("mfa.useRecovery")}
              </button>
            )}
          </form>

          <Link
            to="/clientarea"
            className="adm-link-muted mt-4 block text-center text-xs"
          >
            {t("ad.backToPanel")}
          </Link>
        </div>
      </main>
    );
  }

  if ((internalMode && isInternalBlockedPath(location.pathname)) || (!internalBuild && !internalMode && isInternalOnlyPath(location.pathname))) {
    return <Navigate to="/tiramisu" replace />;
  }

  const lock = () => {
    void api.adminLock().catch(() => {});
    clearAdminSecurity();
    setAccess("locked");
  };

  return (
    <AdminShell internalMode={internalMode} onLock={lock}>
      <ReauthProvider mfaRequired={mfaRequired}>
        <Outlet />
      </ReauthProvider>
    </AdminShell>
  );
}
