import { useMemo, useState } from "react";
import { buildCountryGeo, type CountryGeo, type WorldData } from "./data/world-geometry";
import { buildCityIndex, matchCity, matchCoverage, projectedCountryCenters, type CityIndex } from "./city-geo";
import { clusterCities, type Cluster } from "./city-cluster";
import { isCompact, isOnScreen, layoutCityLabels, layoutCountryLabels, mergeCountryStats, needsMarker, nextRovingId, type CityLabelResult, type PlacedLabel, type ViewLevel } from "./audience-choropleth";
import { VIEW_H, VIEW_W, useCityData } from "./use-map-view";

/** Küme noktasının içine sayı yazılabilmesi için en küçük yarıçap (px). */
const CLUSTER_DOT_MIN_PX = 10;
const ANCHOR_MARGIN_PX = 20;
const CITY_NAME_MAX = 16;
const CLUSTER_NAME_MAX = 10;

type CountryRow = { country_code: string; country_name: string; users: number; verified: number; recent_users: number; active_services: number; requests: number };
const FALLBACK_CENTERS = projectedCountryCenters();

/** Aynı ülkenin satırlarını toplar, merkez/şekil bilgisini ekler; konumu bulunamayan ülke sayısı `unplaced`. */
export function useCountryStats<T extends CountryRow>(world: WorldData | null, countries: readonly T[]) {
  return useMemo(() => {
    const rows = mergeCountryStats(countries).filter((c) => c.users > 0);
    const geo: Map<string, CountryGeo> = world ? buildCountryGeo(world, rows.map((c) => c.country_code), FALLBACK_CENTERS) : new Map();
    const byCode = new Map<string, T>();
    for (const c of rows) if (geo.has(c.country_code)) byCode.set(c.country_code, c);
    return { geo, byCode, unplaced: world ? rows.length - byCode.size : 0 };
  }, [countries, world]);
}

/**
 * Ülke etiketleri DÜNYA ÇERÇEVESİNDE (yakınlaştırma k'da, kaydırma 0) bir kez yerleşir; kaydırma yalnız çeviri olarak
 * uygulanır, bu yüzden sürüklerken etiketler yer değiştirmez. Bağımlılıklar: veri, k, ölçek, seviye.
 */
export function useCountryLayout(stats: { geo: Map<string, CountryGeo>; byCode: Map<string, { country_code: string; users: number }> }, k: number, scale: number, level: ViewLevel) {
  return useMemo(() => {
    const markerCodes = new Set<string>();
    if (level === "city") return { labels: [] as PlacedLabel[], markerCodes };
    const items = [...stats.byCode.values()].flatMap((c) => {
      const g = stats.geo.get(c.country_code);
      if (!g) return [];
      const marker = needsMarker(g.bounds, k * scale);
      if (marker) markerCodes.add(c.country_code);
      return [{ code: c.country_code, users: c.users, x: g.cx * k * scale, y: g.cy * k * scale, marker }];
    });
    const labels = layoutCountryLabels(items, { width: VIEW_W * k * scale, height: VIEW_H * k * scale }, { compact: isCompact(VIEW_W * scale) });
    return { labels, markerCodes };
  }, [stats, k, scale, level]);
}

export type CityStatRow = { country_code: string; city: string; users: number };
type CityInput = { key: string; name: string; x: number; y: number; users: number };

/** Şehir kümeleme + etiket yerleşimi de dünya çerçevesinde (kaydırmadan bağımsız). */
export function useCityLayout(enabled: boolean, cityIndex: CityIndex | null, rows: readonly CityStatRow[], k: number, scale: number) {
  return useMemo(() => {
    const clusters = new Map<string, Cluster>();
    if (!enabled || !cityIndex) return { results: [] as CityLabelResult[], clusters };
    const inputs = rows.flatMap((c): CityInput[] => {
      const pt = matchCity(cityIndex, c.country_code, c.city);
      return pt ? [{ key: `${c.country_code}|${c.city}`, name: c.city, x: pt.x * k, y: pt.y * k, users: c.users }] : [];
    });
    const items = clusterCities(inputs, scale).map((cl) => {
      const key = cl.members.map((m) => m.key).join(",");
      clusters.set(key, cl);
      const first = cl.members[0].name;
      const name = cl.members.length === 1 ? first.slice(0, CITY_NAME_MAX) : `${first.slice(0, CLUSTER_NAME_MAX)} +${cl.members.length - 1}`;
      return { key, name, users: cl.users, x: cl.x * scale, y: cl.y * scale, minRadius: cl.members.length > 1 ? CLUSTER_DOT_MIN_PX : 0 };
    });
    return { results: layoutCityLabels(items, { width: VIEW_W * k * scale, height: VIEW_H * k * scale }), clusters };
  }, [enabled, cityIndex, rows, k, scale]);
}

/** Şu an ekranda görünen (çapası görüş alanında) kimlikler, verilen sırayla. Noktalar dünya çerçevesinde px'tir. */
export function visibleIds(points: readonly { id: string; x: number; y: number }[], offsetX: number, offsetY: number, scale: number): string[] {
  return points.filter((p) => isOnScreen(p.x + offsetX, p.y + offsetY, VIEW_W * scale, VIEW_H * scale, ANCHOR_MARGIN_PX)).map((p) => p.id);
}

/** Şehir verisini yükler (yalnız yakınlaşınca), dizinler; harita üzerinde bulunan/bulunmayan şehirleri sayar. */
export function useCityMatching(enabled: boolean, cities: readonly { country_code: string; city: string; users: number }[]) {
  const cityData = useCityData(enabled);
  const cityIndex = useMemo(() => (cityData ? buildCityIndex(cityData) : null), [cityData]);
  const knownCities = useMemo(() => cities.filter((c) => c.city && c.city !== "Bilinmiyor"), [cities]);
  const coverage = useMemo(() => (cityIndex ? matchCoverage(cityIndex, knownCities) : null), [cityIndex, knownCities]);
  const matchedKeys = useMemo(() => {
    const set = new Set<string>();
    if (cityIndex) for (const c of knownCities) if (matchCity(cityIndex, c.country_code, c.city)) set.add(`${c.country_code}|${c.city}`);
    return set;
  }, [cityIndex, knownCities]);
  return { cityIndex, knownCities, coverage, matchedKeys };
}

/** Tek sekme durağı: `ids` görünür ve sıralıdır; mevcut durak görünmez olduysa ilk görünür öğeye düşer (odak görünmeyen yerde kalmaz). */
export function useRoving(ids: readonly string[], svgRef: React.RefObject<SVGSVGElement | null>) {
  const [tab, setTab] = useState<string | null>(null);
  const tabId = tab !== null && ids.includes(tab) ? tab : ids[0] ?? null;
  const onKey = (e: React.KeyboardEvent): boolean => {
    const from = (e.target as Element).closest?.("[data-roving]")?.getAttribute("data-roving");
    const next = from ? nextRovingId(ids, from, e.key) : null;
    if (!next) return false;
    setTab(next);
    const el = [...(svgRef.current?.querySelectorAll("[data-roving]") ?? [])].find((n) => n.getAttribute("data-roving") === next);
    (el as SVGElement | undefined)?.focus();
    e.preventDefault();
    return true;
  };
  return { tabId, setTab, onKey };
}
