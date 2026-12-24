import { brandName } from "../lib/brand";
import { internalMode } from "../lib/internal-mode";
import { useState } from "react";
import { Link } from "react-router";
import { api, type ResourceUsagePoint } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { usePreferences } from "../i18n/context";
import { Card, PageHeader, AsyncSection, RefreshButton, StatusBadge } from "../clientarea/ui";
import { DateText } from "../components/datetime";
import { LoadSummaryCard } from "./load-summary-card";

export function meta() { return [{title:`Kaynak kullanımı — ${brandName()}`}]; }
const fieldClass="min-w-0 max-w-full rounded-xl border border-panel-border bg-panel-card px-3 py-2.5 text-sm text-fg";
function Graph({points,metric,label,unit}:{points:ResourceUsagePoint[];metric:"cpuPercent"|"memoryMb";label:string;unit:string}) {
  const {lang}=usePreferences();
  const dates=points.map(p=>p.at?Date.parse(p.at):NaN).filter(Number.isFinite);
  const first=dates.length?Math.min(...dates):0,last=dates.length?Math.max(...dates):0;
  const xAt=(p:ResourceUsagePoint,i:number)=>p.at&&last>first?40+(Date.parse(p.at)-first)*520/(last-first):40+i*520/Math.max(1,points.length-1);
  const values=points.map(p=>p[metric]).filter((v):v is number=>v!==null);
  const max=metric==="cpuPercent"?100:Math.max(1,...values)*1.1;
  let path="",gap=true;
  points.forEach((p,i)=>{const v=p[metric];if(v===null){gap=true;return;}const x=xAt(p,i),y=115-Math.min(v,max)*95/max;path+=`${gap?"M":"L"}${x.toFixed(1)},${y.toFixed(1)} `;gap=false;});
  return <div className="min-w-0"><p className="text-xs font-medium text-panel-muted">{label}</p><svg className="mt-2 h-36 w-full" viewBox="0 0 580 140" role="img" aria-label={`${label} (${unit})`}>
    {[0,.5,1].map(r=><g key={r}><line x1="40" x2="560" y1={115-r*95} y2={115-r*95} stroke="currentColor" className="text-panel-border"/><text x="2" y={119-r*95} fontSize="11" fill="currentColor" className="text-panel-muted">{(max*r).toFixed(0)}</text></g>)}
    {points.map((p,i)=>p[metric]!==null&&p.at?<circle key={`${p.at}-${i}`} cx={xAt(p,i)} cy={115-Math.min(p[metric]!,max)*95/max} r="2" fill={metric==="cpuPercent"?"var(--color-blue)":"var(--color-brand)"}><title>{new Date(p.at).toLocaleString(lang)} · {p[metric]?.toLocaleString(lang,{maximumFractionDigits:2})} {unit}</title></circle>:null)}
    <path d={path} fill="none" stroke={metric==="cpuPercent"?"var(--color-blue)":"var(--color-brand)"} strokeWidth="2"/>
  </svg><div className="flex flex-wrap justify-between gap-2 text-[10px] text-panel-muted">{first>0&&<DateText value={first} withTime/>}{last>first&&<DateText value={last} withTime/>}</div></div>;
}
export default function ResourceUsage() {
  const {t,lang}=usePreferences();
  const [range,setRange]=useState("24h"),[customer,setCustomer]=useState(""),[project,setProject]=useState("");
  const state=useApi(()=>api.adminResourceUsage(range).then(r=>r.report),[range]);
  usePolling(()=>void state.refresh(),30_000,Boolean(state.data));
  const number=(v:number|null|undefined,suffix="")=>v==null?t("ru.noData"):`${v.toLocaleString(lang,{maximumFractionDigits:1})}${suffix}`;
  return <div className="space-y-6">
    <PageHeader title={t("ru.title")} description={t("ru.lead")} action={<RefreshButton onRefresh={()=>void state.reload()} lastLoadedAt={state.lastLoadedAt}/>}/>
    <div className="flex flex-wrap gap-3"><label className="grid gap-1 text-xs text-panel-muted">{t("ru.range")}<select aria-label={t("ru.range")} value={range} onChange={e=>setRange(e.target.value)} className={fieldClass}>{([["1h","ru.hour"],["24h","ru.day"],["7d","ru.week"],["30d","ru.month"]] as const).map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}</select></label></div>
    <AsyncSection state={state}>{report=>{
      const resources=report.resources.filter(r=>!customer||r.user_id===customer);
      const selectedResource=resources.find(r=>r.resource_id===project);
      const selectedCustomer=report.customers.find(r=>r.id===customer);
      const points=selectedResource?.timeline||selectedCustomer?.timeline||report.hostTimeline;
      return <div className="space-y-6">
        {report.stale&&<p role="alert" className="rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm text-warning">{t("ru.stale")}</p>}
        <Card className="p-5"><div className="flex flex-wrap justify-between gap-3"><h2 className="text-sm font-semibold text-fg">{t("ru.server")}: {report.systemName} · {report.cpuCount||"—"} vCPU</h2><span className="text-xs text-panel-muted">{t("ru.latest")}: {report.latestAt?<DateText value={report.latestAt} withTime/>:"—"}</span></div>
          <dl className="mt-4 grid gap-4 sm:grid-cols-4">{[[t("ru.cpu"),number(report.host.cpuPercent,"%")],[t("ru.memory"),`${number(report.host.memoryMb," MiB")} / ${number(report.host.totalMemoryMb," MiB")}`],[t("ru.swap"),number(report.host.swapUsedMb," MiB")],[t("ru.load"),report.host.load.map(v=>number(v)).join(" / ")]].map(([label,value])=><div key={label}><dt className="text-xs text-panel-muted">{label}</dt><dd className="mt-1 text-lg font-medium text-fg">{value}</dd></div>)}</dl>
        </Card>
        <LoadSummaryCard report={report}/>
        <div className="flex flex-wrap gap-4"><label className="grid min-w-0 gap-1 text-xs text-panel-muted">{t("ru.customer")}<select aria-label={t("ru.customer")} className={fieldClass} value={customer} onChange={e=>{setCustomer(e.target.value);setProject("");}}><option value="">{t("ru.all")}</option>{report.customers.map(c=><option key={c.id} value={c.id}>{c.email}</option>)}</select></label><label className="grid min-w-0 gap-1 text-xs text-panel-muted">{t("ru.project")}<select aria-label={t("ru.project")} className={fieldClass} value={project} onChange={e=>setProject(e.target.value)}><option value="">{t("ru.allProjects")}</option>{resources.map(r=><option key={r.resource_id} value={r.resource_id}>{r.name}</option>)}</select></label></div>
        <Card className="p-5"><h2 className="text-sm font-semibold text-fg">{selectedResource?.name||selectedCustomer?.email||t("ru.server")}</h2><div className="mt-4 grid gap-4 lg:grid-cols-2"><Graph points={points} metric="cpuPercent" label={t("ru.cpu")} unit="%"/><Graph points={points} metric="memoryMb" label={`${t("ru.memory")} (MiB)`} unit="MiB"/></div><p className="text-xs leading-relaxed text-panel-muted">{t("ru.historyHint")}</p>{!points.length&&<p className="mt-3 text-sm text-panel-muted">{t("ru.empty")}</p>}</Card>
        <Card className="overflow-hidden"><h2 className="p-5 text-sm font-semibold text-fg">{t("ru.customers")}</h2><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="border-y border-panel-border bg-panel-bg text-panel-muted"><tr><th className="p-3">{t("ru.customer")}</th><th className="p-3">{t("ru.current")} CPU / RAM</th><th className="p-3">{t("ru.average")} CPU / RAM</th><th className="p-3">{t("ru.peak")} RAM</th></tr></thead><tbody className="divide-y divide-panel-border">{report.customers.map(c=><tr key={c.id}><td className="p-3"><button type="button" className="text-accent hover:underline" onClick={()=>{setCustomer(c.id);setProject("");}}>{c.email}</button></td><td className="whitespace-nowrap p-3">{number(c.currentCpuPercent,"%")} / {number(c.currentMemoryMb," MiB")}</td><td className="whitespace-nowrap p-3">{number(c.averageCpuPercent,"%")} / {number(c.averageMemoryMb," MiB")}</td><td className="whitespace-nowrap p-3">{number(c.peakMemoryMb," MiB")}</td></tr>)}</tbody></table></div></Card>
        <div><h2 className="text-sm font-semibold text-fg">{t("ru.resources")}</h2><p className="mt-2 text-xs leading-relaxed text-panel-muted">{t("ru.unitHint")}</p><div className="mt-4 grid gap-4 xl:grid-cols-2">{resources.filter(r=>!project||r.resource_id===project).map(r=><Card key={r.resource_id} className="min-w-0 p-5"><div className="flex flex-wrap justify-between gap-2"><button type="button" className="break-all text-sm font-semibold text-accent" onClick={()=>setProject(r.resource_id)}>{r.name}</button><StatusBadge status={r.status}/></div><Link to={`/tiramisu/users/${r.user_id}`} className="mt-2 block break-all text-xs text-accent">{r.user_email}</Link><p className="mt-1 text-xs text-panel-muted">{r.service_label||`DV-${r.service_id.slice(0,8).toUpperCase()}`} · {r.resource_kind==="POSTGRESQL"?"PostgreSQL":r.resource_kind==="MONGODB"?"MongoDB":t("ru.application")}{internalMode?"":r.is_trial?` · ${t("ru.trial")}`:r.is_complimentary?` · ${t("ru.free")}`:""}</p><dl className="mt-4 grid gap-3 sm:grid-cols-2">{[[t("ru.current"),`${number(r.current.cpuPercent,"%")} / ${number(r.current.memoryMb," MiB")}`],[t("ru.average"),`${number(r.averageCpuPercent,"%")} / ${number(r.averageMemoryMb," MiB")}`],[t("ru.peak"),`${number(r.peakCpuPercent,"%")} / ${number(r.peakMemoryMb," MiB")}`],[t("ru.pool"),`${number(r.memory_limit_mb," MiB")} / ${r.cpu_limit||"—"} vCPU`]].map(([label,value])=><div key={label}><dt className="text-xs text-panel-muted">{label}</dt><dd className="mt-1 text-sm text-fg">{value}</dd></div>)}</dl></Card>)}</div></div>
        <Card className="p-5"><details><summary className="cursor-pointer text-sm font-semibold text-fg">{t("ru.platform")} ({report.unmapped.length})</summary><p className="mt-3 text-xs leading-relaxed text-panel-muted">{t("ru.platformHint")}</p><ul className="mt-4 space-y-3">{report.unmapped.map(c=><li key={c.name} className="flex flex-wrap justify-between gap-2 border-b border-panel-border pb-2 text-xs"><span className="min-w-0"><span className="block break-all text-fg">{c.label||c.name}</span>{c.label&&c.label!==c.name&&<code className="mt-1 block break-all text-[10px] text-panel-muted">{c.name}</code>}</span><span>{number(c.cpuPercent,"%")} · {number(c.memoryMb," MiB")}</span></li>)}</ul></details></Card>
      </div>;
    }}</AsyncSection>
  </div>;
}
