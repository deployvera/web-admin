import { useRef, useState } from "react";
import { aiAssistantFor, selfReportedSource } from "../marketing/ai-referrers";
import { Card } from "../clientarea/ui";
import { usePreferences } from "../i18n/context";
import type { AdminAudienceReport } from "../api/client";
import { matchCity } from "./city-geo";
import { CITY_ZOOM, type Cluster } from "./city-cluster";
import { AudienceDetailPanel, MAP_COPY, type PanelTarget } from "./audience-city-panel";
import { MAX_ZOOM, IDENTITY_VIEW, centerOn } from "./map-sizing";
import { viewLevel } from "./audience-choropleth";
import type { CityDot, CountryActions, MapViewport } from "./audience-map-layers";
import { AudienceTables, MapCanvas, MapFooter, MapHeader, ZoomControls } from "./audience-map-parts";
import { VIEW_H, VIEW_W, useMapView, useWorldMap } from "./use-map-view";
import { useCityLayout, useCityMatching, useCountryLayout, useCountryStats, useRoving, visibleIds } from "./use-audience-layout";

/** ISO-2 ülke kodunu Unicode bayrak emojisine dönüştürür (ör. "TR" -> "🇹🇷"). */
export function countryFlag(code: string | null | undefined): string {
  const clean = String(code ?? "").trim().toUpperCase();
  if (clean === "TÜRKIYE" || clean === "TURKIYE" || clean === "TURKEY") return "🇹🇷";
  if (!/^[A-Z]{2}$/.test(clean)) return "🌐";
  return String.fromCodePoint(
    0x1f1e6 + (clean.charCodeAt(0) - 65),
    0x1f1e6 + (clean.charCodeAt(1) - 65),
  );
}

const LANGUAGE_META: Record<string, { flag: string; label: string }> = {
  tr: { flag: "🇹🇷", label: "Türkçe (tr)" },
  en: { flag: "🇺🇸", label: "English (en)" },
  zh: { flag: "🇨🇳", label: "中文 / Çince (zh)" },
  de: { flag: "🇩🇪", label: "Deutsch (de)" },
  fr: { flag: "🇫🇷", label: "Français (fr)" },
  unknown: { flag: "🌐", label: "Belirtilmedi" },
};

export function languageBadgeInfo(lang: string | null | undefined) {
  const key = String(lang ?? "unknown").trim().toLowerCase();
  return LANGUAGE_META[key] ?? { flag: "🌐", label: key };
}

function SourceLogo({ kind }: { kind: string }) {
  if (/google/.test(kind)) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
        <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.9-3a7.2 7.2 0 0 1-10.7-3.8H1.4v3A12 12 0 0 0 12 24z" />
        <path fill="#FBBC05" d="M5.4 14.2a7.2 7.2 0 0 1 0-4.4v-3H1.4a12 12 0 0 0 0 10.4l4-3z" />
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.9 11.9 0 0 0 1.4 6.8l4 3A7.1 7.1 0 0 1 12 4.8z" />
      </svg>
    );
  }
  if (/bing/.test(kind)) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <path fill="#00809D" d="M5 3v15.4l4.2 2.4 9.8-5.6V10l-7.2-2.5 1.8 4.4 2.7 1.1-7.1 4V4.8L5 3z" />
      </svg>
    );
  }
  if (/youtube|youtu\.be/.test(kind)) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="4" fill="#FF0000" />
        <polygon points="10,9 16,12 10,15" fill="#FFFFFF" />
      </svg>
    );
  }
  if (/github/.test(kind)) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true">
        <path d="M12 .5C5.4.5 0 5.9 0 12.5c0 5.3 3.4 9.8 8.2 11.4.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.5-1.4-1.3-1.8-1.3-1.8-1.1-.8.1-.8.1-.8 1.2.1 1.9 1.3 1.9 1.3 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.3-3.2-.1-.3-.6-1.6.1-3.2 0 0 1-.3 3.3 1.2a11.3 11.3 0 0 1 6 0C17.3 4.8 18.3 5.1 18.3 5.1c.7 1.6.2 2.9.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.7-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 24 12.5C24 5.9 18.6.5 12 .5z" />
      </svg>
    );
  }
  if (/twitter|x\.com/.test(kind)) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true">
        <path d="M18.2 2.2h3.4l-7.4 8.5L23 21.8h-6.8l-5.3-7-6.1 7H1.4l7.9-9.1L1 2.2h7l4.8 6.4 5.4-6.4zm-1.2 17.6h1.9L7.1 4.1H5.1l11.9 15.7z" />
      </svg>
    );
  }
  if (/reddit/.test(kind)) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#FF4500" />
        <circle cx="9" cy="12.5" r="1.4" fill="#FFF" />
        <circle cx="15" cy="12.5" r="1.4" fill="#FFF" />
        <path d="M8.5 15.8c1 .9 2.2 1.2 3.5 1.2s2.5-.3 3.5-1.2" stroke="#FFF" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (/linkedin/.test(kind)) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#0A66C2" />
        <path fill="#FFF" d="M7 10h2.5v7H7zm1.2-3.5a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8zM11.5 10H14v1c.5-.8 1.4-1.2 2.4-1.2 2 0 3.1 1.2 3.1 3.5V17H17v-3.3c0-1-.4-1.7-1.4-1.7-.9 0-1.6.6-1.6 1.7V17h-2.5v-7z" />
      </svg>
    );
  }
  if (/friend/.test(kind)) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
        <circle cx="9" cy="7" r="3" />
        <path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5" />
        <path d="M16 11h6m-3-3v6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}

/** Kaynak + ortam bilgisini platform logosuyla renkli rozete çevirir. */
export function SourceBadge({
  source,
  medium,
  referrerHost,
  campaign,
}: {
  source?: string | null;
  medium?: string | null;
  referrerHost?: string | null;
  campaign?: string | null;
}) {
  const src = String(source || referrerHost || "direct").trim().toLowerCase();
  const med = String(medium || "").trim().toLowerCase();

  let style = "border-panel-border bg-elev text-panel-muted";
  let label = source || referrerHost || "Doğrudan";

  const selfReported = selfReportedSource(source, medium, campaign);
  const assistant = selfReported?.kind === "assistant" ? { label: selfReported.label } : aiAssistantFor(src);

  if (assistant) {
    style = "border-emerald-400/40 bg-emerald-400/15 text-emerald-200";
    label = assistant.label;
  } else if (selfReported) {
    label = selfReported.label;
  } else if (/google/.test(src)) {
    style = "border-blue-500/35 bg-blue-500/12 text-blue-200";
    label = med === "organic" ? "Google SEO" : med === "self_reported" ? "Google (beyan)" : "Google";
  } else if (/bing/.test(src)) {
    style = "border-teal-500/40 bg-teal-500/15 text-teal-200";
    label = med === "organic" ? "Bing SEO" : "Bing";
  } else if (/baidu|yandex|duckduckgo|yahoo|brave|ecosia/.test(src)) {
    style = "border-emerald-500/40 bg-emerald-500/15 text-emerald-200";
    label = `${label} · Arama`;
  } else if (/youtube|youtu\.be/.test(src)) {
    style = "border-red-500/40 bg-red-500/15 text-red-200";
    label = "YouTube";
  } else if (/github/.test(src)) {
    style = "border-violet-500/40 bg-violet-500/15 text-violet-200";
    label = "GitHub";
  } else if (/twitter|x\.com/.test(src)) {
    style = "border-sky-500/40 bg-sky-500/15 text-sky-200";
    label = "X / Twitter";
  } else if (/reddit/.test(src)) {
    style = "border-orange-500/40 bg-orange-500/15 text-orange-200";
    label = "Reddit";
  } else if (/linkedin/.test(src)) {
    style = "border-blue-600/40 bg-blue-600/15 text-blue-200";
    label = "LinkedIn";
  } else if (src === "friend") {
    style = "border-lime-500/40 bg-lime-500/15 text-lime-200";
    label = "Arkadaş tavsiyesi";
  }

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${style}`}>
      <SourceLogo kind={src} />
      <span>{label}</span>
    </span>
  );
}

type CountryStat = {
  country_code: string;
  country_name: string;
  users: number;
  verified: number;
  recent_users: number;
  active_services: number;
  requests: number;
};

type CityStat = AdminAudienceReport["byCity"][number];

const CITY_FOCUS_MIN_ZOOM = 6;
const CLUSTER_ZOOM_FACTOR = 2.2;

type CityBuild = {
  layout: ReturnType<typeof useCityLayout>;
  panel: PanelTarget | null;
  tabId: string | null;
  clusterLabel: string;
  onCity: (code: string, city: string) => void;
  onCluster: (cl: Cluster) => void;
  onTab: (id: string) => void;
};

/** Yerleşim sonuçlarını etkileşimli şehir noktalarına çevirir (tek şehir: panel; küme: yakınlaş). */
function buildCityDots(b: CityBuild): CityDot[] {
  return b.layout.results.map((r) => {
    const cl = b.layout.clusters.get(r.key) as Cluster;
    const single = cl.members.length === 1;
    const m = cl.members[0];
    const code = m.key.split("|")[0];
    return {
      ...r,
      count: cl.members.length,
      selected: single && b.panel?.kind === "city" && b.panel.code === code && b.panel.city === m.name,
      ariaLabel: single ? `${m.name}: ${m.users}` : `${cl.members.length} ${b.clusterLabel}: ${cl.users}`,
      testId: single ? "city-bubble" : "city-cluster",
      tabIndex: b.tabId === r.key ? 0 : -1,
      onActivate: () => { if (single) b.onCity(code, m.name); else b.onCluster(cl); },
      onTab: () => b.onTab(r.key),
    };
  });
}

export function AudienceWorldMap({ countries, cities = [], days = 30 }: { countries: CountryStat[]; cities?: CityStat[]; days?: number }) {
  const { pick } = usePreferences();
  const world = useWorldMap();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const keyRef = useRef<(e: React.KeyboardEvent) => boolean>(() => false);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelTarget | null>(null);
  const map = useMapView(svgRef, (e) => keyRef.current(e));
  const { scale, view, setView, viewRef } = map;
  const match = useCityMatching(view.k > 1 || panel !== null, cities);
  const level = viewLevel(view.k, CITY_ZOOM) === "city" && match.cityIndex !== null ? "city" : "country";
  const stats = useCountryStats(world, countries);
  const countryLayout = useCountryLayout(stats, view.k, scale, level);
  const cityLayout = useCityLayout(level === "city", match.cityIndex, match.knownCities, view.k, scale);
  const viewport: MapViewport = { width: VIEW_W * scale, height: VIEW_H * scale, offsetX: view.tx * scale, offsetY: view.ty * scale };

  const rovingIds = visibleIds(
    level === "city"
      ? cityLayout.results.map((r) => ({ id: r.key, x: r.x, y: r.y }))
      : countryLayout.labels.map((l) => ({ id: l.code, x: l.ax, y: l.ay })),
    viewport.offsetX, viewport.offsetY, scale,
  );
  const roving = useRoving(rovingIds, svgRef);
  keyRef.current = roving.onKey;

  const openCity = (code: string, city: string) => setPanel({ kind: "city", code, city });
  const openCountry = (code: string) => { setSelectedCode(code); setPanel({ kind: "country", code }); };
  const focusTarget = (t: PanelTarget) => {
    if (t.kind === "city") {
      const pt = match.cityIndex ? matchCity(match.cityIndex, t.code, t.city) : null;
      if (pt) setView(centerOn(pt.x, pt.y, Math.max(viewRef.current.k, CITY_FOCUS_MIN_ZOOM), VIEW_W, VIEW_H));
      return;
    }
    const g = stats.geo.get(t.code);
    if (g) setView(centerOn(g.cx, g.cy, 3, VIEW_W, VIEW_H));
  };
  const zoomIntoCluster = (cl: Cluster) => {
    const v = viewRef.current;
    setView(centerOn((cl.x - v.tx) / v.k, (cl.y - v.ty) / v.k, Math.min(MAX_ZOOM, v.k * CLUSTER_ZOOM_FACTOR), VIEW_W, VIEW_H));
  };

  const activeStat = (selectedCode ? stats.byCode.get(selectedCode) : undefined) ?? [...stats.byCode.values()].sort((a, b) => b.users - a.users)[0] ?? null;
  const actions: CountryActions = {
    selectedCode: activeStat?.country_code ?? null,
    tabId: roving.tabId,
    flag: countryFlag,
    describe: (c) => `${c.country_name}: ${c.users} ${pick(MAP_COPY.colRegs)}, ${c.active_services} ${pick(MAP_COPY.colServices)}, ${c.requests} ${pick(MAP_COPY.colRequests)}`,
    onSelect: setSelectedCode,
    onOpen: openCountry,
    onTab: roving.setTab,
  };
  const cityDots = buildCityDots({
    layout: cityLayout, panel, tabId: roving.tabId, clusterLabel: pick(MAP_COPY.cluster),
    onCity: openCity, onCluster: zoomIntoCluster, onTab: roving.setTab,
  });

  return (
    <Card className="overflow-hidden border-panel-border bg-[#0b1014]">
      <MapHeader active={activeStat} flag={countryFlag} />
      <div className={`grid gap-4 p-4 ${panel ? "lg:grid-cols-[minmax(0,1fr)_21rem]" : ""}`} onKeyDown={(e) => { if (e.key === "Escape" && panel) setPanel(null); }}>
        <div className="relative min-w-0">
          <ZoomControls zoom={view.k} onZoom={(f) => map.zoomBy(f)} onReset={() => setView(IDENTITY_VIEW)} />
          <MapCanvas
            svgRef={svgRef} handlers={map.handlers} dragMoved={map.dragMoved} view={view} scale={scale} viewport={viewport} level={level}
            world={world} stats={stats.byCode} countryLayout={countryLayout} cityDots={cityDots} actions={actions}
          />
          <MapFooter coverage={match.coverage} unplacedCountries={stats.unplaced} level={level} loading={!world} />
          <AudienceTables countries={countries} cities={cities} onOpenCountry={openCountry} onOpenCity={openCity} />
        </div>
        {panel && (
          <AudienceDetailPanel
            target={panel} countries={countries} cities={cities} days={days} matchedKeys={match.matchedKeys} flag={countryFlag}
            onClose={() => setPanel(null)}
            onSelectCity={(code, city) => { openCity(code, city); focusTarget({ kind: "city", code, city }); }}
            onFocus={focusTarget}
          />
        )}
      </div>
    </Card>
  );
}
