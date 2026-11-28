import { useEffect, useRef, useState } from "react";
import { api, type VisitorBehaviorReport } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";
import { DateText } from "../components/datetime";
import { measurementNotice, noEventText, type MeasurementStatus } from "./growth-report";
import { POLLED_PAGE_NOTE_MIN_AGE_MINUTES } from "./report-freshness";
import { ReportFreshnessNote } from "./report-freshness-note";

type Days = 7 | 14 | 30 | 90;
type Device = "" | "desktop" | "tablet" | "mobile";

const formatDuration = (ms: number | null) => {
  if (ms === null || ms === undefined) return "—";
  const seconds = Math.round(ms / 1000);
  return seconds < 60 ? `${seconds} sn` : `${Math.floor(seconds / 60)} dk ${seconds % 60} sn`;
};
const pct = (part: number, total: number) => (total ? `${Math.round((part / total) * 1000) / 10}%` : "—");

/** Tıklama yoğunluğunu canvas üzerinde radyal gradyanlarla çizer; sayfa yüksekliği oransaldır. */
function HeatCanvas({ points, ratio }: { points: Array<{ x: number; y: number; n: number }>; ratio: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    const max = Math.max(1, ...points.map((p) => p.n));
    for (const p of points) {
      const cx = ((p.x + 1) / 100) * width;
      const cy = ((p.y + 1) / 100) * height;
      const radius = Math.max(10, width * 0.035);
      const alpha = Math.min(1, 0.25 + (p.n / max) * 0.75);
      const hue = 240 - Math.round((p.n / max) * 240); // mavi (az) → kırmızı (çok)
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      gradient.addColorStop(0, `hsla(${hue},95%,52%,${alpha})`);
      gradient.addColorStop(1, `hsla(${hue},95%,52%,0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [points]);
  return <canvas ref={ref} width={600} height={Math.round(600 * ratio)} className="w-full rounded-md border border-panel-border bg-panel-hover" role="img" aria-label="Click heatmap" />;
}

export default function VisitorBehavior() {
  const { pick, lang } = usePreferences();
  const [days, setDays] = useState<Days>(30);
  const [path, setPath] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>("");
  const state = useApi(() => api.adminVisitorBehavior(days, path, device || null), [days, path, device]);
  usePolling(() => void state.refresh(), 60_000);

  const t = {
    title: pick({ tr: "Ziyaretçiler", en: "Visitors", de: "Besucher", fr: "Visiteurs", zh: "访客" }),
    lead: pick({
      tr: "Yalnızca analitik onayı veren ziyaretçilerin anonim davranışı: sayfa, kaynak, tıklama, süre ve kaydırma. IP, metin girdisi veya kimlik saklanmaz; veriler 90 gün tutulur.",
      en: "Anonymous behaviour of visitors who accepted analytics only: page, source, clicks, time and scroll. No IP, text input or identity is stored; data is kept for 90 days.",
      de: "Anonymes Verhalten nur von Besuchern mit Analyse-Einwilligung: Seite, Quelle, Klicks, Zeit und Scrollen. Keine IP, Texteingaben oder Identität; 90 Tage Speicherung.",
      fr: "Comportement anonyme des seuls visiteurs ayant accepté l'analyse : page, source, clics, durée et défilement. Ni IP, ni saisie, ni identité ; conservation 90 jours.",
      zh: "仅限同意分析的访客的匿名行为：页面、来源、点击、停留与滚动。不存储 IP、输入文本或身份；保留 90 天。",
    }),
    pageViews: pick({ tr: "Sayfa görüntüleme", en: "Page views", de: "Seitenaufrufe", fr: "Pages vues", zh: "页面浏览" }),
    sessions: pick({ tr: "Oturum", en: "Sessions", de: "Sitzungen", fr: "Sessions", zh: "会话" }),
    newVisitors: pick({ tr: "Yeni", en: "New", de: "Neu", fr: "Nouveaux", zh: "新访客" }),
    returning: pick({ tr: "Dönen", en: "Returning", de: "Wiederkehrend", fr: "Récurrents", zh: "回访" }),
    funnel: pick({ tr: "Kayıt hunisi", en: "Signup funnel", de: "Anmelde-Trichter", fr: "Entonnoir d'inscription", zh: "注册漏斗" }),
    landing: pick({ tr: "Ana sayfa", en: "Landing", de: "Startseite", fr: "Accueil", zh: "首页" }),
    register: pick({ tr: "Kayıt sayfası", en: "Signup page", de: "Anmeldeseite", fr: "Page d'inscription", zh: "注册页" }),
    signedUp: pick({ tr: "Kayıt tamamlandı", en: "Signup completed", de: "Anmeldung abgeschlossen", fr: "Inscription terminée", zh: "注册完成" }),
    firstDeploy: pick({ tr: "İlk canlı dağıtım (oturumla eşleşmez)", en: "First live deploy (not session-linked)", de: "Erstes Deployment (nicht sitzungsbezogen)", fr: "Premier déploiement (non lié à la session)", zh: "首次上线（未关联会话）" }),
    pages: pick({ tr: "Sayfalar", en: "Pages", de: "Seiten", fr: "Pages", zh: "页面" }),
    avgTime: pick({ tr: "Ort. süre", en: "Avg. time", de: "Ø Zeit", fr: "Durée moy.", zh: "平均时长" }),
    scroll: pick({ tr: "Ort. kaydırma", en: "Avg. scroll", de: "Ø Scroll", fr: "Défilement moy.", zh: "平均滚动" }),
    sources: pick({ tr: "Kaynaklar", en: "Sources", de: "Quellen", fr: "Sources", zh: "来源" }),
    elements: pick({ tr: "En çok tıklanan öğeler", en: "Most clicked elements", de: "Meistgeklickte Elemente", fr: "Éléments les plus cliqués", zh: "点击最多的元素" }),
    beforeSignup: pick({ tr: "Kayıttan önce tıklananlar", en: "Clicked before signup", de: "Vor der Anmeldung geklickt", fr: "Cliqués avant l'inscription", zh: "注册前点击" }),
    heat: pick({ tr: "Tıklama ısı haritası", en: "Click heatmap", de: "Klick-Heatmap", fr: "Carte de chaleur des clics", zh: "点击热力图" }),
    choosePage: pick({ tr: "Sayfa seçin", en: "Choose a page", de: "Seite wählen", fr: "Choisir une page", zh: "选择页面" }),
    allDevices: pick({ tr: "Tüm cihazlar", en: "All devices", de: "Alle Geräte", fr: "Tous les appareils", zh: "所有设备" }),
    empty: pick({ tr: "Henüz veri yok.", en: "No data yet.", de: "Noch keine Daten.", fr: "Pas encore de données.", zh: "暂无数据。" }),
    clicks: pick({ tr: "tıklama", en: "clicks", de: "Klicks", fr: "clics", zh: "点击" }),
    views: pick({ tr: "görüntüleme", en: "views", de: "Aufrufe", fr: "vues", zh: "浏览" }),
  };

  return <div className="space-y-8">
    <PageHeader title={t.title} description={t.lead} action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />} />
    <div className="flex flex-wrap gap-2" aria-label="Rapor dönemi">
      {([7, 14, 30, 90] as const).map((value) => <button key={value} type="button" onClick={() => setDays(value)} aria-pressed={days === value} className={`adm-btn ${days === value ? "adm-btn-active" : ""}`}>{value} gün</button>)}
      <ReportFreshnessNote freshness={{ generatedAt: state.data?.generatedAt, refreshing: state.data?.refreshing }} minAgeMinutes={POLLED_PAGE_NOTE_MIN_AGE_MINUTES} className="basis-full sm:ml-2 sm:basis-auto sm:self-center" />
    </div>

    <AsyncSection state={state}>
      {(data: { enabled: boolean; report: VisitorBehaviorReport; measurement?: MeasurementStatus | null }) => {
        const report = data.report;
        const hasData = report.totals.pageViews > 0 || report.totals.sessions > 0;
        const notice = measurementNotice(data.measurement, data.enabled, hasData, lang);
        const ratio = device === "mobile" ? 1.9 : device === "tablet" ? 1.33 : 1.6;
        const funnel = [
          { label: t.landing, value: report.funnel.landing },
          { label: t.register, value: report.funnel.register },
          { label: t.signedUp, value: report.funnel.signedUp },
        ];
        return <div className="space-y-8">
          {notice.kind !== "ok" && <Card className="p-4 text-sm text-panel-muted" data-measurement-notice={notice.kind}>{notice.text}</Card>}
          <p className="text-xs text-panel-muted" data-last-event>{notice.lastEventLabel}: {notice.lastEventAt ? <DateText value={notice.lastEventAt} withTime /> : noEventText(lang)}</p>
          <div className="grid gap-4 sm:grid-cols-4">
            {[[t.pageViews, report.totals.pageViews], [t.sessions, report.totals.sessions], [t.newVisitors, report.totals.newSessions], [t.returning, report.totals.returningSessions]].map(([label, value]) =>
              <Card key={String(label)} className="p-5"><p className="text-2xl text-fg">{value}</p><p className="mt-1 text-xs text-panel-muted">{label}</p></Card>)}
          </div>

          <Card className="p-5">
            <h2 className="text-sm text-fg">{t.funnel}</h2>
            <div className="mt-4 space-y-3">
              {funnel.map((row, index) => <div key={row.label}>
                <div className="flex justify-between text-xs text-panel-muted"><span>{row.label}</span><span>{row.value} · {pct(row.value, funnel[0].value)}{index > 0 ? ` (${pct(row.value, funnel[index - 1].value)})` : ""}</span></div>
                <div className="mt-1 h-2 rounded bg-panel-hover"><div className="h-2 rounded bg-accent" style={{ width: pct(row.value, Math.max(funnel[0].value, 1)) === "—" ? "0%" : `${Math.min(100, (row.value / Math.max(funnel[0].value, 1)) * 100)}%` }} /></div>
              </div>)}
              <p className="text-xs text-panel-muted">{t.firstDeploy}: {report.firstDeploys}</p>
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <h2 className="p-4 text-sm text-fg">{t.pages}</h2>
              {report.topPages.length === 0 ? <EmptyState title={t.empty} description="" /> : <table className="w-full text-left text-sm"><thead><tr className="text-xs text-panel-muted"><th className="p-3">Yol</th><th>{t.views}</th><th>{t.avgTime}</th><th>{t.scroll}</th></tr></thead><tbody>
                {report.topPages.map((row) => <tr key={row.path} className="border-t border-panel-border"><td className="p-3 font-mono text-xs">{row.path}</td><td>{row.views}</td><td>{formatDuration(row.avg_duration_ms)}</td><td>{row.avg_scroll_pct === null ? "—" : `${row.avg_scroll_pct}%`}</td></tr>)}
              </tbody></table>}
            </Card>
            <Card className="overflow-hidden">
              <h2 className="p-4 text-sm text-fg">{t.sources}</h2>
              {report.topSources.length === 0 ? <EmptyState title={t.empty} description="" /> : <table className="w-full text-left text-sm"><tbody>
                {report.topSources.map((row) => <tr key={`${row.source}/${row.medium}`} className="border-t border-panel-border"><td className="p-3">{row.source} / {row.medium}</td><td className="p-3 text-right">{row.sessions}</td></tr>)}
              </tbody></table>}
            </Card>
            <Card className="overflow-hidden">
              <h2 className="p-4 text-sm text-fg">{t.elements}</h2>
              {report.topElements.length === 0 ? <EmptyState title={t.empty} description="" /> : <table className="w-full text-left text-sm"><tbody>
                {report.topElements.map((row) => <tr key={`${row.path}|${row.element}`} className="border-t border-panel-border"><td className="p-3 font-mono text-xs">{row.element}<span className="block text-panel-muted">{row.path}</span></td><td className="p-3 text-right">{row.clicks} {t.clicks}</td></tr>)}
              </tbody></table>}
            </Card>
            <Card className="overflow-hidden">
              <h2 className="p-4 text-sm text-fg">{t.beforeSignup}</h2>
              {report.clickedBeforeSignup.length === 0 ? <EmptyState title={t.empty} description="" /> : <table className="w-full text-left text-sm"><tbody>
                {report.clickedBeforeSignup.map((row) => <tr key={row.element} className="border-t border-panel-border"><td className="p-3 font-mono text-xs">{row.element}</td><td className="p-3 text-right">{row.sessions}</td></tr>)}
              </tbody></table>}
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="text-sm text-fg">{t.heat}</h2>
            <div className="mt-3 flex flex-wrap gap-3">
              <select value={path ?? ""} onChange={(event) => setPath(event.target.value || null)} className="adm-btn" aria-label={t.choosePage}>
                <option value="">{t.choosePage}</option>
                {report.heatPaths.map((row) => <option key={row.path} value={row.path}>{row.path} ({row.clicks})</option>)}
              </select>
              <select value={device} onChange={(event) => setDevice(event.target.value as Device)} className="adm-btn" aria-label={t.allDevices}>
                <option value="">{t.allDevices}</option>
                <option value="desktop">Desktop</option><option value="tablet">Tablet</option><option value="mobile">Mobile</option>
              </select>
            </div>
            <div className="mt-4 max-w-2xl">
              {path && report.heat.length > 0 ? <HeatCanvas points={report.heat} ratio={ratio} /> : <p className="text-sm text-panel-muted">{path ? t.empty : t.choosePage}</p>}
            </div>
          </Card>
        </div>;
      }}
    </AsyncSection>
  </div>;
}
