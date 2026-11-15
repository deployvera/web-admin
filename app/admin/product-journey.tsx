import { useState } from "react";
import { Activity, Clock3, RefreshCw, TriangleAlert, Users } from "lucide-react";
import { api, type ProductJourneyReport, type ProductJourneyStep } from "../api/client";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";

const STEP_TR: Record<ProductJourneyStep, string> = {
  landing: "Ana sayfa", pricing: "Fiyatları inceleme", registration: "Kayıt ekranı",
  registration_submit: "Kayıt gönderimi", email_verification: "E-posta doğrulama",
  sign_in: "Giriş", dashboard: "Panel", profile: "Profil tamamlama", order: "Sipariş ekranı",
  plan_selection: "Paket seçimi", service_creation: "Hizmet oluşturma", invoice: "Fatura görüntüleme",
  payment: "Ödeme", source_connection: "Git kaynağı bağlama", repository_selection: "Depo seçimi",
  deployment_setup: "Dağıtım ayarları", deployment_creation: "Dağıtım oluşturma",
  build_start: "Derleme başlatma", first_live_deploy: "İlk canlı dağıtım", return_visit: "Geri dönüş",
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
  const copy = {
    lead: pick({ tr: "Kullanıcının nerede ilerlediğini, ne kadar vakit harcadığını ve hangi aşamada kaldığını gösterir.", en: "See how far users progress, how long steps take, and where they stop.", de: "Zeigt Fortschritt, Dauer und Abbruchpunkte.", fr: "Affiche la progression, la durée et les points de blocage.", zh: "查看用户进度、耗时和停留步骤。" }),
  };

  return <div className="space-y-8">
    <PageHeader title={copy.title} description={copy.lead} action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />} />
    <div className="flex flex-wrap gap-2" aria-label="Rapor dönemi">
      {([7, 14, 30, 90] as const).map((value) => <button key={value} type="button" onClick={() => setDays(value)} aria-pressed={days === value} className={`adm-btn ${days === value ? "adm-btn-active" : ""}`}>{value} gün</button>)}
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
            <h2 className="text-lg text-fg">Takılan veya yarım bırakan kullanıcılar</h2>
            <p className="mt-1 text-xs text-panel-muted">En eski hareketsizlik üstte. Yönetici hesapları listelenmez.</p>
            {report.stuckUsers.length === 0 ? <div className="mt-4"><EmptyState icon={<RefreshCw size={25} />} title="Bu dönemde yarım kalan girişli kullanıcı yok" description="" /></div> : <Card className="mt-4 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[720px]"><thead><tr className="border-b border-panel-border">{["Kullanıcı", "Son aşama", "Durum", "Hareketsizlik", "Son olay"].map((label) => <th key={label} className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted">{label}</th>)}</tr></thead><tbody>{report.stuckUsers.map((user) => <tr key={user.userId} className="border-b border-panel-border last:border-0"><td className="px-4 py-3"><p className="text-sm text-fg">{user.name || "—"}</p><p className="text-xs text-panel-muted">{user.email}</p></td><td className="px-4 py-3 text-sm text-fg">{STEP_TR[user.step]}</td><td className="px-4 py-3 font-mono text-xs text-panel-muted">{user.state}</td><td className="px-4 py-3 text-sm text-warning">{elapsed(user.minutesSinceLastEvent)}</td><td className="px-4 py-3 text-xs text-panel-muted"><DateText value={user.lastEventAt} withTime /></td></tr>)}</tbody></table></div></Card>}
          </section>
        </div>;
      }}
    </AsyncSection>
  </div>;
}
