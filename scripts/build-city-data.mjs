// GeoNames cities15000.txt (CC BY 4.0, https://download.geonames.org/export/dump/) -> app/admin/data/world-cities.json
// Kullanım: node scripts/build-city-data.mjs <cities15000.txt yolu> <çıktı json yolu>
// Güvenilmeyen girdi: yalnız metin olarak okunur (yürütülmez). Çıktı: {"v":1,"c":{"TR":[[ad,enlem,boylam,nüfus(bin)(,[takma adlar])],...]}}.
// Seçim: nüfusa göre ilk TOP_N şehir + ALWAYS_FULL ülkelerindeki tüm şehirler; boyut MAX_BYTES altında kalmalı.
import { readFileSync, writeFileSync } from "node:fs";

const TOP_N = 8000;
const ALWAYS_FULL = new Set(["TR", "SG", "HK", "TW", "BD", "VN", "PK", "KR", "JP", "ID", "DE", "FR", "US", "IN", "CN"]);
const MAX_BYTES = 700 * 1024;
const ALIASES = {
  Bengaluru: ["Bangalore"], Mumbai: ["Bombay"], Kolkata: ["Calcutta"], Chennai: ["Madras"], Pune: ["Poona"],
  "Ho Chi Minh City": ["Saigon", "Ho Chi Minh"], "Frankfurt am Main": ["Frankfurt"], Beijing: ["Peking"], Guangzhou: ["Canton"],
  Seoul: ["Soul"], "New Delhi": ["Delhi"], Delhi: ["New Delhi"], Istanbul: ["Constantinople"], "Hà Nội": ["Hanoi"], Hanoi: ["Ha Noi"],
  "Köln": ["Cologne"], München: ["Munich"], Nürnberg: ["Nuremberg"], Wien: ["Vienna"], Moskva: ["Moscow"], "Kyiv": ["Kiev"],
  "Tbilisi": ["Tiflis"], "Yangon": ["Rangoon"], "Thành Phố Hồ Chí Minh": ["Ho Chi Minh City", "Saigon"], "Dhaka": ["Dacca"], "Gurugram": ["Gurgaon"],
  Tokyo: ["Tokyo Metropolis"], "New York City": ["New York"], "Washington, D.C.": ["Washington"], "Ankara": ["Angora"],
};

const [, , input, output] = process.argv;
if (!input || !output) { console.error("kullanım: node scripts/build-city-data.mjs <cities15000.txt> <out.json>"); process.exit(2); }
const rows = [];
for (const line of readFileSync(input, "utf8").split("\n")) {
  const f = line.split("\t");
  if (f.length < 15) continue;
  const lat = Number(f[4]), lon = Number(f[5]), pop = Number(f[14]);
  if (!f[1] || !/^[A-Z]{2}$/.test(f[8]) || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  rows.push({ name: f[1], ascii: f[2], cc: f[8], lat, lon, pop: Number.isFinite(pop) ? pop : 0 });
}
rows.sort((a, b) => b.pop - a.pop);
const top = new Set(rows.slice(0, TOP_N));
const by = {};
for (const r of rows) {
  if (!top.has(r) && !ALWAYS_FULL.has(r.cc)) continue;
  const extra = [...new Set([...(r.ascii && r.ascii !== r.name ? [r.ascii] : []), ...(ALIASES[r.name] ?? [])])];
  const row = [r.name, Math.round(r.lat * 100) / 100, Math.round(r.lon * 100) / 100, Math.round(r.pop / 1000)];
  if (extra.length) row.push(extra);
  (by[r.cc] ??= []).push(row);
}
const json = JSON.stringify({ v: 1, c: by });
writeFileSync(output, json);
const n = Object.values(by).reduce((s, a) => s + a.length, 0);
console.log(`${n} şehir, ${Object.keys(by).length} ülke, ${json.length} bayt`);
if (json.length > MAX_BYTES) { console.error("boyut sınırı aşıldı"); process.exit(1); }
