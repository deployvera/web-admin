import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { buildCityIndex, matchCity, matchCoverage, normalizeCityName, projectLonLat } from "../../app/admin/city-geo.ts";
import { CITY_ZOOM, clusterCities, maskEmailDisplay } from "../../app/admin/city-cluster.ts";
import { centerOn, clampView, mapScale } from "../../app/admin/map-sizing.ts";

const path = new URL("../../app/admin/data/world-cities.json", import.meta.url);
const data = JSON.parse(readFileSync(path, "utf8"));
const index = buildCityIndex(data);

test("projection reproduces d3 geoNaturalEarth1 fitSize values used for the map shapes", () => {
  const close = (a, b) => assert.ok(Math.abs(a - b) < 0.05, `${a} vs ${b}`);
  const [ix, iy] = projectLonLat(28.97, 41.01);
  close(ix, 574.798); close(iy, 153.672);
  const [sx, sy] = projectLonLat(103.8, 1.35);
  close(sx, 791.816); close(sy, 283.13);
  const [hx, hy] = projectLonLat(114.2, 22.3);
  close(hx, 813.592); close(hy, 214.837);
  const [ox, oy] = projectLonLat(0, 0);
  close(ox, 500); close(oy, 287.52);
});

test("city names normalise across case, diacritics and special letters", () => {
  assert.equal(normalizeCityName("İstanbul"), "istanbul");
  assert.equal(normalizeCityName("ISTANBUL"), "istanbul");
  assert.equal(normalizeCityName("Düsseldorf"), "dusseldorf");
  assert.equal(normalizeCityName("São Paulo"), "sao paulo");
  assert.equal(normalizeCityName("Łódź"), "lodz");
  assert.equal(normalizeCityName("Frankfurt-am-Main"), "frankfurt am main");
  assert.equal(normalizeCityName("Straße"), "strasse");
  assert.equal(normalizeCityName(null), "");
});

test("matching is by country code + normalised name; no match means no coordinates", () => {
  const ist = matchCity(index, "TR", "Istanbul");
  assert.ok(ist && Math.abs(ist.lat - 41.01) < 0.2 && Math.abs(ist.lon - 28.95) < 0.3);
  assert.equal(matchCity(index, "tr", "İSTANBUL")?.name, ist.name);
  assert.ok(matchCity(index, "IN", "Bangalore"), "alias");
  assert.ok(matchCity(index, "DE", "Frankfurt"), "alias");
  assert.equal(matchCity(index, "DE", "Istanbul"), null, "same name in another country must not match");
  assert.equal(matchCity(index, "TR", "Bilinmiyor"), null);
  assert.equal(matchCity(index, "TR", "Nonexistentville"), null);
  assert.equal(matchCity(index, "??", "Istanbul"), null);
  assert.equal(matchCity(index, null, "Istanbul"), null);
  const rows = [{ country_code: "TR", city: "Ankara" }, { country_code: "TR", city: "Atlantis" }, { country_code: "US", city: "Bilinmiyor" }];
  assert.deepEqual(matchCoverage(index, rows), { matched: 1, unmatched: 2 });
});

test("duplicate names inside a country resolve to the most populous city", () => {
  const idx = buildCityIndex({ v: 1, c: { XX: [["Dup", 1, 1, 5], ["Dup", 2, 2, 500], ["Dup", 3, 3, 50]] } });
  assert.equal(matchCity(idx, "XX", "dup")?.lat, 2);
});

test("data file stays small and covers the countries seen in production", () => {
  assert.ok(statSync(path).size < 700 * 1024);
  for (const cc of ["TR", "US", "SG", "JP", "IN", "DE", "ID", "KR", "BD", "BR", "CN", "FR", "HK", "PK", "TW", "VN"]) assert.ok(data.c[cc]?.length > 0, cc);
  assert.ok(data.c.TR.length > 100);
});

test("clustering groups nearby cities in screen pixels and zoom separates them", () => {
  const items = [
    { key: "a", name: "A", x: 500, y: 250, users: 10 },
    { key: "b", name: "B", x: 502, y: 251, users: 3 },
    { key: "c", name: "C", x: 700, y: 250, users: 1 },
  ];
  const near = clusterCities(items, 1);
  assert.equal(near.length, 2);
  const merged = near.find((c) => c.members.length === 2);
  assert.equal(merged.users, 13);
  assert.ok(merged.x > 500 && merged.x < 501, "weighted centre leans to the bigger city");
  const zoomed = clusterCities(items, 20);
  assert.equal(zoomed.length, 3, "same points further apart on screen no longer merge");
  assert.equal(clusterCities([], 1).length, 0);
  assert.equal(CITY_ZOOM, 2.5);
});

test("email masking never prints a raw address", () => {
  assert.equal(maskEmailDisplay("j***@gmail.com"), "j***@gmail.com");
  assert.equal(maskEmailDisplay("john@gmail.com"), "j***@gmail.com");
  assert.equal(maskEmailDisplay("nonsense"), "***");
  assert.equal(maskEmailDisplay(""), "");
  assert.equal(maskEmailDisplay(null), "");
});

test("centerOn puts the world point at the middle of the view and respects bounds", () => {
  const v = centerOn(575, 154, 6, 1000, 500);
  assert.equal(v.k, 6);
  assert.ok(Math.abs(575 * v.k + v.tx - 500) < 1e-6 && Math.abs(154 * v.k + v.ty - 250) < 1e-6);
  const edge = centerOn(2, 2, 6, 1000, 500);
  assert.equal(edge.tx, 0);
  assert.deepEqual(clampView(edge, 1000, 500), edge);
  assert.equal(mapScale(500, 1000), 0.5);
});
