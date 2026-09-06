import { useEffect, useState } from "react";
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


function NotFound() {
}

export default function AdminLayout() {
  const location = useLocation();
  const [access, setAccess] = useState<Access>("checking");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // Oturum yoksa hiç sormaya gerek yok — yine 404 gösteriyoruz ki
      // "giriş yapsan görürsün" ipucu bile verilmesin.
        if (!cancelled) setAccess("denied");
        return;
      }


      try {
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

  }

            {t("ad.title")}


            >
        </div>

        <Outlet />
  );
}
