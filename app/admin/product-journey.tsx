import { useState } from "react";
import { internalMode } from "../lib/internal-mode";
import { Activity, Clock3, RefreshCw, TriangleAlert, Users } from "lucide-react";
import { api, type ProductJourneyReport, type ProductJourneyStep } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";
import { POLLED_PAGE_NOTE_MIN_AGE_MINUTES } from "./report-freshness";
import { ReportFreshnessNote } from "./report-freshness-note";

const STEP_TR: Record<ProductJourneyStep, string> = {
  landing: "Ana sayfa", pricing: "Fiyatları inceleme", registration: "Kayıt ekranı",
  registration_submit: "Kayıt gönderimi", email_verification: "E-posta doğrulama",
  sign_in: "Giriş", dashboard: "Panel", profile: "Profil tamamlama", order: "Sipariş ekranı",
  plan_selection: "Paket seçimi", service_creation: "Hizmet oluşturma", invoice: "Fatura görüntüleme",
  payment: "Ödeme", source_connection: "Git kaynağı bağlama", repository_selection: "Depo seçimi",
  deployment_setup: "Dağıtım ayarları", deployment_creation: "Dağıtım oluşturma",
  build_start: "Derleme başlatma", first_live_deploy: "İlk canlı dağıtım", return_visit: "Geri dönüş",
  // Tepki ölçümü: entered = gösterildi/açıldı, attempted = tıklandı, completed = tamamlandı, left = vazgeçildi, failed = sürtünme.
  upgrade_prompt: "Yükseltme önerisi (gösterildi/tıklandı)", limit_warning: "Limit uyarısı (gösterildi/tıklandı)",
  checkout: "Ödeme penceresi (açıldı/tamamlandı/terk)", cancellation: "İptal", friction: "Sürtünme (art arda tıklama)",
};
/** Dahili kurulumda fiyat, paket seçimi, fatura ve ödeme aşamaları yoktur; huni tablosunda gösterilmez. */
const INTERNAL_HIDDEN_STEPS = new Set<string>(["pricing", "plan_selection", "invoice", "payment"]);
const FEEDBACK_TR: Record<string, string> = {
  price: "Fiyat", unclear: "Paket veya süreç belirsiz", trust: "Güven veya güvenlik",
  missing_feature: "Eksik özellik", technical: "Teknik sorun", not_ready: "Şimdi hazır değil", other: "Diğer",
};

const formatDuration = (ms: number | null) => {
  if (ms === null) return "—";
  const seconds = Math.round(ms / 1000);
  return seconds < 60 ? `${seconds} sn` : `${Math.floor(seconds / 60)} dk ${seconds % 60} sn`;
};

const elapsed = (minutes: number) => minutes < 60
  ? `${minutes} dk`
  : minutes < 1440 ? `${Math.floor(minutes / 60)} sa` : `${Math.floor(minutes / 1440)} gün`;

export default function ProductJourney() {
  const { pick } = usePreferences();
  const [days, setDays] = useState<7 | 14 | 30 | 90>(30);
  // Rapor API'de 1 dk önbellekte (host-api report-cache); tazelik bilgisi raporla aynı yanıttan okunur.
  const result = useApi(() => api.adminProductJourney(days), [days]);
  const state = {
    data: result.data?.report,
    loading: result.loading,
    error: result.error,
    lastLoadedAt: result.lastLoadedAt,
    reload: result.reload,
    refresh: result.refresh,
  };
  usePolling(() => void state.refresh(), 30_000);
  const copy = {
    title: pick({ tr: "25 adımlı kullanıcı yolculuğu", en: "25-step user journey", de: "25-stufige Benutzerreise", fr: "Parcours utilisateur en 25 étapes", zh: "25 步用户旅程" }),
    lead: pick({ tr: "Kullanıcının nerede ilerlediğini, ne kadar vakit harcadığını ve hangi aşamada kaldığını gösterir.", en: "See how far users progress, how long steps take, and where they stop.", de: "Zeigt Fortschritt, Dauer und Abbruchpunkte.", fr: "Affiche la progression, la durée et les points de blocage.", zh: "查看用户进度、耗时和停留步骤。" }),
  };

  return <div className="space-y-8">
    <PageHeader title={copy.title} description={copy.lead} action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />} />
    <div className="flex flex-wrap gap-2" aria-label="Rapor dönemi">
      {([7, 14, 30, 90] as const).map((value) => <button key={value} type="button" onClick={() => setDays(value)} aria-pressed={days === value} className={`adm-btn ${days === value ? "adm-btn-active" : ""}`}>{value} gün</button>)}
      <ReportFreshnessNote freshness={{ generatedAt: result.data?.generatedAt, refreshing: result.data?.refreshing }} minAgeMinutes={POLLED_PAGE_NOTE_MIN_AGE_MINUTES} className="basis-full sm:ml-2 sm:basis-auto sm:self-center" />
    </div>

    <AsyncSection state={state}>
      {(report: ProductJourneyReport) => {
        const completed = report.steps.reduce((sum, step) => sum + step.completed, 0);
        const failed = report.steps.reduce((sum, step) => sum + step.failed, 0);
        return <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5"><Activity size={18} className="text-accent" /><p className="mt-3 text-2xl text-fg">{completed}</p><p className="mt-1 text-xs text-panel-muted">Tamamlanan aşama olayı</p></Card>
            <Card className="p-5"><TriangleAlert size={18} className="text-warning" /><p className="mt-3 text-2xl text-fg">{failed}</p><p className="mt-1 text-xs text-panel-muted">Başarısız deneme</p></Card>
            <Card className="p-5"><Users size={18} className="text-accent" /><p className="mt-3 text-2xl text-fg">{report.stuckUsers.length}</p><p className="mt-1 text-xs text-panel-muted">İncelenecek kullanıcı</p></Card>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px]">
                <caption className="sr-only">20 ürün aşaması</caption>
                <thead><tr className="border-b border-panel-border">{["Aşama", "Giren", "Deneyen", "Tamamlayan", "Hata", "Başarı", "Medyan süre"].map((label) => <th key={label} className="px-4 py-3.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted">{label}</th>)}</tr></thead>
                <tbody>{report.steps.filter((step) => !(internalMode && INTERNAL_HIDDEN_STEPS.has(step.step))).map((step) => {
                  const audience = Math.max(step.entered, step.attempted, step.completed, step.failed);
                  return <tr key={step.step} className="border-b border-panel-border last:border-0 hover:bg-panel-hover/40">
                    <td className="px-4 py-3"><div className="flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/10 text-xs font-semibold text-accent">{step.index}</span><div><p className="text-sm text-fg">{STEP_TR[step.step]}</p><p className="font-mono text-[10px] text-panel-muted">{step.step}</p></div></div></td>
                    <td className="px-4 py-3 text-sm text-fg-muted">{step.entered}</td><td className="px-4 py-3 text-sm text-fg-muted">{step.attempted}</td><td className="px-4 py-3 text-sm text-success">{step.completed}</td><td className="px-4 py-3 text-sm text-danger">{step.failed}</td>
                    <td className="px-4 py-3"><div className="w-28"><div className="mb-1 flex justify-between text-[11px] text-panel-muted"><span>{step.completionRate}%</span><span>{audience}</span></div><div className="h-1.5 rounded-full bg-panel-hover"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, step.completionRate)}%` }} /></div></div></td>
                    <td className="px-4 py-3 text-xs text-panel-muted"><span className="inline-flex items-center gap-1"><Clock3 size={12} />{formatDuration(step.medianDurationMs)}</span></td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
          </Card>

          <section>
            <h2 className="text-lg text-fg">Kayıt kaynağı ve aktivasyon</h2>
            <p className="mt-1 text-xs text-panel-muted">UTM/referrer kaynağına göre kayıt, e-posta doğrulama, depo bağlantısı ve ilk canlı proje. IP adresi saklanmaz.</p>
            {report.attribution.channels.length === 0 ? <div className="mt-4"><EmptyState icon={<Users size={25} />} title="Bu dönemde kaynak verisi yok" description="Kaynaklar, ölçüm izni veren ziyaretçiler ve kayıt sırasında gönderilen kampanya bilgileriyle görünür." /></div> : <Card className="mt-4 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[760px]"><thead><tr className="border-b border-panel-border">{["Kaynak", "Ortam", "Kampanya", "Kayıt", "Doğrulanan", "Depo", "Proje", "Canlı"].map((label) => <th key={label} className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted">{label}</th>)}</tr></thead><tbody>{report.attribution.channels.map((channel) => <tr key={`${channel.source}:${channel.medium}:${channel.campaign}`} className="border-b border-panel-border last:border-0"><td className="px-4 py-3 text-sm text-fg">{channel.source}</td><td className="px-4 py-3 text-xs text-panel-muted">{channel.medium}</td><td className="px-4 py-3 text-xs text-panel-muted">{channel.campaign}</td><td className="px-4 py-3 text-sm text-fg">{channel.registrations}</td><td className="px-4 py-3 text-sm text-fg">{channel.verified}</td><td className="px-4 py-3 text-sm text-fg">{channel.connected_github}</td><td className="px-4 py-3 text-sm text-fg">{channel.created_project}</td><td className="px-4 py-3 text-sm text-emerald-400">{channel.first_live_deploy}</td></tr>)}</tbody></table></div></Card>}
          </section>

          <section>
            <h2 className="text-lg text-fg">Kayıt sırasında bildirilen engeller</h2>
            <p className="mt-1 text-xs text-panel-muted">İsteğe bağlı anonim yanıtlar. Hesap veya IP bilgisi tutulmaz.</p>
            {report.exitFeedback.reasons.length === 0 ? <div className="mt-4"><EmptyState icon={<TriangleAlert size={25} />} title="Bu dönemde yanıt yok" description="Kayıt ekranındaki isteğe bağlı yanıtlar burada görünür." /></div> : <Card className="mt-4 overflow-hidden"><div className="divide-y divide-panel-border">{report.exitFeedback.reasons.map((item) => <div key={item.reason} className="flex items-center justify-between gap-4 px-4 py-3"><span className="text-sm text-fg">{FEEDBACK_TR[item.reason] ?? item.reason}</span><span className="text-sm font-semibold tabular-nums text-fg">{item.count}</span></div>)}</div><p className="border-t border-panel-border px-4 py-3 text-xs text-panel-muted">Toplam yanıt: {report.exitFeedback.total}</p></Card>}
          </section>

          <section>
            <h2 className="text-lg text-fg">Takılan veya yarım bırakan kullanıcılar</h2>
            <p className="mt-1 text-xs text-panel-muted">En eski hareketsizlik üstte. Yönetici hesapları listelenmez.</p>
            {report.stuckUsers.length === 0 ? <div className="mt-4"><EmptyState icon={<RefreshCw size={25} />} title="Bu dönemde yarım kalan girişli kullanıcı yok" description="" /></div> : <Card className="mt-4 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[720px]"><thead><tr className="border-b border-panel-border">{["Kullanıcı", "Son aşama", "Durum", "Hareketsizlik", "Son olay"].map((label) => <th key={label} className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted">{label}</th>)}</tr></thead><tbody>{report.stuckUsers.map((user) => <tr key={user.userId} className="border-b border-panel-border last:border-0"><td className="px-4 py-3"><p className="text-sm text-fg">{user.name || "—"}</p><p className="text-xs text-panel-muted">{user.email}</p></td><td className="px-4 py-3 text-sm text-fg">{STEP_TR[user.step]}</td><td className="px-4 py-3 font-mono text-xs text-panel-muted">{user.state}</td><td className="px-4 py-3 text-sm text-warning">{elapsed(user.minutesSinceLastEvent)}</td><td className="px-4 py-3 text-xs text-panel-muted"><DateText value={user.lastEventAt} withTime /></td></tr>)}</tbody></table></div></Card>}
          </section>
        </div>;
      }}
    </AsyncSection>
  </div>;
}
