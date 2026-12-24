/**
 * Kullanıcı haritası mantığı (React'siz, birim testli): ülke dolgu basamakları, bayrak+sayı etiketlerinin çakışmasız
 * yerleşimi, küçük ülke işaretçisi kuralı ve ülke/şehir görünümü seçimi. Tüm ölçüler EKRAN pikselindedir.
 */
export type ViewLevel = "country" | "city";
export type Box = { x: number; y: number; w: number; h: number };

/** Dolgu basamakları: her biri en az `min` kullanıcıdan başlar (1, 2-4, 5-19, 20+). */
export const COUNTRY_STEPS: ReadonlyArray<{ min: number; opacity: number }> = [
  { min: 1, opacity: 0.3 },
  { min: 2, opacity: 0.5 },
  { min: 5, opacity: 0.7 },
  { min: 20, opacity: 0.92 },
];
/** Şehir görünümünde ülke dolgusu bu çarpanla açılır; şehir noktaları öne çıkar. */
export const CITY_LEVEL_FILL_FACTOR = 0.45;
/** Ekranda bu pikselden küçük görünen ülkeye yeşil işaretçi eklenir (şekil dolgusu seçilemez). */
export const SMALL_COUNTRY_PX = 16;
/**
 * Etiket politikası: >= COMPACT_BELOW_PX genişlikte normal etiket (çakışma sıfır garanti); daha dar ekranda kompakt etiket
 * (küçük bayrak/yazı/boşluk) kullanılır ki çakışma en aza insin. Çapadan uzaklaşan etiket (MAX_UNLED_DISTANCE_PX'ten fazla) hep kılavuz çizgili.
 */
export const COMPACT_BELOW_PX = 520;
export const MAX_UNLED_DISTANCE_PX = 2;
export const MARKER_RADIUS_PX = 5;
const MARKER_CLEARANCE_PX = 2;
export type LabelMetrics = { flag: number; font: number; height: number; pad: number; gap: number; digit: number };
export const LABEL_METRICS: Record<"regular" | "compact", LabelMetrics> = {
  regular: { flag: 14, font: 11, height: 20, pad: 6, gap: 3, digit: 7 },
  compact: { flag: 11, font: 9, height: 15, pad: 3, gap: 2, digit: 5.5 },
};
export const LABEL_FONT_SIZE_PX = LABEL_METRICS.regular.font;
export const LABEL_HEIGHT_PX = LABEL_METRICS.regular.height;
const LABEL_PAD_PX = LABEL_METRICS.regular.pad;
const BOX_MARGIN_PX = 2;
const RING_STEP_PX = 12;
const RING_COUNT = 40;
const RING_DIRECTIONS = 12;
const GRID_STEP_PX = 6;
const DOT_GAP_PX = 4;
export const CITY_DOT_MIN_PX = 4;
export const CITY_DOT_MAX_PX = 11;

/** Kullanıcı sayısından basamak (0..n-1); kullanıcısı olmayan ülke için -1. */
export function countStep(users: number): number {
  let step = -1;
  COUNTRY_STEPS.forEach((s, i) => { if (users >= s.min) step = i; });
  return step;
}

export function stepFillOpacity(step: number, level: ViewLevel): number {
  const base = COUNTRY_STEPS[Math.min(Math.max(step, 0), COUNTRY_STEPS.length - 1)].opacity;
  return level === "city" ? base * CITY_LEVEL_FILL_FACTOR : base;
}

/** Gösterge metinleri: "1", "2–4", "5–19", "20+". */
export function stepRanges(): string[] {
  return COUNTRY_STEPS.map((s, i) => {
    const next = COUNTRY_STEPS[i + 1];
    if (!next) return `${s.min}+`;
    return next.min - 1 === s.min ? `${s.min}` : `${s.min}–${next.min - 1}`;
  });
}

/** `cityZoom` ve üstünde şehirler çizilir, altında ülke dolguları. */
export function viewLevel(zoom: number, cityZoom: number): ViewLevel {
  return zoom >= cityZoom ? "city" : "country";
}

/** Şekli yoksa ya da ekranda çok küçükse (px/birim ile) küçük işaretçi çizilir. */
export function needsMarker(bounds: { w: number; h: number } | null, pxPerUnit: number): boolean {
  return bounds === null || Math.max(bounds.w, bounds.h) * pxPerUnit < SMALL_COUNTRY_PX;
}

export const isCompact = (widthPx: number): boolean => widthPx < COMPACT_BELOW_PX;
export const metricsFor = (compact: boolean): LabelMetrics => LABEL_METRICS[compact ? "compact" : "regular"];

export function labelSize(users: number, compact = false): { w: number; h: number } {
  const m = metricsFor(compact);
  return { w: m.pad * 2 + m.flag + m.gap + String(users).length * m.digit, h: m.height };
}

/** Noktası (px) ekranda (çevresindeki `margin` px tolerans dahil) görünüyor mu. */
export function isOnScreen(x: number, y: number, width: number, height: number, margin: number): boolean {
  return x >= -margin && x <= width + margin && y >= -margin && y <= height + margin;
}

/** Ok tuşlarıyla tek-sekme-durağı gezinmesi: sıralı kimlik listesinde sonraki/önceki; gezinme tuşu değilse null. */
export function nextRovingId(ids: readonly string[], current: string, key: string): string | null {
  if (ids.length === 0) return null;
  const i = ids.indexOf(current);
  if (key === "Home") return ids[0];
  if (key === "End") return ids[ids.length - 1];
  const step = key === "ArrowRight" || key === "ArrowDown" ? 1 : key === "ArrowLeft" || key === "ArrowUp" ? -1 : 0;
  if (step === 0) return null;
  if (i < 0) return ids[0];
  return ids[Math.min(ids.length - 1, Math.max(0, i + step))];
}

type CountryRow = { country_code: string; country_name: string; users: number; verified: number; recent_users: number; active_services: number; requests: number };

/** Kodu normalize edip (büyük harf, boşluksuz) aynı ülkenin satırlarını toplar; kodsuz satır atılır; girdi değişmez. */
export function mergeCountryStats<T extends CountryRow>(rows: readonly T[]): T[] {
  const byCode = new Map<string, T>();
  for (const r of rows) {
    const code = String(r.country_code ?? "").trim().toUpperCase();
    if (!code) continue;
    const prev = byCode.get(code);
    byCode.set(code, prev
      ? { ...prev, users: prev.users + r.users, verified: prev.verified + r.verified, recent_users: prev.recent_users + r.recent_users, active_services: prev.active_services + r.active_services, requests: prev.requests + r.requests }
      : { ...r, country_code: code });
  }
  return [...byCode.values()];
}

export function intersects(a: Box, b: Box, margin = BOX_MARGIN_PX): boolean {
  return a.x < b.x + b.w + margin && b.x < a.x + a.w + margin && a.y < b.y + b.h + margin && b.y < a.y + a.h + margin;
}

/** `marker`: ülkenin ekranda işaretçisi var; etiket işaretçinin üstüne konmaz. */
export type LabelInput = { code: string; users: number; x: number; y: number; marker?: boolean };
export type PlacedLabel = Box & { code: string; users: number; ax: number; ay: number; leader: boolean; compact: boolean };
type Bounds = { width: number; height: number };

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), Math.max(lo, hi));
const byWeight = <T extends { users: number; code?: string; key?: string }>(a: T, b: T) =>
  b.users - a.users || String(a.code ?? a.key).localeCompare(String(b.code ?? b.key));

/** Çapa (ax, ay) etrafında merkezden dışa doğru halka halka adaylar; her aday harita sınırına sıkıştırılır. */
function* candidates(ax: number, ay: number, w: number, h: number, bounds: Bounds): Generator<Box> {
  const at = (cx: number, cy: number): Box => ({ x: clamp(cx - w / 2, 0, bounds.width - w), y: clamp(cy - h / 2, 0, bounds.height - h), w, h });
  yield at(ax, ay);
  for (let ring = 1; ring <= RING_COUNT; ring += 1) {
    for (let d = 0; d < RING_DIRECTIONS; d += 1) {
      const angle = (d / RING_DIRECTIONS) * Math.PI * 2 - Math.PI / 2;
      yield at(ax + Math.cos(angle) * ring * RING_STEP_PX * 1.6, ay + Math.sin(angle) * ring * RING_STEP_PX);
    }
  }
  for (let gy = 0; gy <= bounds.height - h; gy += GRID_STEP_PX) {
    for (let gx = 0; gx <= bounds.width - w; gx += GRID_STEP_PX) yield { x: gx, y: gy, w, h };
  }
}

const markerBox = (x: number, y: number): Box => {
  const r = MARKER_RADIUS_PX + MARKER_CLEARANCE_PX;
  return { x: x - r, y: y - r, w: r * 2, h: r * 2 };
};

/**
 * Her ülkeye tam bir etiket (bayrak + sayı). Kalabalıktan başlayarak (çok kullanıcılı önce) çapaya en yakın boş
 * kutu seçilir; hiçbir etiket başka etiketin ya da herhangi bir ülkenin işaretçisinin üstüne konmaz. Çapadan uzaklaşan
 * etiket ince bir kılavuz çizgiyle bağlanır. Sonuç girdi sırasından ve kaydırmadan bağımsızdır (yalnız çapa/sınır girdisi).
 */
export function layoutCountryLabels(items: readonly LabelInput[], bounds: Bounds, options: { compact?: boolean } = {}): PlacedLabel[] {
  const compact = options.compact ?? false;
  const markers = items.filter((i) => i.marker).map((i) => markerBox(i.x, i.y));
  const placed: PlacedLabel[] = [];
  for (const it of [...items].sort(byWeight)) {
    const { w, h } = labelSize(it.users, compact);
    let chosen: Box | null = null;
    let fallback: Box | null = null;
    for (const box of candidates(it.x, it.y, w, h, bounds)) {
      fallback ??= box;
      if (!placed.some((p) => intersects(box, p)) && !markers.some((m) => intersects(box, m, 0))) { chosen = box; break; }
    }
    const box = chosen ?? fallback ?? { x: 0, y: 0, w, h };
    placed.push({ ...box, code: it.code, users: it.users, ax: it.x, ay: it.y, leader: distanceToBox(box, it.x, it.y) > MAX_UNLED_DISTANCE_PX, compact });
  }
  return placed;
}

function distanceToBox(b: Box, px: number, py: number): number {
  return Math.hypot(Math.max(b.x - px, 0, px - (b.x + b.w)), Math.max(b.y - py, 0, py - (b.y + b.h)));
}

/** `minRadius`: kümeler içine sayı yazıldığı için daha büyük nokta ister. */
export type CityLabelInput = { key: string; name: string; users: number; x: number; y: number; minRadius?: number };
export type CityLabelResult = CityLabelInput & { r: number; label: (Box & { text: string }) | null };

/** Şehir nokta yarıçapı (px): kullanıcı sayısına sqrt ölçekli. */
export function cityDotRadius(users: number, maxUsers: number): number {
  const t = maxUsers > 0 ? Math.min(1, Math.max(0, users / maxUsers)) : 0;
  return CITY_DOT_MIN_PX + Math.sqrt(t) * (CITY_DOT_MAX_PX - CITY_DOT_MIN_PX);
}

function cityLabelWidth(text: string): number {
  return LABEL_PAD_PX * 2 + text.length * LABEL_FONT_SIZE_PX * 0.58;
}

/**
 * Noktalar hep kalır; etiket (sağ, olmazsa sol) kullanıcı sayısı çoktan aza sırayla yerleştirilir,
 * çakışan en az kullanıcılı şehrin etiketi gizlenir (`label: null`).
 */
export function layoutCityLabels(items: readonly CityLabelInput[], bounds: Bounds): CityLabelResult[] {
  const maxUsers = Math.max(1, ...items.map((i) => i.users));
  const shown: Box[] = [];
  const results = new Map<string, CityLabelResult>();
  for (const it of [...items].sort(byWeight)) {
    const r = Math.max(cityDotRadius(it.users, maxUsers), it.minRadius ?? 0);
    const text = `${it.name} ${it.users}`;
    const w = cityLabelWidth(text);
    const y = clamp(it.y - LABEL_HEIGHT_PX / 2, 0, bounds.height - LABEL_HEIGHT_PX);
    const options: Box[] = [
      { x: it.x + r + DOT_GAP_PX, y, w, h: LABEL_HEIGHT_PX },
      { x: it.x - r - DOT_GAP_PX - w, y, w, h: LABEL_HEIGHT_PX },
    ];
    const box = options.find((o) => o.x >= 0 && o.x + o.w <= bounds.width && !shown.some((s) => intersects(o, s))) ?? null;
    if (box) shown.push(box);
    results.set(it.key, { ...it, r, label: box ? { ...box, text } : null });
  }
  return items.map((i) => results.get(i.key) as CityLabelResult);
}
