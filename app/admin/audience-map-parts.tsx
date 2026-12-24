import { Globe2 } from "lucide-react";
import { usePreferences } from "../i18n/context";
import { MAP_COPY } from "./audience-city-panel";
import { stepFillOpacity, stepRanges, type ViewLevel } from "./audience-choropleth";
import { MAX_ZOOM, type MapView } from "./map-sizing";
import { CityLayer, CountryFills, CountryLabels, NeutralLandmass, type CityDot, type CountryActions, type CountryFillStat, type MapViewport } from "./audience-map-layers";
import type { WorldData } from "./data/world-geometry";
import type { PlacedLabel } from "./audience-choropleth";
import { VIEW_H, VIEW_W } from "./use-map-view";

type Active = { country_code: string; country_name: string; users: number; active_services: number; requests: number };

export function MapHeader({ active, flag }: { active: Active | null; flag: (code: string) => string }) {
  const { pick } = usePreferences();
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-panel-border px-5 py-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent"><Globe2 size={17} /></span>
        <div>
          <h2 className="text-sm font-semibold text-fg">Dünya Üzerinde Kullanıcı & Trafik Haritası</h2>
          <p className="text-xs text-panel-muted">Üzerine gelerek veya tıklayarak ülke bazlı kullanıcı ve istek yoğunluğunu inceleyin. {pick(MAP_COPY.hint)}</p>
        </div>
      </div>
      {active && (
        <div className="flex items-center gap-3 rounded-xl border border-accent/30 bg-accent/10 px-3.5 py-2 text-xs">
          <span className="text-lg leading-none">{flag(active.country_code)}</span>
          <div>
            <p className="font-semibold text-fg">{active.country_name} ({active.country_code})</p>
            <p className="text-panel-muted">{active.users} {pick(MAP_COPY.colRegs)} · {active.active_services} {pick(MAP_COPY.colServices)} · {active.requests} {pick(MAP_COPY.colRequests)}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function ZoomControls({ zoom, onZoom, onReset }: { zoom: number; onZoom: (factor: number) => void; onReset: () => void }) {
  const { pick } = usePreferences();
  const step = 1.6;
  return (
    <div className="absolute right-2 top-2 z-10 flex flex-col gap-1" role="group" aria-label={pick(MAP_COPY.controls)}>
      <button type="button" className="adm-btn" aria-label={pick(MAP_COPY.zoomIn)} title={pick(MAP_COPY.zoomIn)} onClick={() => onZoom(step)} disabled={zoom >= MAX_ZOOM}>+</button>
      <button type="button" className="adm-btn" aria-label={pick(MAP_COPY.zoomOut)} title={pick(MAP_COPY.zoomOut)} onClick={() => onZoom(1 / step)} disabled={zoom <= 1}>−</button>
      <button type="button" className="adm-btn" onClick={onReset} disabled={zoom === 1}>{pick(MAP_COPY.reset)}</button>
    </div>
  );
}

/** Kaynak, kapsama notu, "haritada olmayan ülke" notu ve gösterge (seviyeye göre açılan dolgu tonlarıyla). */
export function MapFooter({ coverage, unplacedCountries, level, loading }: { coverage: { matched: number; unmatched: number } | null; unplacedCountries: number; level: ViewLevel; loading: boolean }) {
  const { pick } = usePreferences();
  return (
    <>
      <p className="px-1 pt-1 text-[11px] text-panel-muted" data-testid="city-coverage">
        <a className="hover:underline" href="https://www.geonames.org/" target="_blank" rel="noreferrer noopener" data-testid="geonames-attribution">{pick(MAP_COPY.attribution)}</a>
        {coverage && coverage.unmatched > 0 ? ` · ${coverage.matched} ${pick(MAP_COPY.citiesOnMap)}; ${coverage.unmatched} ${pick(MAP_COPY.notOnMap)}.` : ""}
        {unplacedCountries > 0 ? ` · ${unplacedCountries} ${pick(MAP_COPY.countriesNotOnMap)}.` : ""}
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 pt-1 text-[11px] text-panel-muted" data-testid="choropleth-legend">
        <span id="dv-legend-title">{pick(MAP_COPY.legendCountry)}:</span>
        <ul className="contents" aria-labelledby="dv-legend-title">
          {stepRanges().map((range, i) => (
            <li key={range} className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-4 rounded-sm border border-brand/60" style={{ background: "var(--color-brand)", opacity: stepFillOpacity(i, level) }} aria-hidden="true" />
              {range}
            </li>
          ))}
        </ul>
      </div>
      {loading && <p className="px-1 pt-1 text-xs text-panel-muted">Harita yükleniyor…</p>}
    </>
  );
}

type CountryRow = { country_code: string; country_name: string; users: number; active_services: number; requests: number };
type CityRow = CountryRow & { city: string };

/** Ekran okuyucu / klavye için tablolar: her ülke ve şehir bir düğmedir (şehir katmanında ülke dolgularına alternatif). */
export function AudienceTables({ countries, cities, onOpenCountry, onOpenCity }: { countries: readonly CountryRow[]; cities: readonly CityRow[]; onOpenCountry: (code: string) => void; onOpenCity: (code: string, city: string) => void }) {
  const { pick } = usePreferences();
  return (
    <>
      <table className="sr-only">
        <caption>Ülke bazlı kullanıcı ve trafik</caption>
        <thead><tr><th>Ülke</th><th>Kayıt</th><th>Aktif hizmet</th><th>İstek</th></tr></thead>
        <tbody>
          {countries.map((c) => (
            <tr key={c.country_code}>
              <td><button type="button" onClick={() => onOpenCountry(c.country_code.trim().toUpperCase())}>{c.country_name} ({c.country_code})</button></td>
              <td>{c.users}</td><td>{c.active_services}</td><td>{c.requests}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="sr-only">
        <caption>{pick(MAP_COPY.tableCaption)}</caption>
        <thead><tr><th>{pick(MAP_COPY.colCity)}</th><th>{pick(MAP_COPY.colCountry)}</th><th>{pick(MAP_COPY.colRegs)}</th><th>{pick(MAP_COPY.colServices)}</th><th>{pick(MAP_COPY.colRequests)}</th></tr></thead>
        <tbody>
          {cities.map((c) => (
            <tr key={`${c.country_code}-${c.city}`}>
              <td><button type="button" onClick={() => onOpenCity(c.country_code, c.city)}>{c.city}</button></td>
              <td>{c.country_name} ({c.country_code})</td><td>{c.users}</td><td>{c.active_services}</td><td>{c.requests}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

const MAP_ARIA_LABEL = "Dünya kullanıcı dağılım haritası; ülke listesi aşağıda erişilebilir tablo olarak da verilmiştir";

type CanvasProps = {
  svgRef: React.RefObject<SVGSVGElement | null>;
  handlers: React.SVGAttributes<SVGSVGElement>;
  dragMoved: React.RefObject<boolean>;
  view: MapView;
  scale: number;
  viewport: MapViewport;
  level: ViewLevel;
  world: WorldData | null;
  stats: ReadonlyMap<string, CountryFillStat>;
  countryLayout: { labels: PlacedLabel[]; markerCodes: ReadonlySet<string> };
  cityDots: CityDot[];
  actions: CountryActions;
};

/**
 * Harita SVG'si. role="group": role="img" içindeki düğmeleri yardımcı teknolojiden gizlerdi; grup etiketli kalır,
 * ülke/şehir hedefleri (role="button") erişilebilir ağaçta görünür.
 */
export function MapCanvas(p: CanvasProps) {
  return (
    <svg
      ref={p.svgRef} tabIndex={0} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="group" aria-label={MAP_ARIA_LABEL}
      className={`h-auto w-full select-none touch-none ${p.view.k > 1 ? "cursor-grab" : ""}`} {...p.handlers}
    >
      <defs>
        <radialGradient id="dv-globe-glow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="rgba(163, 230, 53, 0.08)" />
          <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="url(#dv-globe-glow)" rx="14" />
      <g transform={`translate(${p.view.tx} ${p.view.ty}) scale(${p.view.k})`}>
        {p.world ? <NeutralLandmass world={p.world} /> : null}
        {p.world ? <CountryFills world={p.world} stats={p.stats} level={p.level} markerCodes={p.countryLayout.markerCodes} actions={p.actions} dragMoved={p.dragMoved} /> : null}
      </g>
      {p.level === "country" && <CountryLabels labels={p.countryLayout.labels} scale={p.scale} viewport={p.viewport} markerCodes={p.countryLayout.markerCodes} stats={p.stats} actions={p.actions} dragMoved={p.dragMoved} />}
      {p.level === "city" && <CityLayer dots={p.cityDots} scale={p.scale} viewport={p.viewport} dragMoved={p.dragMoved} />}
    </svg>
  );
}
