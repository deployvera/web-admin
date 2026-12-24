import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { projectLonLat, projectedCountryCenters, COUNTRY_CENTER_LONLAT } from "../../app/admin/city-geo.ts";
import { ISO_ALPHA2 } from "./iso-alpha2.mjs";
import { CITY_ZOOM } from "../../app/admin/city-cluster.ts";
import { shapeBounds } from "../../app/admin/data/world-geometry.ts";
import {
  COUNTRY_STEPS, countStep, stepFillOpacity, stepRanges, viewLevel, needsMarker, layoutCountryLabels, layoutCityLabels, labelSize, intersects,
  mergeCountryStats, isCompact, COMPACT_BELOW_PX, MAX_UNLED_DISTANCE_PX, MARKER_RADIUS_PX, nextRovingId, isOnScreen,
} from "../../app/admin/audience-choropleth.ts";

const world = JSON.parse(readFileSync(new URL("../../app/admin/data/world-map.json", import.meta.url), "utf8"));
const shape = (code) => world.countries.find((s) => s.c === code);

// [country, lon, lat, users]
const DENSE = [
  ["DE", 10.4, 51.1, 14], ["NL", 5.3, 52.1, 6], ["BE", 4.6, 50.6, 3], ["FR", 2.4, 46.6, 9], ["GB", -2, 54, 11],
  ["CH", 8.2, 46.8, 2], ["AT", 14.5, 47.6, 2], ["IT", 12.5, 42.8, 5], ["ES", -3.7, 40.2, 4], ["PT", -8, 39.6, 1],
  ["SG", 103.8, 1.35, 10], ["MY", 102, 4.2, 3], ["ID", 113.9, -0.8, 2], ["TH", 101, 15.1, 4], ["VN", 105.8, 16.1, 1],
  ["HK", 114.1, 22.3, 1], ["TW", 121, 23.7, 1], ["JP", 138, 36.5, 7], ["KR", 127.8, 36.4, 2],
];
const W = 800, SCALE = W / 1000;
const dense = () => DENSE.map(([code, lon, lat, users]) => {
  const [x, y] = projectLonLat(lon, lat);
  return { code, users, x: x * SCALE, y: y * SCALE };
});

test("count steps are monotonic, bounded and start at the first step for one user", () => {
  assert.equal(countStep(1), 0);
  let prev = 0;
  for (let n = 1; n <= 500; n += 1) {
    const s = countStep(n);
    assert.ok(s >= prev && s < COUNTRY_STEPS.length);
    prev = s;
  }
  assert.equal(countStep(500), COUNTRY_STEPS.length - 1);
  assert.equal(countStep(0), -1);
  assert.equal(countStep(-3), -1);
});

test("fill opacity grows with each step and is lighter at city level", () => {
  const ops = COUNTRY_STEPS.map((_, i) => stepFillOpacity(i, "country"));
  for (let i = 1; i < ops.length; i += 1) assert.ok(ops[i] - ops[i - 1] >= 0.12, `steps ${i - 1}/${i} too close`);
  for (let i = 0; i < ops.length; i += 1) assert.ok(stepFillOpacity(i, "city") < ops[i]);
});

test("step ranges describe every step without gaps", () => {
  const r = stepRanges();
  assert.equal(r.length, COUNTRY_STEPS.length);
  assert.equal(r[0], "1");
  assert.ok(r[r.length - 1].endsWith("+"));
});

test("view level switches to cities at the zoom threshold", () => {
  assert.equal(viewLevel(1, CITY_ZOOM), "country");
  assert.equal(viewLevel(CITY_ZOOM - 0.01, CITY_ZOOM), "country");
  assert.equal(viewLevel(CITY_ZOOM, CITY_ZOOM), "city");
  assert.equal(viewLevel(10, CITY_ZOOM), "city");
});

test("shape bounds: Singapore/Hong Kong are drawn (10m outline) but tiny, Belgium is small, Germany is not, Fiji is not stretched by the antimeridian", () => {
  const pxPerUnit = SCALE;
  for (const code of ["SG", "HK", "MT", "BH", "MO"]) {
    assert.ok(shape(code), `${code} has a polygon`);
    assert.equal(needsMarker(shapeBounds(shape(code).d), pxPerUnit), true, `${code} is too small to click, so it also gets a marker`);
  }
  assert.equal(needsMarker(null, pxPerUnit), true);
  const be = shapeBounds(shape("BE").d), de = shapeBounds(shape("DE").d), fj = shapeBounds(shape("FJ").d);
  assert.equal(needsMarker(be, pxPerUnit), true);
  assert.equal(needsMarker(de, pxPerUnit), false);
  assert.equal(needsMarker(fj, pxPerUnit), true);
  assert.equal(needsMarker(be, pxPerUnit * 8), false, "zoomed in, Belgium is large enough to need no marker");
});

test("every country with users gets exactly one label and no two label boxes intersect (dense input, several widths)", () => {
  for (const w of [390, 800, 1440]) {
    const scale = w / 1000;
    const items = DENSE.map(([code, lon, lat, users]) => {
      const [x, y] = projectLonLat(lon, lat);
      return { code, users, x: x * scale, y: y * scale };
    });
    const out = layoutCountryLabels(items, { width: w, height: w / 2 });
    assert.equal(out.length, items.length);
    assert.deepEqual(out.map((l) => l.code).sort(), items.map((i) => i.code).sort());
    assert.equal(new Set(out.map((l) => l.code)).size, items.length);
    for (let i = 0; i < out.length; i += 1) {
      for (let j = i + 1; j < out.length; j += 1) {
        assert.equal(intersects(out[i], out[j]), false, `${w}: ${out[i].code} overlaps ${out[j].code}`);
      }
      assert.ok(out[i].x >= 0 && out[i].y >= 0 && out[i].x + out[i].w <= w && out[i].y + out[i].h <= w / 2, `${out[i].code} outside map`);
    }
  }
});

test("label layout is deterministic and independent of input order", () => {
  const a = layoutCountryLabels(dense(), { width: W, height: W / 2 });
  const b = layoutCountryLabels([...dense()].reverse(), { width: W, height: W / 2 });
  const key = (l) => `${l.code}:${l.x}:${l.y}`;
  assert.deepEqual(a.map(key).sort(), b.map(key).sort());
});

test("an isolated country keeps its label on the anchor with no leader line; a crowded one gets a leader", () => {
  const solo = layoutCountryLabels([{ code: "BR", users: 3, x: 300, y: 300 }], { width: W, height: W / 2 })[0];
  assert.equal(solo.leader, false);
  const out = layoutCountryLabels(dense(), { width: W, height: W / 2 });
  assert.ok(out.some((l) => l.leader), "dense Europe/SE Asia needs at least one leader line");
  const biggest = out.find((l) => l.code === "DE");
  assert.equal(biggest.leader, false, "highest-count label in a cluster stays on its anchor");
});

test("input items are not mutated", () => {
  const items = dense();
  const copy = JSON.parse(JSON.stringify(items));
  layoutCountryLabels(items, { width: W, height: W / 2 });
  assert.deepEqual(items, copy);
});

test("label size grows with the digits of the count", () => {
  assert.ok(labelSize(1000).w > labelSize(1).w);
  assert.equal(labelSize(1).h, labelSize(1000).h);
});

test("city labels: dots are never dropped, colliding labels lose the lowest counts first and shown labels never intersect", () => {
  const cities = [
    { key: "a", name: "Berlin", users: 9, x: 200, y: 200 },
    { key: "b", name: "Potsdam", users: 2, x: 204, y: 204 },
    { key: "c", name: "Hamburg", users: 5, x: 210, y: 196 },
    { key: "d", name: "Munich", users: 4, x: 500, y: 300 },
  ];
  const out = layoutCityLabels(cities, { width: 800, height: 400 });
  assert.equal(out.length, cities.length);
  const by = Object.fromEntries(out.map((c) => [c.key, c]));
  assert.equal(by.a.label !== null, true);
  assert.equal(by.b.label, null);
  assert.equal(by.d.label !== null, true);
  const shown = out.filter((c) => c.label);
  for (let i = 0; i < shown.length; i += 1) for (let j = i + 1; j < shown.length; j += 1) assert.equal(intersects(shown[i].label, shown[j].label), false);
});


import { buildCountryGeo } from "../../app/admin/data/world-geometry.ts";
const CENTERS = projectedCountryCenters();
/** Codes the map genuinely cannot place (Antarctica is cut from the 1000x500 projection); they must be counted in the UI caption. */
const UNPLACEABLE = ["AQ"];

test("H1: every ISO 3166-1 alpha-2 code resolves to a shape or a centre inside the map, except the explicitly counted unplaceable ones", () => {
  const geo = buildCountryGeo(world, ISO_ALPHA2, CENTERS);
  const missing = ISO_ALPHA2.filter((c) => !geo.has(c));
  assert.deepEqual(missing, UNPLACEABLE);
  for (const [code, g] of geo) {
    assert.ok(g.cx >= 0 && g.cx <= 1000 && g.cy >= 0 && g.cy <= 500, `${code} centre off the map: ${g.cx},${g.cy}`);
  }
  // Çokgeni olanlar (Hong Kong, Singapur, Malta…) şekil olarak çizilir ve küçük olduğu için ayrıca işaretçi alır; olmayanlar yalnız işaretçidir.
  for (const code of ["MT", "MU", "MC", "LI", "AD", "BH", "MO", "CV", "KN", "LC", "SM", "TO", "WS", "SG", "HK"]) {
    assert.ok(geo.get(code).bounds, `${code} has a polygon`);
  }
  for (const code of ["MV", "XK", "SC", "VA"]) {
    assert.equal(geo.get(code).bounds, null, `${code} has no polygon, so it needs a marker`);
  }
  assert.ok(geo.get("DE").bounds);
});

test("centre table: lon/lat only, one entry per code, no code that already has a polygon", () => {
  const shaped = new Set(world.countries.map((s) => s.c));
  for (const [code, ll] of Object.entries(COUNTRY_CENTER_LONLAT)) {
    assert.equal(shaped.has(code), false, `${code} already has a polygon`);
    assert.ok(Math.abs(ll[0]) <= 180 && Math.abs(ll[1]) <= 90);
  }
});

test("L2: duplicate / differently-cased country rows are summed, not first-wins", () => {
  const rows = [
    { country_code: "tr", country_name: "Turkey", users: 3, verified: 1, recent_users: 1, active_services: 2, requests: 5 },
    { country_code: "TR ", country_name: "Türkiye", users: 4, verified: 2, recent_users: 0, active_services: 1, requests: 1 },
    { country_code: "US", country_name: "United States", users: 1, verified: 0, recent_users: 0, active_services: 0, requests: 0 },
    { country_code: "", country_name: "?", users: 9, verified: 0, recent_users: 0, active_services: 0, requests: 0 },
  ];
  const frozen = JSON.stringify(rows);
  const out = mergeCountryStats(rows);
  assert.equal(JSON.stringify(rows), frozen);
  assert.equal(out.length, 2);
  const tr = out.find((c) => c.country_code === "TR");
  assert.deepEqual([tr.users, tr.verified, tr.active_services, tr.requests, tr.country_name], [7, 3, 3, 6, "Turkey"]);
});

// --- Label policy (M2) -------------------------------------------------------------------------------
// >= 800 px: regular pills, 60 countries, ZERO overlaps (pill/pill and pill/marker).
// <  COMPACT_BELOW_PX: compact pills (smaller flag/font/padding) so overlaps are minimised; the layout is still overlap-free when room exists.
// Any pill whose box does not touch its anchor (distance > MAX_UNLED_DISTANCE_PX) carries a leader line.
const SIXTY = "DE NL BE FR GB CH AT IT ES PT LU IE DK SE NO FI PL CZ HU RO GR TR MT AD MC LI SM VA CY SG MY ID TH VN HK MO TW JP KR PH IN LK MV MU SC BH QA AE KW CV AG DM LC VC BB GD KN BM KY PR US MX BR".split(" ");
function sixty(width) {
  const geo = buildCountryGeo(world, SIXTY, CENTERS);
  const scale = width / 1000;
  return SIXTY.map((code, i) => {
    const g = geo.get(code);
    return { code, users: 1 + ((i * 7) % 23), x: g.cx * scale, y: g.cy * scale, marker: needsMarker(g.bounds, scale) };
  });
}
const dist = (l) => {
  const dx = Math.max(l.x - l.ax, 0, l.ax - (l.x + l.w)), dy = Math.max(l.y - l.ay, 0, l.ay - (l.y + l.h));
  return Math.hypot(dx, dy);
};
const overlapPairs = (out) => {
  let n = 0;
  for (let i = 0; i < out.length; i += 1) for (let j = i + 1; j < out.length; j += 1) if (intersects(out[i], out[j])) n += 1;
  return n;
};
const markerBox = (l) => ({ x: l.ax - MARKER_RADIUS_PX, y: l.ay - MARKER_RADIUS_PX, w: MARKER_RADIUS_PX * 2, h: MARKER_RADIUS_PX * 2 });

test("M2: 60 countries at >= 800 px: one regular pill each, no pill/pill overlap, no pill covers any marker", () => {
  assert.ok(SIXTY.length >= 60);
  for (const w of [800, 1100, 1440]) {
    const items = sixty(w);
    const out = layoutCountryLabels(items, { width: w, height: w / 2 }, { compact: isCompact(w) });
    assert.equal(out.length, items.length);
    assert.equal(overlapPairs(out), 0, `${w}: pills overlap`);
    const markers = out.filter((l) => items.find((i) => i.code === l.code).marker);
    assert.ok(markers.length >= 10);
    for (const l of out) for (const m of markers) assert.equal(intersects(l, markerBox(m), 0), false, `${w}: ${l.code} pill covers ${m.code} marker`);
  }
});

test("M2: 60 countries at 390 px use compact pills and overlap no more than regular pills would", () => {
  const w = 390, items = sixty(w), bounds = { width: w, height: w / 2 };
  assert.ok(isCompact(w) && !isCompact(COMPACT_BELOW_PX));
  const compact = layoutCountryLabels(items, bounds, { compact: true });
  const regular = layoutCountryLabels(items, bounds, { compact: false });
  assert.ok(compact.every((l) => l.compact) && compact[0].h < regular[0].h);
  assert.ok(overlapPairs(compact) <= overlapPairs(regular));
  assert.ok(overlapPairs(compact) <= 3, `compact overlaps: ${overlapPairs(compact)}`);
  assert.deepEqual(compact.map((l) => l.code).sort(), items.map((i) => i.code).sort());
});

test("M2: a pill farther than MAX_UNLED_DISTANCE_PX from its anchor always has a leader line (all widths)", () => {
  for (const w of [390, 800, 1440]) {
    for (const l of layoutCountryLabels(sixty(w), { width: w, height: w / 2 }, { compact: isCompact(w) })) {
      if (dist(l) > MAX_UNLED_DISTANCE_PX) assert.equal(l.leader, true, `${w}: ${l.code}`);
    }
  }
});

test("M3: a marker country's pill never sits on its own marker", () => {
  const out = layoutCountryLabels([{ code: "MT", users: 4, x: 400, y: 200, marker: true }], { width: 800, height: 400 });
  assert.equal(intersects(out[0], markerBox(out[0]), 0), false);
  assert.equal(out[0].leader, true);
});

test("M1: layout does not depend on pan (same world-frame input gives identical boxes; offsets are applied at render)", () => {
  const a = layoutCountryLabels(sixty(800), { width: 3200, height: 1600 }, { compact: false });
  const b = layoutCountryLabels(sixty(800), { width: 3200, height: 1600 }, { compact: false });
  assert.deepEqual(a, b);
  assert.equal(isOnScreen(10, 10, 1000, 500, 20), true);
  assert.equal(isOnScreen(-30, 10, 1000, 500, 20), false);
  assert.equal(isOnScreen(1019, 520, 1000, 500, 20), true);
});

test("M5: roving focus moves through the ordered ids with arrows, Home and End and stops at the ends", () => {
  const ids = ["US", "DE", "TR"];
  assert.equal(nextRovingId(ids, "US", "ArrowRight"), "DE");
  assert.equal(nextRovingId(ids, "DE", "ArrowDown"), "TR");
  assert.equal(nextRovingId(ids, "TR", "ArrowRight"), "TR");
  assert.equal(nextRovingId(ids, "DE", "ArrowLeft"), "US");
  assert.equal(nextRovingId(ids, "DE", "ArrowUp"), "US");
  assert.equal(nextRovingId(ids, "DE", "Home"), "US");
  assert.equal(nextRovingId(ids, "US", "End"), "TR");
  assert.equal(nextRovingId(ids, "DE", "Enter"), null);
  assert.equal(nextRovingId(ids, "ZZ", "ArrowRight"), "US");
  assert.equal(nextRovingId([], "DE", "ArrowRight"), null);
});
