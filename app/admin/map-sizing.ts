/**
 * Dünya haritası ölçü ve yakınlaştırma yardımcıları. Etiket/işaretçi boyutları EKRAN PİKSELİNDE tanımlanır (bkz. audience-choropleth.ts):
 * SVG viewBox'ı kapsayıcıya sığacak şekilde ölçeklendiği için viewBox birimiyle yazılan boyut dar ekranda küçülür.
 * Çizim tarafı `1 / scale` ile pikseli viewBox birimine çevirir.
 */
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** viewBox birimi başına ekran pikseli. */
export function mapScale(clientWidth: number, viewBoxWidth: number): number {
  return clientWidth > 0 && viewBoxWidth > 0 ? clientWidth / viewBoxWidth : 1;
}

/** Yakınlaştırma durumu: k ölçek (1..10), tx/ty viewBox birimiyle kaydırma. Ekran = k * nokta + t. */
export type MapView = { k: number; tx: number; ty: number };
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 10;
export const IDENTITY_VIEW: MapView = { k: 1, tx: 0, ty: 0 };

/** Ölçeği 1..10'a, kaydırmayı harita sınırlarına (boşluk göstermeyecek şekilde) sıkıştırır. */
export function clampView(v: MapView, w: number, h: number): MapView {
  const k = clamp(v.k, MIN_ZOOM, MAX_ZOOM);
  return { k, tx: clamp(v.tx, w * (1 - k), 0), ty: clamp(v.ty, h * (1 - k), 0) };
}

/** (px,py) viewBox noktası ekranda sabit kalacak şekilde ölçeği factor kadar çarpar. */
export function zoomAt(v: MapView, factor: number, px: number, py: number, w: number, h: number): MapView {
  const k = clamp(v.k * factor, MIN_ZOOM, MAX_ZOOM);
  const f = k / v.k;
  return clampView({ k, tx: px - (px - v.tx) * f, ty: py - (py - v.ty) * f }, w, h);
}

export const panBy = (v: MapView, dx: number, dy: number, w: number, h: number): MapView => clampView({ ...v, tx: v.tx + dx, ty: v.ty + dy }, w, h);

/** Dünya noktası (zoom'suz viewBox koordinatı) ekranın ortasına gelecek şekilde ölçeği k yapar. */
export function centerOn(wx: number, wy: number, k: number, w: number, h: number): MapView {
  const kk = clamp(k, MIN_ZOOM, MAX_ZOOM);
  return clampView({ k: kk, tx: w / 2 - wx * kk, ty: h / 2 - wy * kk }, w, h);
}
