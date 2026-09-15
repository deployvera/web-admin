import { useEffect, useState } from "react";
import {
  adminUnlockMillisRemaining,
  api,
  clearAdminSecurity,
  HostingApiError,
  ensureAccessToken,
  syncAdminSecurityFromPeers,
} from "../api/client";
import { ReauthProvider } from "./use-reauth";
import { apiMessage, type ApiMessage } from "../api/errors";
import { readSessionHint } from "../api/session";
import { usePreferences } from "../i18n/context";
import "../clientarea/com.css";
import "../clientarea/client-panel.css";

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

function NotFound() {
}

export default function AdminLayout() {
  const location = useLocation();
  const [access, setAccess] = useState<Access>("checking");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // Oturum yoksa hiç sormaya gerek yok — yine 404 gösteriyoruz ki
      // "giriş yapsan görürsün" ipucu bile verilmesin.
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

    setBusy(true);
    setError(null);
    try {
      // Aynı sekmede yenileme yapılsa da sunucunun verdiği süre boyunca açık kalır.
      setAccess("granted");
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
            {t("ad.setupTitle")}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-panel-muted">
            {t("ad.setupLead")}
          </p>
            {t("mfa.start")}
          </Link>
          <Link
            to="/clientarea"
          >
            {t("ad.backToPanel")}
          </Link>
        </div>
      </main>
    );
  }

  if (access === "locked") {
    return (
            {t("ad.unlockTitle")}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-panel-muted">
          </p>

          <form
            method="post"
            className="mt-5 space-y-3"
          >

            {error && (
                {t(error.key, error.vars)}
              </p>
            )}

            <button
              type="submit"
            >
              {t("ad.unlock")}
            </button>
          </form>

          <Link
            to="/clientarea"
          >
            {t("ad.backToPanel")}
          </Link>
        </div>
      </main>
    );
  }



  );
}
