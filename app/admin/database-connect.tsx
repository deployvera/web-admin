import { useState } from "react";
import { PlugZap } from "lucide-react";
import { adminActionIntent, api } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import { isReauthCancelled, useReauth } from "./use-reauth";

const copy = {
  connect: { tr: "Veritabanına bağlan", en: "Connect to database", de: "Mit Datenbank verbinden", fr: "Se connecter à la base", zh: "连接数据库" },
  connecting: { tr: "Bağlanıyor…", en: "Connecting…", de: "Verbinde…", fr: "Connexion…", zh: "正在连接…" },
};

/**
 * Yönetici, müşterinin yönetilen veritabanına tarayıcı aracıyla bağlanır (Adminer / phpMyAdmin / Mongo / Redis).
 * Bağlantı sırrı tarayıcıya gelmez; API kısa ömürlü tek kullanımlık bilet döndürür ve bağlantı denetim günlüğüne yazılır.
 * Pop-up engelleyiciye takılmamak için sekme tıklamada, ağ çağrısından önce açılır.
 */
export function AdminDatabaseConnect({ id }: { id: string }) {
  const { pick, t } = usePreferences();
  const { ensureReauth } = useReauth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  const connect = async () => {
    setError(null);
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    setPending(true);
    try {
      await ensureReauth(adminActionIntent.managedDatabaseSession(id));
      const { url } = await api.adminManagedDatabaseSession(id);
      if (tab) tab.location.href = url;
      else window.open(url, "_blank", "noopener,noreferrer");
    } catch (caught) {
      tab?.close();
      if (!isReauthCancelled(caught)) setError(apiMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return <div>
    <button type="button" disabled={pending} onClick={() => void connect()} className="mt-2 inline-flex items-center gap-1.5 text-xs font-normal text-accent disabled:opacity-60">
      <PlugZap size={13} />{pending ? pick(copy.connecting) : pick(copy.connect)}
    </button>
    {error && <p role="alert" className="mt-2 text-xs text-danger">{t(error.key, error.vars)}</p>}
  </div>;
}
