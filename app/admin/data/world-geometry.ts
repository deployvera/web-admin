/**
 * world-map.json (Natural Earth 110m, kamu malı / public domain; world-atlas üzerinden üretilmiş) ülke
 * şekilleri için yardımcılar. Şekiller yalnızca M/L/Z içeren mutlak SVG path'leridir ve 1000x500
 * viewBox'ta, haritanın kendi projeksiyonundadır; baloncuk merkezleri bu geometriden hesaplandığı için
 * ayrıca bir enlem/boylam dönüşümüne gerek kalmaz.
 */
export type WorldShape = { c: string; n: string; d: string };
export type WorldData = { w: number; h: number; countries: WorldShape[] };

/** Path içindeki en büyük halkanın alan ağırlıklı merkezi (ana kara parçası; adalar/ihraç toprakları ağırlığı çekmez). */
export function shapeCenter(d: string): [number, number] | null {
  let best: { area: number; x: number; y: number } | null = null;
  for (const ring of d.split("Z")) {
    const pts: [number, number][] = [];
    for (const m of ring.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) pts.push([Number(m[1]), Number(m[2])]);
    if (pts.length < 3) continue;
    let a2 = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < pts.length; i += 1) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % pts.length];
      const cross = x0 * y1 - x1 * y0;
      a2 += cross;
      cx += (x0 + x1) * cross;
      cy += (y0 + y1) * cross;
    }
    const area = Math.abs(a2) / 2;
    if (area < 1e-6) continue;
    if (!best || area > best.area) best = { area, x: cx / (3 * a2), y: cy / (3 * a2) };
  }
  return best ? [best.x, best.y] : null;
}

export type ShapeBounds = { w: number; h: number };

/** Ana kara parçasının (bbox alanı en büyük halka) genişlik/yüksekliği, viewBox biriminde; adalar ve antimeridyen parçaları boyutu şişirmez. */
export function shapeBounds(d: string): ShapeBounds | null {
  let best: (ShapeBounds & { area: number }) | null = null;
  for (const ring of d.split("Z")) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const m of ring.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) {
      const x = Number(m[1]), y = Number(m[2]);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    if (!Number.isFinite(minX)) continue;
    const w = maxX - minX, h = maxY - minY;
    if (!best || w * h > best.area) best = { w, h, area: w * h };
  }
  return best ? { w: best.w, h: best.h } : null;
}

export type CountryGeo = { cx: number; cy: number; bounds: ShapeBounds | null };

/**
 * İstenen ülke kodları için merkez + ana kara parçası boyutu. Çokgeni olmayanlar `fallback` merkezlerinden gelir (bounds null,
 * yani işaretçi gerekir); ikisi de yoksa kod sonuçta yoktur ve çağıran bunu "haritada yok" olarak saymalıdır.
 */
export function buildCountryGeo(world: WorldData, codes: Iterable<string>, fallback: Readonly<Record<string, [number, number]>>): Map<string, CountryGeo> {
  const wanted = new Set(codes);
  const out = new Map<string, CountryGeo>();
  for (const shape of world.countries) {
    if (!wanted.has(shape.c) || out.has(shape.c)) continue;
    const center = shapeCenter(shape.d) ?? fallback[shape.c];
    if (center) out.set(shape.c, { cx: center[0], cy: center[1], bounds: shapeBounds(shape.d) });
  }
  for (const code of wanted) {
    const center = fallback[code];
    if (!out.has(code) && center) out.set(code, { cx: center[0], cy: center[1], bounds: null });
  }
  return out;
}
