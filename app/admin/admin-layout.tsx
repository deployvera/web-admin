import { useEffect, useState } from "react";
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

    setBusy(true);
    setError(null);
    try {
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

  if (access === "needsMfa") {
    return (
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
