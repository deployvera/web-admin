import { useState } from "react";
import QRCode from "qrcode";
import { QrCode, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { adminActionIntent, api } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { Card, PageHeader } from "../clientarea/ui";
import { usePreferences } from "../i18n/context";
import { isReauthCancelled, useReauth } from "./use-reauth";

type Pairing = { code: string; expiresAt: string; imageUrl: string };

export default function AdminMobileDevices() {
  const { ensureReauth } = useReauth();
  const { t } = usePreferences();
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  const createPairing = async () => {
    setBusy(true);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.mobileDevicePairing());
      const { pairing: created } = await api.adminMobileDevicePairing();
      const imageUrl = await QRCode.toDataURL(
        `adminvera://pair?code=${encodeURIComponent(created.code)}`,
        { errorCorrectionLevel: "M", margin: 1, width: 320 },
      );
      setPairing({ ...created, imageUrl });
    } catch (caught) {
      if (!isReauthCancelled(caught)) setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mobil cihaz"
        description="AdminVera uygulamasını bu yönetici hesabıyla tek kullanımlık QR kodu üzerinden eşleyin."
        action={
          <button
            type="button"
            onClick={() => void createPairing()}
            disabled={busy}
            className="nv-btn nv-btn-primary"
          >
            {busy ? <RefreshCw size={15} className="animate-spin" /> : <QrCode size={15} />}
            {pairing ? "Yeni QR oluştur" : "QR oluştur"}
          </button>
        }
      />

      <Card className="max-w-2xl p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Smartphone size={20} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-fg">Güvenli, tek kullanımlık eşleştirme</h2>
            <p className="mt-1 text-sm leading-relaxed text-panel-muted">
              Yeni QR üretildiğinde açık olan önceki QR anında geçersizleşir. Kod 10 dakika içinde yalnızca bir kez kullanılabilir.
              İşlem bilgisi yönetici bildirim e-postasına gönderilir; QR kodunun kendisi e-postaya yazılmaz.
            </p>
          </div>
        </div>

        {error && <p role="alert" className="mt-5 text-sm text-danger">{t(error.key, error.vars)}</p>}

        {pairing ? (
          <div className="mt-6 grid gap-6 border-t border-panel-border pt-6 sm:grid-cols-[auto_1fr] sm:items-center">
            <img
              src={pairing.imageUrl}
              width={240}
              height={240}
              alt="AdminVera eşleştirme QR kodu"
              className="rounded-xl border border-panel-border bg-white p-2"
            />
            <div>
              <p className="text-sm font-medium text-fg">AdminVera’da “QR tara” seçeneğini açıp kodu okutun.</p>
              <p className="mt-2 text-sm text-panel-muted">
                Son kullanım: {new Date(pairing.expiresAt).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}
              </p>
              <code className="mt-4 block select-all break-all rounded-xl border border-panel-border bg-panel-bg px-3 py-2 text-xs text-fg">
                {pairing.code}
              </code>
              <p className="mt-2 text-xs text-panel-muted">Kamera kullanılamazsa bu kodu uygulamaya elle girebilirsiniz.</p>
            </div>
          </div>
        ) : (
          <div className="mt-6 rounded-xl border border-dashed border-panel-border p-6 text-center text-sm text-panel-muted">
            <ShieldCheck className="mx-auto mb-3 text-accent" size={24} />
            QR oluşturmak için yönetici kimliğinizi yeniden doğrulamanız istenir.
          </div>
        )}
      </Card>
    </div>
  );
}
