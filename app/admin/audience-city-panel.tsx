import { Link } from "react-router";
import { internalMode } from "../lib/internal-mode";
import { Crosshair, MapPin, X } from "lucide-react";
import { api, type AdminAudienceReport, type AdminCityDrilldown } from "../api/client";
import { useApi } from "../api/use-api";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { AdminUnlockHint } from "../clientarea/admin-unlock-context";
import { maskEmailDisplay } from "./city-cluster";

type Localized = { tr: string; en: string; de: string; fr: string; zh: string };
const L = (tr: string, en: string, de: string, fr: string, zh: string): Localized => ({ tr, en, de, fr, zh });

/** Harita denetimleri, şehir katmanı ve yan panel metinleri (5 dil). */
export const MAP_COPY = {
  zoomIn: L("Yakınlaştır", "Zoom in", "Vergrößern", "Zoomer", "放大"),
  zoomOut: L("Uzaklaştır", "Zoom out", "Verkleinern", "Dézoomer", "缩小"),
  reset: L("Sıfırla", "Reset", "Zurücksetzen", "Réinitialiser", "重置"),
  controls: L("Harita yakınlaştırma", "Map zoom", "Kartenzoom", "Zoom de la carte", "地图缩放"),
  attribution: L("Şehir verisi: GeoNames (CC BY 4.0)", "City data: GeoNames (CC BY 4.0)", "Städtedaten: GeoNames (CC BY 4.0)", "Données des villes : GeoNames (CC BY 4.0)", "城市数据：GeoNames (CC BY 4.0)"),
  hint: L("Şehirleri görmek için yakınlaştırın; ülkeye veya şehre tıklayarak ayrıntıyı açın.", "Zoom in to see cities; click a country or city for details.", "Zum Anzeigen der Städte vergrößern; Land oder Stadt anklicken für Details.", "Zoomez pour voir les villes ; cliquez sur un pays ou une ville pour le détail.", "放大查看城市；点击国家或城市查看详情。"),
  legendCountry: L("Ülke başına kayıt", "Registrations per country", "Registrierungen pro Land", "Inscriptions par pays", "每国注册数"),
  countriesNotOnMap: L("ülke haritada yok (konum bilinmiyor), listede", "countries not on the map (no location), listed below", "Länder nicht auf der Karte (kein Standort), unten gelistet", "pays absents de la carte (position inconnue), listés ci-dessous", "个国家未上图（无坐标），见下方列表"),
  cluster: L("şehir kümesi", "city cluster", "Städtegruppe", "groupe de villes", "城市组"),
  citiesOnMap: L("şehir haritada", "cities on the map", "Städte auf der Karte", "villes sur la carte", "个城市已在地图上"),
  notOnMap: L("haritada yok (konumu bulunamadı), listede", "not on the map (no location match), listed below", "nicht auf der Karte (kein Standort), unten gelistet", "absentes de la carte (position introuvable), listées ci-dessous", "未上图（未找到坐标），见下方列表"),
  tableCaption: L("Şehir bazlı kayıt ve trafik", "Registrations and traffic by city", "Registrierungen und Traffic nach Stadt", "Inscriptions et trafic par ville", "按城市统计的注册与流量"),
  colCity: L("Şehir", "City", "Stadt", "Ville", "城市"),
  colCountry: L("Ülke", "Country", "Land", "Pays", "国家"),
  colRegs: L("Kayıt", "Registrations", "Registrierungen", "Inscriptions", "注册"),
  colServices: L("Aktif hizmet", "Active services", "Aktive Dienste", "Services actifs", "活跃服务"),
  colRequests: L("İstek", "Requests", "Anfragen", "Requêtes", "请求"),
};

const COPY = {
  close: L("Paneli kapat", "Close panel", "Panel schließen", "Fermer le panneau", "关闭面板"),
  registrations: L("Kayıt", "Registrations", "Registrierungen", "Inscriptions", "注册"),
  services: L("Aktif hizmet", "Active services", "Aktive Dienste", "Services actifs", "活跃服务"),
  requests: L("İstek", "Requests", "Anfragen", "Requêtes", "请求"),
  verified: L("Doğrulanmış", "Verified", "Verifiziert", "Vérifiés", "已验证"),
  recent: L("Son dönemde yeni", "New in window", "Neu im Zeitraum", "Nouveaux sur la période", "期内新增"),
  first: L("İlk kayıt", "First sign-up", "Erste Registrierung", "Première inscription", "首次注册"),
  last: L("Son kayıt", "Latest sign-up", "Letzte Registrierung", "Dernière inscription", "最近注册"),
  free: L("Ücretsiz", "Free", "Kostenlos", "Gratuit", "免费"),
  paid: L("Ücretli", "Paid", "Kostenpflichtig", "Payant", "付费"),
  plans: L("Plan dağılımı", "Plan split", "Planverteilung", "Répartition des offres", "套餐分布"),
  daily: L("Günlük kayıt", "Daily sign-ups", "Tägliche Registrierungen", "Inscriptions par jour", "每日注册"),
  people: L("Kişiler", "People", "Personen", "Personnes", "用户"),
  peopleNote: L("En yeni 20 kişi; e-posta maskelidir.", "Newest 20 people; e-mail is masked.", "Neueste 20 Personen; E-Mail maskiert.", "20 plus récents ; e-mail masqué.", "最新 20 位；邮箱已打码。"),
  goUser: L("Kullanıcıya git", "Go to user", "Zum Benutzer", "Aller à l'utilisateur", "查看用户"),
  liveProjects: L("canlı proje", "live projects", "Live-Projekte", "projets en ligne", "个在线项目"),
  loading: L("Yükleniyor…", "Loading…", "Lädt…", "Chargement…", "加载中…"),
  failed: L("Ayrıntı yüklenemedi.", "Could not load details.", "Details konnten nicht geladen werden.", "Impossible de charger le détail.", "无法加载详情。"),
  unlock: L("Kişi listesi için admin kilidini açın.", "Unlock admin to see the people list.", "Admin entsperren, um die Personenliste zu sehen.", "Déverrouillez l'admin pour voir la liste.", "解锁管理后才能查看用户列表。"),
  unlockAction: L("Admin kilidini aç", "Unlock admin", "Admin entsperren", "Déverrouiller l'admin", "解锁管理"),
  noPeople: L("Bu dönemde listelenecek kişi yok.", "No people to list.", "Keine Personen vorhanden.", "Aucune personne à lister.", "暂无用户。"),
  cities: L("Şehirler", "Cities", "Städte", "Villes", "城市"),
  zoomTo: L("Haritada göster", "Show on map", "Auf Karte zeigen", "Voir sur la carte", "在地图上显示"),
  noCoords: L("Konum bulunamadı", "No location match", "Kein Standort", "Position introuvable", "未找到坐标"),
  countryHint: L("Şehir seçerek kişi listesine inin.", "Pick a city to drill into its people.", "Stadt wählen, um Personen zu sehen.", "Choisissez une ville pour voir les personnes.", "选择城市以查看用户。"),
  plan: L("Plan", "Plan", "Tarif", "Offre", "套餐"),
};

export type PanelTarget = { kind: "country"; code: string } | { kind: "city"; code: string; city: string };
type CountryRow = AdminAudienceReport["byCountry"][number];
type CityRow = AdminAudienceReport["byCity"][number];

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-panel-border bg-elev/60 px-3 py-2">
      <p className="text-[11px] text-panel-muted">{label}</p>
      <p className="text-base font-semibold tabular-nums text-fg">{value}</p>
    </div>
  );
}

/** Günlük kayıt çubukları: yükseklik en yüksek güne göre; boş günler ince çizgi. */
export function MiniBars({ series, label }: { series: Array<{ day: string; count: number }>; label: string }) {
  const max = Math.max(1, ...series.map((d) => d.count));
  const total = series.reduce((s, d) => s + d.count, 0);
  const w = 300;
  const h = 44;
  const bw = series.length ? w / series.length : w;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-12 w-full" role="img" aria-label={`${label}: ${total}`} preserveAspectRatio="none">
      {series.map((d, i) => {
        const bh = d.count > 0 ? Math.max(3, (d.count / max) * (h - 4)) : 1;
        return (
          <rect key={`${d.day}-${i}`} x={i * bw + 0.5} y={h - bh} width={Math.max(1, bw - 1)} height={bh} rx={1} fill={d.count > 0 ? "#84cc16" : "#334155"}>
            <title>{`${d.day}: ${d.count}`}</title>
          </rect>
        );
      })}
    </svg>
  );
}

function CityDetails({ code, city, days, local }: { code: string; city: string; days: number; local: CityRow | undefined }) {
  const { pick } = usePreferences();
  const state = useApi(() => api.adminAudienceCity(code, city, days).then((r) => r.report), [code, city, days]);
  const d: AdminCityDrilldown | undefined = state.data;
  const regs = d?.registrations ?? local?.users ?? 0;
  const services = d?.activeServices ?? local?.active_services ?? 0;
  const requests = d?.requests ?? local?.requests ?? 0;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Stat label={pick(COPY.registrations)} value={regs} />
        <Stat label={pick(COPY.services)} value={services} />
        <Stat label={pick(COPY.requests)} value={requests} />
      </div>
      {state.loading && !d && <p className="text-xs text-panel-muted">{pick(COPY.loading)}</p>}
      {state.error && !d && (
        <p className="text-xs text-panel-muted" role="status" data-testid="city-detail-error">
          {state.error.key === "err.adminUnlockRequired" ? pick(COPY.unlock) : pick(COPY.failed)}
          <AdminUnlockHint errorKey={state.error.key} onUnlocked={() => void state.reload()} className="text-xs font-medium text-accent underline underline-offset-4" />
        </p>
      )}
      {d && (
        <>
          {!internalMode && <div className="grid grid-cols-2 gap-2">
            <Stat label={pick(COPY.free)} value={d.plans.free} />
            <Stat label={pick(COPY.paid)} value={d.plans.paid} />
          </div>}
          <div className="grid grid-cols-2 gap-2 text-xs text-panel-muted">
            <p>{pick(COPY.first)}: {d.firstRegisteredAt ? <DateText value={d.firstRegisteredAt} className="text-fg" /> : "—"}</p>
            <p>{pick(COPY.last)}: {d.lastRegisteredAt ? <DateText value={d.lastRegisteredAt} className="text-fg" /> : "—"}</p>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-panel-muted">{pick(COPY.daily)} · {d.days}</p>
            <MiniBars series={d.dailyRegistrations} label={pick(COPY.daily)} />
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-panel-muted">{pick(COPY.people)}</p>
            <p className="mb-2 text-[11px] text-panel-muted">{pick(COPY.peopleNote)}</p>
            {d.people.length === 0 ? (
              <p className="text-xs text-panel-muted">{pick(COPY.noPeople)}</p>
            ) : (
              <ul className="divide-y divide-panel-border rounded-lg border border-panel-border" data-testid="city-people">
                {d.people.map((p) => (
                  <li key={p.userId} className="flex items-start justify-between gap-3 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-fg">{p.displayName || "—"}</p>
                      <p className="truncate text-panel-muted">{maskEmailDisplay(p.maskedEmail)}</p>
                      <p className="mt-0.5 text-panel-muted">
                        <DateText value={p.registeredAt} />{!internalMode && ` · ${p.isPaid ? pick(COPY.paid) : pick(COPY.free)}${p.planId ? ` (${p.planId})` : ""}`} · {p.liveProjects} {pick(COPY.liveProjects)}
                      </p>
                    </div>
                    <Link to={`/tiramisu/users/${p.userId}`} className="shrink-0 whitespace-nowrap font-medium text-accent hover:underline">
                      {pick(COPY.goUser)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function AudienceDetailPanel({
  target, countries, cities, days, matchedKeys, flag, onClose, onSelectCity, onFocus,
}: {
  target: PanelTarget;
  countries: CountryRow[];
  cities: CityRow[];
  days: number;
  /** "CC|normalize ad" anahtarlarından haritada konumu bulunanlar. */
  matchedKeys: Set<string>;
  flag: (code: string) => string;
  onClose: () => void;
  onSelectCity: (code: string, city: string) => void;
  onFocus: (target: PanelTarget) => void;
}) {
  const { pick } = usePreferences();
  const country = countries.find((c) => c.country_code === target.code);
  const countryCities = cities.filter((c) => c.country_code === target.code);
  const local = target.kind === "city" ? cities.find((c) => c.country_code === target.code && c.city === target.city) : undefined;
  const title = target.kind === "city" ? `${target.city}${country ? ` · ${country.country_name}` : ""}` : country?.country_name ?? target.code;
  return (
    <aside
      className="flex max-h-[34rem] flex-col rounded-xl border border-panel-border bg-panel-card lg:max-h-[38rem]"
      aria-label={title}
      data-testid="audience-detail-panel"
    >
      <div className="flex items-start justify-between gap-2 border-b border-panel-border px-4 py-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 truncate text-sm font-semibold text-fg">
            <span className="text-lg leading-none" aria-hidden="true">{flag(target.code)}</span>
            <span className="truncate">{title}</span>
          </p>
          <p className="text-[11px] text-panel-muted">{target.kind === "city" ? <><MapPin size={11} className="mr-1 inline" />{target.code}</> : pick(COPY.countryHint)}</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="adm-btn" aria-label={pick(COPY.zoomTo)} title={pick(COPY.zoomTo)} onClick={() => onFocus(target)}>
            <Crosshair size={14} />
          </button>
          <button type="button" className="adm-btn" aria-label={pick(COPY.close)} title={pick(COPY.close)} onClick={onClose}>
            <X size={14} />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {target.kind === "city" ? (
          <CityDetails code={target.code} city={target.city} days={days} local={local} />
        ) : (
          <div className="space-y-4">
            {country && (
              <div className="grid grid-cols-2 gap-2">
                <Stat label={pick(COPY.registrations)} value={country.users} />
                <Stat label={pick(COPY.verified)} value={country.verified} />
                <Stat label={pick(COPY.services)} value={country.active_services} />
                <Stat label={pick(COPY.requests)} value={country.requests} />
                <Stat label={pick(COPY.recent)} value={country.recent_users} />
              </div>
            )}
            <div>
              <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-panel-muted">{pick(COPY.cities)}</p>
              {countryCities.length === 0 ? (
                <p className="text-xs text-panel-muted">—</p>
              ) : (
                <ul className="divide-y divide-panel-border rounded-lg border border-panel-border">
                  {countryCities.map((c) => (
                    <li key={`${c.country_code}-${c.city}`}>
                      <button type="button" onClick={() => onSelectCity(c.country_code, c.city)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-elev/60">
                        <span className="min-w-0 truncate font-medium text-fg">{c.city}</span>
                        <span className="shrink-0 text-panel-muted">
                          {c.users} · {c.active_services} · {c.requests}
                          {!matchedKeys.has(`${c.country_code}|${c.city}`) ? ` · ${pick(COPY.noCoords)}` : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
