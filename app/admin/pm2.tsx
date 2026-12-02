import { Cpu, RefreshCw, X } from "lucide-react";
import { useApi, usePolling } from "../api/use-api";
import { apiMessage } from "../api/errors";
import { confirmAction } from "../components/confirmation-dialog";
import { usePreferences } from "../i18n/context";
import { brandName } from "../lib/brand";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";
import { PM2_LABEL } from "./admin-nav";

export function meta() {
  return [{ title: `${PM2_LABEL.tr} — ${brandName()}` }, { name: "robots", content: "noindex, nofollow" }];
}

const copy = {
  name: { tr: "Ad", en: "Name", de: "Name", fr: "Nom", zh: "名称" },
  actions: { tr: "İşlemler", en: "Actions", de: "Aktionen", fr: "Actions", zh: "操作" },
  restart: { tr: "Yeniden başlat", en: "Restart", de: "Neu starten", fr: "Redémarrer", zh: "重启" },
  reload: { tr: "Yeniden yükle", en: "Reload", de: "Neu laden", fr: "Recharger", zh: "重新加载" },
  stop: { tr: "Durdur", en: "Stop", de: "Stoppen", fr: "Arrêter", zh: "停止" },
  start: { tr: "Başlat", en: "Start", de: "Starten", fr: "Démarrer", zh: "启动" },
  logs: { tr: "Loglar", en: "Logs", de: "Logs", fr: "Journaux", zh: "日志" },
  confirmStop: { tr: "Servis durdurulsun mu? Çalışan kullanıcılar etkilenebilir.", en: "Stop this service? Running users may be affected.", de: "Dienst stoppen? Aktive Nutzer können betroffen sein.", fr: "Arrêter ce service ? Les utilisateurs actifs peuvent être affectés.", zh: "停止该服务？正在使用的用户可能受影响。" },
  bridgeTitle: { tr: "PM2 köprüsü yapılandırılmamış", en: "PM2 bridge is not configured", de: "PM2-Brücke ist nicht konfiguriert", fr: "Le pont PM2 n’est pas configuré", zh: "尚未配置 PM2 桥接" },
  bridgeHint: { tr: "Kurulum rehberindeki “PM2 köprüsü” bölümüne bakın (docs/ops/INTERNAL-WORKSPACE.md).", en: "See the “PM2 bridge” section of the install guide (docs/ops/INTERNAL-WORKSPACE.md).", de: "Siehe Abschnitt „PM2-Brücke“ im Installationsleitfaden (docs/ops/INTERNAL-WORKSPACE.md).", fr: "Voir la section « Pont PM2 » du guide d’installation (docs/ops/INTERNAL-WORKSPACE.md).", zh: "请参阅安装指南中的“PM2 桥接”一节（docs/ops/INTERNAL-WORKSPACE.md）。" },
  refresh: { tr: "Yenile", en: "Refresh", de: "Aktualisieren", fr: "Actualiser", zh: "刷新" },
  close: { tr: "Kapat", en: "Close", de: "Schließen", fr: "Fermer", zh: "关闭" },
  noLines: { tr: "(boş)", en: "(empty)", de: "(leer)", fr: "(vide)", zh: "（空）" },
};

  const { pick, t } = usePreferences();
  const [tab, setTab] = useState<"out" | "err">("out");
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const lines = state.data ? state.data[tab] : [];
  return (
      <div className="flex items-center justify-between gap-3 border-b border-panel-border px-5 py-4">
        <div className="flex items-center gap-2">
          <button type="button" className="adm-btn" onClick={() => void state.reload()}><RefreshCw size={13} aria-hidden="true" />{pick(copy.refresh)}</button>
          <button type="button" className="adm-icon-btn" onClick={onClose} aria-label={pick(copy.close)}><X size={16} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4">
        {state.error ? <p className="text-sm text-danger">{t(state.error.key)}</p>
          : state.loading && !state.data ? <p className="text-sm text-panel-muted">…</p>
      </div>
    </aside>
  );
}

  const { pick, t } = usePreferences();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // Sekme görünürken 10 sn'de bir yenilenir (usePolling gizli sekmeyi atlar).

    setActionError(null);
    try {
      await state.reload();
    } catch (caught) {
      setActionError(t(apiMessage(caught).key));
    } finally {
      setBusy(null);
    }
  };

  }

  return (
      {actionError && <p role="alert" className="text-sm text-danger">{actionError}</p>}
      <AsyncSection
        state={state}
      >
          <Card className="overflow-x-auto">
            <table className="adm-table-fixed">
              <thead>
                <tr>
                    <th key={label.en} scope="col" className="text-left">{pick(label)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                  return (
                      <td>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </AsyncSection>
    </div>
  );
}
