import { Radio, RefreshCw, Terminal } from "lucide-react";
import { api } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { LogOutput } from "../clientarea/deployments/log-output";
import { usePreferences } from "../i18n/context";

const copy = {
  title: { tr: "Canlı uygulama logu", en: "Live application log",
 de: "Live-Anwendungsprotokoll",
 fr: "Journal des applications en direct", zh: "实时应用日志" },
  lead: { tr: "Çalışan konteynerin son 500 satırı 8 saniyede bir yenilenir.", en: "The latest 500 lines from the running container refresh every 8 seconds.",
 de: "Die neuesten 500 Linien aus dem laufenden Container erfrischen sich alle 8 Sekunden.",
 fr: "Les 500 dernières lignes du conteneur courant se rafraîchissent toutes les 8 secondes.", zh: "运行中容器的最新 500 行日志每 8 秒刷新一次。" },
  live: { tr: "Canlı takip", en: "Live follow",
 de: "Live verfolgen",
 fr: "Suivre en direct", zh: "实时跟踪" },
  empty: { tr: "Henüz çalışma logu yok. Uygulama derleniyorsa önce aşağıdaki derleme kaydını açın.", en: "No runtime log yet. If the app is building, open the build log below first.",
 de: "Noch kein Laufzeitprotokoll. Wenn die App baut, öffnen Sie zuerst das Build-Log unten.",
 fr: "Pas encore de journal d'exécution. Si l'application est en construction, ouvrez d'abord le journal de construction ci-dessous.", zh: "暂无运行日志。如果应用仍在构建，请先打开下方构建日志。" },
  error: { tr: "Çalışma logu alınamadı. Dağıtımın oluşturulduğunu ve Coolify bağlantısını kontrol edin.", en: "Runtime logs could not be loaded. Check that the deployment exists and Coolify is connected.",
 de: "Laufzeitprotokolle konnten nicht geladen werden. Überprüfen Sie, ob die Bereitstellung existiert und Coolify angeschlossen ist.",
 fr: "Les journaux d'exécution ne peuvent pas être chargés. Vérifiez que le déploiement existe et Coolify est connecté.", zh: "无法加载运行日志，请检查部署是否存在以及 Coolify 连接。" },
  updated: { tr: "Son güncelleme", en: "Last update",
 de: "Letzte Aktualisierung",
 fr: "Dernière mise à jour", zh: "最后更新" },
};

function unwrapLogs(value: { logs?: string } | string) {
  return typeof value === "string" ? value : value?.logs ?? "";
}

export function AdminRuntimeLogs({ deploymentId }: { deploymentId: string }) {
  const { pick, lang } = usePreferences();
  const state = useApi(async () => {
    const result = await api.adminDeploymentLogs(deploymentId, 500);
    return unwrapLogs(result.logs);
  }, [deploymentId], { keepDataOnError: true });

  // Açık terminal gerçek zamanlı operasyon görünümü olarak kullanılır.
  // Arka plan sekmesinde usePolling otomatik olarak istek göndermeyi keser.
  usePolling(() => void state.refresh(), 8_000);

  return (
    <section className="adm-terminal border-t border-panel-border bg-[#06080b]" aria-label={pick(copy.title)}>
      <div className="flex flex-col gap-3 border-b border-[#1b2028] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-brand ring-1 ring-white/10">
            <Terminal size={15} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-semibold text-[#f2f5f7]">{pick(copy.title)}</h3>
              <span className="adm-pill adm-pill-ok">
                <Radio size={10} className="animate-pulse" />{pick(copy.live)}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#8d98a5]">{pick(copy.lead)}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-[10px] text-[#8d98a5]">
          {state.lastLoadedAt && (
            <span>{pick(copy.updated)}: {new Date(state.lastLoadedAt).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
          )}
          <button
            type="button"
            onClick={() => void state.reload()}
            disabled={state.loading}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2e3541] text-[#b6c0ca] transition hover:border-brand/50 hover:text-brand disabled:opacity-50"
            aria-label={pick({ tr: "Logu yenile", en: "Refresh log",
 de: "Protokoll aktualisieren",
 fr: "Rafraîchir le journal", zh: "刷新日志" })}
          >
            <RefreshCw size={13} className={state.loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>
      <LogOutput className="log-dark max-h-[34rem] min-h-48 overflow-auto whitespace-pre-wrap break-words p-5 font-mono text-[11px] leading-relaxed text-[#d7dde3]">
        {state.error ? pick(copy.error) : state.data?.trim() || (state.loading ? pick({ tr: "Log yükleniyor…", en: "Loading logs…",
 de: "Protokolle werden geladen...",
 fr: "Chargement des journaux...", zh: "正在加载日志…" }) : pick(copy.empty))}
      </LogOutput>
    </section>
  );
}
