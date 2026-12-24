/** Şehir baloncuklarını EKRAN pikseli uzayında kümeler ve kişi listesi için e-postayı (savunma amaçlı) maskeler. */
export type ClusterInput = { key: string; name: string; x: number; y: number; users: number };
export type Cluster = { x: number; y: number; users: number; members: ClusterInput[] };

/** Yakınlaştırma eşiği: bu ölçekten itibaren ülke baloncukları yerine şehir baloncukları çizilir. */
export const CITY_ZOOM = 2.5;
export const CLUSTER_PX = 26;

/**
 * Açgözlü kümeleme: kullanıcı sayısına göre büyükten küçüğe; bir nokta, merkezi kendisine `radiusPx` içinde olan ilk kümeye girer.
 * x/y viewBox birimindedir; `scale` viewBox birimi başına piksel (map-sizing.mapScale), yarıçap piksel cinsindendir.
 */
export function clusterCities(items: ClusterInput[], scale: number, radiusPx = CLUSTER_PX): Cluster[] {
  const sorted = [...items].sort((a, b) => b.users - a.users || a.name.localeCompare(b.name));
  const out: Cluster[] = [];
  for (const it of sorted) {
    const hit = out.find((c) => Math.hypot((c.x - it.x) * scale, (c.y - it.y) * scale) <= radiusPx);
    if (hit) {
      const total = hit.users + it.users;
      hit.x = (hit.x * hit.users + it.x * it.users) / total;
      hit.y = (hit.y * hit.users + it.y * it.users) / total;
      hit.users = total;
      hit.members.push(it);
    } else out.push({ x: it.x, y: it.y, users: it.users, members: [it] });
  }
  return out;
}

/** j***@gmail.com. API zaten maskeli verir; yine de ham e-posta gelirse ekrana ham basılmaz. */
export function maskEmailDisplay(value: string | null | undefined): string {
  const s = String(value ?? "");
  if (!s.includes("@")) return s ? "***" : "";
  const [local, ...rest] = s.split("@");
  const domain = rest.join("@");
  if (!local || local.includes("*")) return s;
  return `${local[0]}***@${domain}`;
}
