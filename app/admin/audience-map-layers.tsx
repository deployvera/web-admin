import { memo } from "react";
import { MARKER_RADIUS_PX, isOnScreen, metricsFor, stepFillOpacity, countStep, type CityLabelResult, type PlacedLabel, type ViewLevel } from "./audience-choropleth";
import type { WorldData } from "./data/world-geometry";

/** Harita kartı her temada koyu zemin kullanır; etiket kutuları bu zemine uyar. */
const PILL_FILL = "#0b1014";
const PILL_TEXT = "#f8fafc";
const BRAND = "var(--color-brand)";
const FOCUS_STROKE = "#ffffff";
const CULL_MARGIN_PX = 40;
/** Odaklı dolgu/işaretçi: dolgudan belirgin biçimde ayrışan beyaz kalın kenar (yalnız kalınlık değil renk de değişir). */
const FOCUS_CLASS = "outline-none focus-visible:[stroke:#ffffff] focus-visible:[stroke-width:3px]";

export type CountryFillStat = { country_code: string; country_name: string; users: number; active_services: number; requests: number };
export type MapViewport = { width: number; height: number; offsetX: number; offsetY: number };
export type CountryActions = {
  selectedCode: string | null;
  /** Tek sekme durağı (roving tabindex): odaklanabilir öğe bu kimliğe sahip olandır. */
  tabId: string | null;
  describe: (c: CountryFillStat) => string;
  flag: (code: string) => string;
  onSelect: (code: string) => void;
  onOpen: (code: string) => void;
  onTab: (id: string) => void;
};

/** Kullanıcısı olmayan ülkeler: sabit, nötr dolgu; hover ile seçim değişince yeniden çizilmez. */
export const NeutralLandmass = memo(function NeutralLandmass({ world }: { world: WorldData }) {
  return (
    <g style={{ fill: "var(--color-elev-2)", stroke: "var(--color-fg-subtle)", strokeOpacity: 0.4 }} strokeWidth="0.5" strokeLinejoin="round">
      {world.countries.map((s, i) => (
        <path key={`${s.c}-${i}`} d={s.d} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  );
});

function activateOnKey(e: React.KeyboardEvent, run: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    run();
  }
}

/** Kullanıcısı olan ülkeler yeşil dolgu (sayıya göre basamak). Şekli ekranda çok küçük olan ülke işaretçiyle seçilir. */
export function CountryFills({ world, stats, level, markerCodes, actions, dragMoved }: {
  world: WorldData;
  stats: ReadonlyMap<string, CountryFillStat>;
  level: ViewLevel;
  markerCodes: ReadonlySet<string>;
  actions: CountryActions;
  dragMoved: React.RefObject<boolean>;
}) {
  const seen = new Set<string>();
  return (
    <g strokeLinejoin="round">
      {world.countries.map((s, i) => {
        const stat = stats.get(s.c);
        if (!stat || countStep(stat.users) < 0) return null;
        const first = !seen.has(s.c);
        seen.add(s.c);
        const selected = actions.selectedCode === s.c;
        const accessible = first && !markerCodes.has(s.c);
        const label = actions.describe(stat);
        return (
          <path
            key={`${s.c}-${i}`}
            d={s.d}
            fill={BRAND}
            fillOpacity={stepFillOpacity(countStep(stat.users), level)}
            stroke={selected ? "var(--color-accent)" : BRAND}
            strokeOpacity={selected ? 1 : 0.7}
            strokeWidth={selected ? 1.6 : 0.6}
            vectorEffect="non-scaling-stroke"
            className={`cursor-pointer ${FOCUS_CLASS}`}
            {...(accessible
              ? { role: "button", tabIndex: actions.tabId === s.c ? 0 : -1, "aria-label": label, "aria-pressed": selected, "data-roving": s.c }
              : { "aria-hidden": true })}
            onMouseEnter={() => actions.onSelect(s.c)}
            onFocus={() => { actions.onSelect(s.c); actions.onTab(s.c); }}
            onClick={() => { if (!dragMoved.current) actions.onOpen(s.c); }}
            onKeyDown={accessible ? (e) => activateOnKey(e, () => actions.onOpen(s.c)) : undefined}
          >
            <title>{label}</title>
          </path>
        );
      })}
    </g>
  );
}

/** Ekran dışına kaymış öğeleri hiç çizmez; konumlar dünya çerçevesindedir, kaydırma yalnız çeviri olarak uygulanır. */
const visible = (x: number, y: number, vp: MapViewport) => isOnScreen(x + vp.offsetX, y + vp.offsetY, vp.width, vp.height, CULL_MARGIN_PX);

/** Ülke etiketleri (bayrak + sayı), px uzayında; çapadan uzaklaşanlar ince çizgiyle bağlanır. Küçük ülkelere yeşil işaretçi. */
export function CountryLabels({ labels, scale, viewport, markerCodes, stats, actions, dragMoved }: {
  labels: readonly PlacedLabel[];
  scale: number;
  viewport: MapViewport;
  markerCodes: ReadonlySet<string>;
  stats: ReadonlyMap<string, CountryFillStat>;
  actions: CountryActions;
  dragMoved: React.RefObject<boolean>;
}) {
  return (
    <g transform={`scale(${1 / scale})`} fontWeight="600">
      <g transform={`translate(${viewport.offsetX} ${viewport.offsetY})`}>
        {labels.filter((l) => visible(l.ax, l.ay, viewport)).map((l) => (
          <CountryLabel key={l.code} l={l} marker={markerCodes.has(l.code)} stat={stats.get(l.code)} actions={actions} dragMoved={dragMoved} />
        ))}
      </g>
    </g>
  );
}

function CountryLabel({ l, marker, stat, actions, dragMoved }: { l: PlacedLabel; marker: boolean; stat: CountryFillStat | undefined; actions: CountryActions; dragMoved: React.RefObject<boolean> }) {
  const m = metricsFor(l.compact);
  const selected = actions.selectedCode === l.code;
  const text = stat ? actions.describe(stat) : "";
  const open = () => { if (!dragMoved.current) actions.onOpen(l.code); };
  return (
    <g>
      {l.leader && <line x1={l.ax} y1={l.ay} x2={l.x + l.w / 2} y2={l.y + l.h / 2} stroke={BRAND} strokeOpacity={0.8} strokeWidth={1} pointerEvents="none" />}
      <g aria-hidden="true" className="cursor-pointer" onMouseEnter={() => actions.onSelect(l.code)} onClick={open}>
        <rect x={l.x} y={l.y} width={l.w} height={l.h} rx={5} fill={PILL_FILL} fillOpacity={0.9} stroke={selected ? "var(--color-accent)" : BRAND} strokeOpacity={selected ? 1 : 0.55} strokeWidth={selected ? 1.5 : 1} />
        <text x={l.x + m.pad} y={l.y + l.h / 2 + m.font * 0.36} fontSize={m.font} fill={PILL_TEXT}>
          <tspan fontSize={m.flag}>{actions.flag(l.code)}</tspan>
          <tspan dx={m.gap}>{l.users}</tspan>
        </text>
      </g>
      {marker && (
        <circle
          cx={l.ax} cy={l.ay} r={MARKER_RADIUS_PX} fill={BRAND} stroke={PILL_FILL} strokeWidth={1.5}
          className={`cursor-pointer ${FOCUS_CLASS}`}
          role="button" tabIndex={actions.tabId === l.code ? 0 : -1} aria-label={text} aria-pressed={selected} data-roving={l.code}
          onMouseEnter={() => actions.onSelect(l.code)}
          onFocus={() => { actions.onSelect(l.code); actions.onTab(l.code); }}
          onClick={open}
          onKeyDown={(e) => activateOnKey(e, () => actions.onOpen(l.code))}
        ><title>{text}</title></circle>
      )}
    </g>
  );
}

export type CityDot = CityLabelResult & { count: number; selected: boolean; ariaLabel: string; testId: string; tabIndex: 0 | -1; onActivate: () => void; onTab: () => void };

/** Şehir noktaları (yeşil) ve etiketleri; noktalar hep çizilir, çakışan etiketlerin en az kullanıcılısı gizlenir. */
export function CityLayer({ dots, scale, viewport, dragMoved }: { dots: readonly CityDot[]; scale: number; viewport: MapViewport; dragMoved: React.RefObject<boolean> }) {
  return (
    <g transform={`scale(${1 / scale})`} fontSize={11} fontWeight="600">
      <g transform={`translate(${viewport.offsetX} ${viewport.offsetY})`}>
        {[...dots].reverse().filter((d) => visible(d.x, d.y, viewport)).map((d) => (
          <g key={d.key}>
            {d.label && (
              <g aria-hidden="true" pointerEvents="none">
                <rect x={d.label.x} y={d.label.y} width={d.label.w} height={d.label.h} rx={5} fill={PILL_FILL} fillOpacity={0.88} stroke={BRAND} strokeOpacity={0.45} />
                <text x={d.label.x + 6} y={d.label.y + d.label.h / 2 + 4} fill={PILL_TEXT}>{d.label.text}</text>
              </g>
            )}
            <g
              transform={`translate(${d.x}, ${d.y})`} className="dv-city-dot cursor-pointer" tabIndex={d.tabIndex} role="button" data-roving={d.key}
              aria-label={d.ariaLabel} aria-pressed={d.count === 1 ? d.selected : undefined} data-testid={d.testId}
              onFocus={d.onTab}
              onClick={() => { if (!dragMoved.current) d.onActivate(); }}
              onKeyDown={(e) => activateOnKey(e, d.onActivate)}
            >
              <circle r={d.r + 4} fill="rgba(198, 243, 92, 0.22)" />
              <circle r={d.r} fill={d.selected ? "#e9f8c4" : BRAND} fillOpacity={0.95} stroke={PILL_FILL} strokeWidth={1.5} />
              {d.count > 1 && <text y={4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0c1305">{d.count}</text>}
            </g>
          </g>
        ))}
      </g>
    </g>
  );
}
