import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  GitCommit,
  History,
  LoaderCircle,
  XCircle,
} from "lucide-react";
import { BuildFailureNotice } from "../clientarea/deployments/build-failure";
import { HistoryPager } from "../clientarea/deployments/history-pager";
import { api, type ApiBuild } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { DateText } from "../components/datetime";
import { formatDuration } from "../i18n/datetime";
import { usePreferences } from "../i18n/context";
import { LogOutput } from "../clientarea/deployments/log-output";

const tone: Record<string, string> = {
  finished: "text-success",
  failed: "text-danger",
  in_progress: "text-blue",
  running: "text-blue",
  queued: "text-warning",
  cancelled: "text-panel-muted",
};

const labels: Record<string, { tr: string; en: string; zh: string; de?: string; fr?: string }> = {
  finished: { tr: "Başarılı", en: "Succeeded",
 de: "Erfolgreich",
 fr: "Réussi", zh: "成功" },
  failed: { tr: "Başarısız", en: "Failed",
 de: "fehlgeschlagen",
 fr: "Échec", zh: "失败" },
  in_progress: { tr: "Sürüyor", en: "Running",
 de: "Wird ausgeführt",
 fr: "En cours", zh: "进行中" },
  running: { tr: "Sürüyor", en: "Running",
 de: "Wird ausgeführt",
 fr: "En cours", zh: "进行中" },
  queued: { tr: "Kuyrukta", en: "Queued",
 de: "In Warteschlange",
 fr: "En attente", zh: "排队中" },
  cancelled: { tr: "İptal", en: "Cancelled",
 de: "Annulliert",
 fr: "Annulé", zh: "已取消" },
};

const activeBuild = (status: string) => ["in_progress", "running", "queued"].includes(status);

function BuildStatusIcon({ status }: { status: string }) {
  if (status === "finished") return <CheckCircle2 size={14} />;
  if (status === "failed") return <XCircle size={14} />;
  if (status === "cancelled") return <Ban size={14} />;
  if (status === "queued") return <Clock3 size={14} />;
  return <LoaderCircle size={14} className="animate-spin" />;
}

function AdminBuildRow({ deploymentId, build, defaultOpen = false }: { deploymentId: string; build: ApiBuild; defaultOpen?: boolean }) {
  const { pick, lang } = usePreferences();
  const [open, setOpen] = useState(defaultOpen);
  const [log, setLog] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const commitMessage = build.commitMessage?.replace(/\s+/g, " ").trim() || null;

  const loadLog = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const result = await api.adminDeploymentBuild(deploymentId, build.id);
      // Yalnız React text child olarak çizilir; HTML yürütülmez.
      setLog(String(result.build.log || ""));
    } catch (error) {
      setFailed(true);
      // Başarısız isteği effect'in sonsuz döngüde tekrar etmesini engeller;
      // liste yenilendiğinde bileşen yeniden oluşturulup tekrar denenebilir.
      setLog("");
    } finally {
      setLoading(false);
    }
  }, [build.id, deploymentId]);

  useEffect(() => {
    if (open && log === null && !loading) void loadLog();
  }, [open, log, loading, loadLog]);

  // Devam eden derlemede açılmış terminali güncel tut. Coolify tamamlanınca
  // üst liste de yenilenir ve son log bir kez daha alınır.
  usePolling(() => void loadLog(), 8_000, open && activeBuild(build.status));

  const status = labels[build.status] ? pick(labels[build.status]) : build.status;
  return (
    <div className="border-t border-panel-border first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-panel-bg/60"
      >
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        <span className={`inline-flex w-24 shrink-0 items-center gap-1.5 text-xs font-semibold ${tone[build.status] || "text-panel-muted"}`}>
          <BuildStatusIcon status={build.status} />{status}
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
          {build.commit && (
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-fg">
              <GitCommit size={12} className="text-panel-muted" />
              {build.commit}
            </span>
          )}
          {build.commit && commitMessage && <span className="text-fg-subtle">—</span>}
          <span className="truncate text-panel-muted" title={commitMessage || undefined}>
            {commitMessage || (build.startedAt ? <DateText value={build.startedAt} withTime /> : "—")}
          </span>
        </span>
        <span className="w-20 shrink-0 text-right text-xs text-fg">
          {build.durationSeconds === null ? "—" : formatDuration(build.durationSeconds, lang)}
        </span>
      </button>
      {open && (
        <div className="border-t border-panel-border bg-[#06080b]">
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-3 text-[11px] text-[#8d98a5]">
            <span>{build.trigger}</span>
            {build.startedAt && <DateText value={build.startedAt} withTime />}
            {build.forceRebuild && <span>{pick({ tr: "Önbelleksiz derleme", en: "Forced rebuild",
 de: "Erzwungener Wiederaufbau",
 fr: "Reconstruction forcée", zh: "强制重新构建" })}</span>}
          </div>
          {/* Neden günlükten sunucuda çıkarılır; günlük kilitliyken de görünür. */}
          {build.status === "failed" && (
            <div className="px-4 pt-1">
              <BuildFailureNotice diagnosis={build.failureDiagnosis || { code: "unknown", confidence: "possible" }} expanded />
            </div>
          )}
          <LogOutput className="log-dark mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-words px-4 pb-4 font-mono text-[11px] leading-relaxed text-[#d7dde3]">
            {loading ? pick({ tr: "Derleme logu yükleniyor…", en: "Loading build log…",
 de: "Build-Protokoll wird geladen…",
 fr: "Chargement du journal de build…", zh: "正在加载构建日志…" })
              : failed ? pick({ tr: "Derleme logu alınamadı.", en: "Build log could not be loaded.",
 de: "Build-Log konnte nicht geladen werden.",
 fr: "Le journal de construction n'a pas pu être chargé.", zh: "无法加载构建日志。" })
                : log?.trim() || pick({ tr: "Bu denemede log yok.", en: "No log for this attempt.",
 de: "Kein Logbuch für diesen Versuch.",
 fr: "Pas de journal pour cette tentative.", zh: "此构建没有日志。" })}
          </LogOutput>
        </div>
      )}
    </div>
  );
}

export function AdminDeploymentBuilds({ deploymentId }: { deploymentId: string }) {
  const { pick } = usePreferences();
  const [page,setPage] = useState(0);
  useEffect(()=>setPage(0),[deploymentId]);
  const state = useApi(
    () => api.adminDeploymentBuilds(deploymentId, page).then((result) => result.builds),
    [deploymentId, page],
  );
  const hasActiveBuild = (state.data ?? []).some((build) => activeBuild(build.status));
  usePolling(() => void state.refresh(), hasActiveBuild ? 8_000 : 30_000);

  return (
    <div className="border-t border-panel-border">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <History size={15} className="text-accent" />
          <div>
            <p className="text-xs font-semibold text-fg">{pick({ tr: "Derleme denemeleri", en: "Build attempts",
 de: "Build-Versuche",
 fr: "Tentatives de build", zh: "构建尝试" })}</p>
            <p className="mt-0.5 text-[11px] text-panel-muted">{pick({ tr: "Commit, tetikleyici, süre ve güvenli derleme logu", en: "Commit, trigger, duration, and safe build log",
 de: "Commit, Trigger, Dauer und sicheres Bauprotokoll",
 fr: "Commettre, déclencher, la durée et le journal de construction en toute sécurité", zh: "提交、触发器、耗时和安全构建日志" })}</p>
          </div>
        </div>
        <button type="button" onClick={() => void state.reload()} className="adm-btn">{pick({ tr: "Yenile", en: "Refresh",
 de: "Aktualisieren",
 fr: "Rafraîchir", zh: "刷新" })}</button>
      </div>
      {state.loading && !state.data ? <p className="px-4 pb-4 text-xs text-panel-muted">{pick({ tr: "Yükleniyor…", en: "Loading…",
 de: "Laden...",
 fr: "Chargement...", zh: "加载中…" })}</p>
        : state.error ? <p className="px-4 pb-4 text-xs text-danger">{pick({ tr: "Derleme geçmişi alınamadı.", en: "Build history could not be loaded.",
 de: "Build History konnte nicht geladen werden.",
 fr: "L'historique de construction n'a pas pu être chargé.", zh: "无法加载构建历史。" })}</p>
          : state.data?.length ? state.data.slice(0, 10).map((build, index) => <AdminBuildRow key={build.id} deploymentId={deploymentId} build={build} defaultOpen={index === 0} />)
            : <p className="px-4 pb-4 text-xs text-panel-muted">{pick({ tr: "Henüz derleme denemesi yok.", en: "No build attempts yet.",
 de: "Noch keine Build-Versuche.",
 fr: "Aucune tentative de build pour le moment.", zh: "暂无构建尝试。" })}</p>}
      <div className="px-4 pb-4"><HistoryPager page={page} count={state.data?.length ?? 0} onChange={setPage}/></div>
    </div>
  );
}
