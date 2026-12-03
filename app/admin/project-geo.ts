/**
 * Yönetim "Proje erişim haritası": saf yardımcılar. Veri: admin_audience_report → projectTraffic
 * (Traefik edge kayıtları; proje başına en çok istek gelen 8 ülke, en çok 100 proje).
 */
import type { AdminProjectTrafficItem } from "../api/client";

export type CountryTotal = { code: string; name: string; requests: number; uniqueIps: number; projects: number };

const normCode = (code: string | null | undefined) => {
  const clean = String(code ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(clean) ? clean : "??";
};

/** Seçili proje (ya da hepsi) için ülke toplamları; istek sayısına göre azalan. */
export function countryTotals(projects: AdminProjectTrafficItem[], selectedId: string | null): CountryTotal[] {
  const totals = new Map<string, CountryTotal>();
  for (const project of projects) {
    if (selectedId && project.deployment_id !== selectedId) continue;
    for (const country of project.top_countries ?? []) {
      const code = normCode(country.country_code);
      const row = totals.get(code) ?? { code, name: country.country_name || code, requests: 0, uniqueIps: 0, projects: 0 };
      row.requests += Number(country.requests) || 0;
      row.uniqueIps += Number(country.unique_ips) || 0;
      row.projects += 1;
      totals.set(code, row);
    }
  }
  return [...totals.values()].sort((a, b) => b.requests - a.requests || a.code.localeCompare(b.code));
}

/** Projenin erişim adresleri: önce özel alan adı, sonra platform alan adı; tekrarsız, https ile. */
export function projectAddresses(project: Pick<AdminProjectTrafficItem, "domain" | "custom_domain">): string[] {
  const urls: string[] = [];
  for (const raw of [project.custom_domain, project.domain]) {
    for (const part of String(raw ?? "").split(",")) {
      const host = part.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
      if (!host || /\s/.test(host)) continue;
      const url = `https://${host}`;
      if (!urls.includes(url)) urls.push(url);
    }
  }
  return urls;
}

/** Ülkeye ulaşan projeler (ülke seçilince liste süzülür). */
export function projectsInCountry(projects: AdminProjectTrafficItem[], code: string | null): AdminProjectTrafficItem[] {
  if (!code) return projects;
  return projects.filter((project) => (project.top_countries ?? []).some((country) => normCode(country.country_code) === code));
}

/** Arama: proje adı, adres ya da müşteri e-postası. */
export function matchesProject(project: AdminProjectTrafficItem, query: string): boolean {
  const q = query.trim().toLocaleLowerCase("tr");
  if (!q) return true;
  return [project.project_name, project.domain, project.custom_domain, project.user_email]
    .some((value) => String(value ?? "").toLocaleLowerCase("tr").includes(q));
}

/** 0–5 renk kademesi (logaritmik; az trafikli ülkeler de görünür kalsın). */
export function shadeLevel(value: number, max: number): number {
  if (!(value > 0) || !(max > 0)) return 0;
  return Math.max(1, Math.min(5, Math.ceil((Math.log1p(value) / Math.log1p(max)) * 5)));
}
