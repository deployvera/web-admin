/**
 * Şehir koordinatları (GeoNames cities15000, CC BY 4.0; scripts/build-city-data.mjs ile üretilir) ve harita projeksiyonu.
 * Harita şekilleri d3 geoNaturalEarth1().fitSize([1000, 500], dünya-Antarktika) ile üretildi; aynı projeksiyon burada
 * (ölçek ve öteleme sabitleriyle) uygulanır, böylece enlem/boylam doğrudan haritanın 1000x500 viewBox'ına düşer.
 */
export type CityRow = [name: string, lat: number, lon: number, populationK: number, aliases?: string[]];
export type CityData = { v: number; c: Record<string, CityRow[]> };
export type CityPoint = { lat: number; lon: number; x: number; y: number; name: string; populationK: number };

const NE_SCALE = 185.01300522314244;
const NE_TX = 500;
const NE_TY = 287.52070856552155;
const RAD = Math.PI / 180;

/** Natural Earth I (d3-geo naturalEarth1Raw) + haritanın ölçek/öteleme sabitleri -> viewBox (1000x500) koordinatı. */
export function projectLonLat(lon: number, lat: number): [number, number] {
  const l = lon * RAD;
  const p = lat * RAD;
  const p2 = p * p;
  const p4 = p2 * p2;
  const x = l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)));
  const y = p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)));
  return [NE_TX + NE_SCALE * x, NE_TY - NE_SCALE * y];
}

/** Küçük harf + aksan atma + harf dışı karakterleri tek boşluğa indirme; NFD'nin çözmediği harfler elle. */
export function normalizeCityName(name: string | null | undefined): string {
  return String(name ?? "")
    .replace(/İ/g, "i")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe")
    .replace(/[øð]/g, "o")
    .replace(/đ/g, "d")
    .replace(/ł/g, "l")
    .replace(/þ/g, "th")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export type CityIndex = Map<string, Map<string, CityPoint>>;

/** ülke kodu -> normalize ad -> nokta. Aynı ad birden çok şehirse en kalabalık olan kazanır. */
export function buildCityIndex(data: CityData): CityIndex {
  const index: CityIndex = new Map();
  for (const [cc, rows] of Object.entries(data.c)) {
    const byName = new Map<string, CityPoint>();
    for (const [name, lat, lon, populationK, aliases] of rows) {
      const [x, y] = projectLonLat(lon, lat);
      const point: CityPoint = { lat, lon, x, y, name, populationK };
      for (const label of [name, ...(aliases ?? [])]) {
        const key = normalizeCityName(label);
        if (!key) continue;
        const prev = byName.get(key);
        if (!prev || prev.populationK < populationK) byName.set(key, point);
      }
    }
    index.set(cc, byName);
  }
  return index;
}

/** Eşleşmezse null: o şehir haritaya konmaz (yanlış konum yerine hiç konum), listede yine görünür. */
export function matchCity(index: CityIndex, countryCode: string | null | undefined, city: string | null | undefined): CityPoint | null {
  const cc = String(countryCode ?? "").trim().toUpperCase();
  const key = normalizeCityName(city);
  if (!cc || !key || key === "bilinmiyor" || key === "unknown") return null;
  return index.get(cc)?.get(key) ?? null;
}

/** Eşleşen / eşleşmeyen şehir sayısı (panelde dürüstçe gösterilir). */
export function matchCoverage(index: CityIndex, rows: Array<{ country_code: string; city: string }>): { matched: number; unmatched: number } {
  let matched = 0;
  for (const r of rows) if (matchCity(index, r.country_code, r.city)) matched += 1;
  return { matched, unmatched: rows.length - matched };
}

/**
 * Dünya şekil verisinde (110m) çokgeni olmayan ülke/bölge kodları için yaklaşık merkez (boylam, enlem).
 * Haritanın projeksiyonuyla `projectedCountryCenters()` viewBox koordinatına çevrilir; her biri işaretçi + etiket alır.
 * AQ (Antarktika) bilerek yok: harita projeksiyonunda kesilmiş olduğundan yerleştirilemez, arayüzde sayılıp bildirilir.
 */
export const COUNTRY_CENTER_LONLAT: Record<string, [lon: number, lat: number]> = {
  AI: [-63.07, 18.22], AS: [-170.7, -14.3], BQ: [-68.26, 12.2], BV: [3.4, -54.4],
  CC: [96.83, -12.16], CK: [-159.8, -21.2], CX: [105.69, -10.49], FM: [158.2, 6.9],
  GF: [-53.1, 3.9], GG: [-2.58, 49.46], GP: [-61.55, 16.25], IO: [72.4, -7.3],
  KI: [173, 1.4], MH: [171.2, 7.1], MQ: [-61, 14.64], MV: [73.5, 3.2],
  PF: [-149.4, -17.6], PN: [-128.3, -24.4], RE: [55.5, -21.1], SC: [55.45, -4.68],
  SJ: [15, 78], TC: [-71.8, 21.8], TK: [-171.8, -9.2], TV: [179.2, -8.5],
  UM: [-176.6, 28.2], VA: [12.45, 41.9], YT: [45.15, -12.83], XK: [20.9, 42.6],
};

const EDGE_SLACK = 20;

/**
 * Tablodaki merkezlerin harita (viewBox) koordinatı. Antimeridyende taşan küçük adalar (TV gibi) kenara çekilir;
 * haritanın EDGE_SLACK'ten fazla dışına düşenler (kesilmiş kutup bölgeleri) çıkarılır.
 */
export function projectedCountryCenters(): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  for (const [code, [lon, lat]] of Object.entries(COUNTRY_CENTER_LONLAT)) {
    const [x, y] = projectLonLat(lon, lat);
    if (x < -EDGE_SLACK || x > 1000 + EDGE_SLACK || y < -EDGE_SLACK || y > 500 + EDGE_SLACK) continue;
    out[code] = [Math.min(1000, Math.max(0, x)), Math.min(500, Math.max(0, y))];
  }
  return out;
}
