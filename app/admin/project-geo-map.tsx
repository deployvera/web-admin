// Yönetim → Kitle: tüm projelerin erişim adresleri ve proje bazında istek gelen ülkeler (dünya haritası).
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ExternalLink, Globe2, X } from "lucide-react";
import type { AdminProjectTrafficItem } from "../api/client";
import { Card } from "../clientarea/ui";
import { countryFlag } from "./audience-map";
import { countryTotals, matchesProject, projectAddresses, projectsInCountry, shadeLevel } from "./project-geo";
import { VIEW_H, VIEW_W, useWorldMap } from "./use-map-view";

const BRAND = "var(--color-brand)";
const SHADE_OPACITY = [0, 0.18, 0.32, 0.5, 0.7, 0.92];
const nf = new Intl.NumberFormat("tr-TR");

export function ProjectGeoMap({ projects, days }: { projects: AdminProjectTrafficItem[]; days: number }) {
  const world = useWorldMap();
  const [selected, setSelected] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const totals = useMemo(() => countryTotals(projects, selected), [projects, selected]);
  const byCode = useMemo(() => new Map(totals.map((row) => [row.code, row])), [totals]);
  const max = totals.reduce((top, row) => Math.max(top, row.code === "??" ? 0 : row.requests), 0);
  const list = useMemo(
    () => projectsInCountry(projects, country).filter((project) => matchesProject(project, query)),
    [projects, country, query],
  );
  const selectedProject = selected ? projects.find((project) => project.deployment_id === selected) ?? null : null;
  const countryRow = country ? byCode.get(country) ?? countryTotals(projects, null).find((row) => row.code === country) : null;

  return (
    <section className="space-y-3" data-testid="project-geo-map">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
          <Globe2 size={17} className="text-accent" /> Proje erişim haritası (Son {days} gün)
        </h2>
        <span className="text-xs text-panel-muted">
          Ülke renkleri istek sayısıdır. Bir projeye tıklayınca yalnız onun ülkeleri, bir ülkeye tıklayınca o ülkeden istek alan projeler görünür.
        </span>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-panel-muted">Gösterilen:</span>
          <span className="rounded-full border border-panel-border px-2.5 py-1 font-medium text-fg">
            {selectedProject ? selectedProject.project_name : `Tüm projeler (${projects.length})`}
          </span>
          {selectedProject && (
            <button type="button" className="inline-flex items-center gap-1 rounded-full border border-panel-border px-2 py-1 text-panel-muted hover:text-fg" onClick={() => setSelected(null)}>
              <X size={12} aria-hidden="true" /> Tümünü göster
            </button>
          )}
          {country && (
            <button type="button" className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2 py-1 text-accent" onClick={() => setCountry(null)}>
              {countryFlag(country)} {countryRow?.name ?? country} <X size={12} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-3 overflow-hidden rounded-xl border border-panel-border bg-panel-bg/40">
          {world ? (
            <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label="Projelere istek gelen ülkeler" className="block h-auto w-full">
              {world.countries.map((shape) => {
                const row = byCode.get(shape.c);
                const level = row ? shadeLevel(row.requests, max) : 0;
                const active = country === shape.c;
                return (
                  <path
                    key={shape.c + shape.d.length}
                    d={shape.d}
                    fill={level ? BRAND : "var(--color-panel-border)"}
                    fillOpacity={level ? SHADE_OPACITY[level] : 0.55}
                    stroke={active ? "var(--color-accent)" : "var(--color-panel-bg)"}
                    strokeWidth={active ? 1.6 : 0.4}
                    className={row ? "cursor-pointer" : undefined}
                    onClick={row ? () => setCountry(active ? null : shape.c) : undefined}
                  >
                    <title>{row ? `${shape.n}: ${nf.format(row.requests)} istek · ${nf.format(row.uniqueIps)} IP · ${row.projects} proje` : shape.n}</title>
                  </path>
                );
              })}
            </svg>
          ) : (
            <div className="grid aspect-[2/1] place-items-center text-sm text-panel-muted">Harita yükleniyor…</div>
          )}
        </div>

        {totals.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5 text-xs">
            {totals.slice(0, 20).map((row) => (
              <li key={row.code}>
                <button type="button" onClick={() => setCountry(country === row.code ? null : row.code)} aria-pressed={country === row.code}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 tabular-nums ${country === row.code ? "border-accent/50 bg-accent/10 text-accent" : "border-panel-border text-fg hover:border-fg/40"}`}>
                  {countryFlag(row.code)} {row.name} · {nf.format(row.requests)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-panel-border px-4 py-3">
          <span className="text-sm font-medium text-fg">Projeler ve erişim adresleri · {list.length}</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Proje, adres ya da e-posta ara"
            aria-label="Projelerde ara" className="min-h-9 w-full max-w-xs rounded-xl border border-panel-border bg-panel-bg px-3 text-sm text-fg" />
        </div>
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="sticky top-0 bg-panel-card">
              <tr className="border-b border-panel-border text-left text-[11px] uppercase tracking-[0.1em] text-panel-muted">
                <th className="px-4 py-2.5">Proje</th>
                <th className="px-4 py-2.5">Erişim adresleri</th>
                <th className="px-4 py-2.5 text-right">İstek</th>
                <th className="px-4 py-2.5 text-right">IP</th>
                <th className="px-4 py-2.5">Ülkeler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-panel-border">
              {list.map((project) => {
                const isSelected = selected === project.deployment_id;
                return (
                  <tr key={project.deployment_id} className={`align-top ${isSelected ? "bg-accent/5" : ""}`}>
                    <td className="px-4 py-3">
                      <button type="button" aria-pressed={isSelected} onClick={() => setSelected(isSelected ? null : project.deployment_id)}
                        className={`text-left font-medium hover:text-accent ${isSelected ? "text-accent" : "text-fg"}`}>{project.project_name}</button>
                      <div className="text-xs text-panel-muted">{project.user_email} · {project.status}</div>
                      <Link to={`/tiramisu/deployments/${project.deployment_id}`} className="text-xs text-accent hover:underline">Detay</Link>
                    </td>
                    <td className="px-4 py-3">
                      <ul className="space-y-1">
                        {projectAddresses(project).map((url) => (
                          <li key={url}>
                            <a href={url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 break-all font-mono text-xs text-fg hover:text-accent">
                              {url.replace(/^https:\/\//, "")} <ExternalLink size={11} aria-hidden="true" />
                            </a>
                          </li>
                        ))}
                        {projectAddresses(project).length === 0 && <li className="text-xs text-panel-muted">Adres yok</li>}
                      </ul>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{nf.format(project.total_requests)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{nf.format(project.unique_ips)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(project.top_countries ?? []).map((row) => (
                          <span key={row.country_code} title={`${row.country_name}: ${nf.format(row.requests)} istek · ${nf.format(row.unique_ips)} IP`}
                            className="rounded-full border border-panel-border px-1.5 py-0.5 text-[11px] tabular-nums text-fg">
                            {countryFlag(row.country_code)} {nf.format(row.requests)}
                          </span>
                        ))}
                        {!project.top_countries?.length && <span className="text-xs text-panel-muted">—</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t border-panel-border px-4 py-2 text-[11px] text-panel-muted">
          Proje başına en çok istek gelen 8 ülke ve en çok 100 proje gösterilir; kaynak Traefik erişim kayıtlarıdır.
        </p>
      </Card>
    </section>
  );
}
