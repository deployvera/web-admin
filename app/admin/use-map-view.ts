import { useEffect, useRef, useState } from "react";
import type { WorldData } from "./data/world-geometry";
import type { CityData } from "./city-geo";
import { IDENTITY_VIEW, mapScale, panBy, zoomAt, type MapView } from "./map-sizing";

export const VIEW_W = 1000;
export const VIEW_H = 500;
const KEY_PAN_STEP = 60;
const KEY_ZOOM_FACTOR = 1.4;
const DRAG_THRESHOLD_PX = 4;
const WHEEL_SPEED = 0.0015;
const PINCH_SPEED = 0.01;
const DEFAULT_WIDTH_PX = 800;

/** Ülke şekilleri sayfa paketine girmez: ~117 KB JSON yalnızca harita görününce ayrı parça olarak yüklenir. */
export function useWorldMap(): WorldData | null {
  const [data, setData] = useState<WorldData | null>(null);
  useEffect(() => {
    let alive = true;
    import("./data/world-map.json")
      .then((m) => { if (alive) setData((m.default ?? m) as WorldData); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return data;
}

/** Şehir koordinatları (~600 KB) yalnız yakınlaşılınca ayrı parça olarak yüklenir. */
export function useCityData(enabled: boolean): CityData | null {
  const [data, setData] = useState<CityData | null>(null);
  useEffect(() => {
    if (!enabled || data) return;
    let alive = true;
    import("./data/world-cities.json")
      .then((m) => { if (alive) setData((m.default ?? m) as unknown as CityData); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [enabled, data]);
  return data;
}

/** Çizim genişliği (px): boyutlar viewBox'a değil bu ölçüye göre sabit piksele çevrilir. */
function useWidth(ref: React.RefObject<SVGSVGElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(el.getBoundingClientRect().width);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/** Yakınlaştırma/kaydırma durumu ve fare, tekerlek, klavye etkileşimi. `onKeyFirst` true dönerse tuş kendi işini yapmış sayılır. */
export function useMapView(svgRef: React.RefObject<SVGSVGElement | null>, onKeyFirst: (e: React.KeyboardEvent) => boolean) {
  const measured = useWidth(svgRef);
  const width = measured > 0 ? measured : DEFAULT_WIDTH_PX;
  const scale = mapScale(width, VIEW_W);
  const [view, setView] = useState<MapView>(IDENTITY_VIEW);
  const viewRef = useRef(view);
  viewRef.current = view;
  const drag = useRef<{ x: number; y: number } | null>(null);
  const dragMoved = useRef(false);
  const zoomBy = (f: number, px = VIEW_W / 2, py = VIEW_H / 2) => setView((v) => zoomAt(v, f, px, py, VIEW_W, VIEW_H));
  const toVb = (clientX: number, clientY: number): [number, number] => {
    const r = svgRef.current?.getBoundingClientRect();
    return r && r.width ? [((clientX - r.left) / r.width) * VIEW_W, ((clientY - r.top) / r.height) * VIEW_H] : [VIEW_W / 2, VIEW_H / 2];
  };
  // Tekerlek / trackpad pinch (ctrl+tekerlek): sayfa kaydırmasını engellemek için passive olmayan dinleyici.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const [px, py] = toVb(e.clientX, e.clientY);
      zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? PINCH_SPEED : WHEEL_SPEED)), px, py);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const pan = (dx: number, dy: number) => setView((v) => panBy(v, dx, dy, VIEW_W, VIEW_H));
  const handlers = {
    onKeyDown: (e: React.KeyboardEvent) => {
      if (onKeyFirst(e)) return;
      if (e.key === "+" || e.key === "=") zoomBy(KEY_ZOOM_FACTOR);
      else if (e.key === "-" || e.key === "_") zoomBy(1 / KEY_ZOOM_FACTOR);
      else if (e.key === "0") setView(IDENTITY_VIEW);
      else if (e.key === "ArrowLeft") pan(KEY_PAN_STEP, 0);
      else if (e.key === "ArrowRight") pan(-KEY_PAN_STEP, 0);
      else if (e.key === "ArrowUp") pan(0, KEY_PAN_STEP);
      else if (e.key === "ArrowDown") pan(0, -KEY_PAN_STEP);
      else return;
      e.preventDefault();
    },
    onPointerDown: (e: React.PointerEvent) => { dragMoved.current = false; drag.current = { x: e.clientX, y: e.clientY }; },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d || e.buttons !== 1) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!dragMoved.current && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      dragMoved.current = true; d.x = e.clientX; d.y = e.clientY;
      pan(dx / scale, dy / scale);
    },
    onPointerUp: () => { drag.current = null; },
    onPointerLeave: () => { drag.current = null; },
    onDoubleClick: (e: React.MouseEvent) => { const [px, py] = toVb(e.clientX, e.clientY); zoomBy(2, px, py); },
  };
  return { width, scale, view, setView, viewRef, dragMoved, zoomBy, handlers };
}
