import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Copy, Mail, UserCheck } from "lucide-react";
import { api } from "../api/client";
import { useApi } from "../api/use-api";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";
import { countryFlag } from "./audience-map";
import {
  ACTIVE_WINDOWS, activeCopy, buildEmailDraft, countryOptions, filterCustomers,
  type ActiveCustomer, type ActiveCustomersResponse, type ActiveWindow,
} from "./active-customers";
import { copyDraftText, isUsableEmail, mailtoHref } from "./active-customers-mailto";

export default function AdminActiveCustomers() {
  const { lang } = usePreferences();
  const c = activeCopy(lang);
  const [days, setDays] = useState<ActiveWindow>(14);
  const [includePaid, setIncludePaid] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const state = useApi(() => api.adminActiveCustomers(days, includePaid), [days, includePaid]);

  async function copyDraft(row: ActiveCustomer, code: string | null) {
    const text = copyDraftText(row.email, buildEmailDraft(row, code));
    try {
      await navigator.clipboard.writeText(text);
      setNotice(c.copied);
    } catch {
      setNotice(c.copyFailed);
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader title={c.title} description={c.lead} action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />} />
      <AsyncSection state={state}>
        {(data: ActiveCustomersResponse) => (
          <List data={data} c={c} days={days} setDays={setDays} includePaid={includePaid} setIncludePaid={setIncludePaid} notice={notice} copyDraft={copyDraft} />
        )}
      </AsyncSection>
    </div>
  );
}

type ListProps = {
  data: ActiveCustomersResponse;
  c: ReturnType<typeof activeCopy>;
  days: ActiveWindow;
  setDays: (d: ActiveWindow) => void;
  includePaid: boolean;
  setIncludePaid: (v: boolean) => void;
  notice: string | null;
  copyDraft: (row: ActiveCustomer, code: string | null) => Promise<void>;
};

function List({ data, c, days, setDays, includePaid, setIncludePaid, notice, copyDraft }: ListProps) {
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("");
  const rows = useMemo(() => filterCustomers(data.customers, query, country), [data.customers, query, country]);
  // Tam adres yalnız admin kilidi açıkken gelir; maskeli adreste bağlantı yerine kilit ipucu gösterilir.
  const mailButton = (row: ActiveCustomer) => {
    if (!isUsableEmail(row.email)) {
      return (
        <span className="flex items-center gap-2">
          <span className="adm-btn pointer-events-none opacity-50" aria-disabled="true" title={c.mailLocked}><Mail size={14} aria-hidden /> {c.mailOpen}</span>
          <span className="text-[11px]">{c.mailLocked}</span>
        </span>
      );
    }
    const href = mailtoHref(row.email, buildEmailDraft(row, data.offer.discountCode));
    if (!href) return null; // Gövde sınırı aşıldı: yalnız panoya kopyala kalır.
    return <a className="adm-btn" href={href}><Mail size={14} aria-hidden /> {c.mailOpen}</a>;
  };
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input className="adm-input min-w-56 flex-1" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={c.search} aria-label={c.search} />
        <select className="adm-input" value={country} onChange={(e) => setCountry(e.target.value)} aria-label={c.country}>
          <option value="">{c.allCountries}</option>
          {countryOptions(data.customers).map((cc) => <option key={cc} value={cc}>{countryFlag(cc)} {cc}</option>)}
        </select>
        <div className="flex gap-2">
          {ACTIVE_WINDOWS.map((d) => (
            <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)} className={`adm-btn ${days === d ? "adm-btn-active" : ""}`}>{c.window(d)}</button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-panel-muted">
          <input type="checkbox" checked={includePaid} onChange={(e) => setIncludePaid(e.target.checked)} /> {c.includePaid}
        </label>
      </div>
      <p className="text-xs text-panel-muted">{c.privacy}</p>
      <div role="status" aria-live="polite" className="min-h-5 text-xs text-panel-muted">{notice}</div>
      {rows.length === 0 ? (
        <EmptyState icon={<UserCheck size={26} />} title={c.none} description="" />
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Card key={row.userId} className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-fg">
                    <span aria-hidden>{countryFlag(row.countryCode)}</span> {row.name || row.email}
                    <span className="ml-2 font-mono text-xs text-panel-muted">{row.countryCode ?? "—"}</span>
                  </div>
                  <div className="break-all font-mono text-xs text-panel-muted">{row.email}</div>
                </div>
                <div className="w-40" title={`${c.score}: ${row.score}/100`}>
                  <div className="mb-1 flex justify-between text-[11px] text-panel-muted"><span>{c.score}</span><span className="tabular-nums">{row.score}</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-panel-hover" role="progressbar" aria-valuenow={row.score} aria-valuemin={0} aria-valuemax={100} aria-label={c.score}>
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${row.score}%` }} />
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="adm-pill adm-pill-ok">{c.live(row.liveDeployments)}</span>
                {row.failedDeployments > 0 && <span className="adm-pill adm-pill-bad">{c.failed(row.failedDeployments)}</span>}
                <span className="adm-pill adm-pill-neutral">{c.builds(row.recentBuilds)}</span>
                {row.hasCustomDomain && <span className="adm-pill adm-pill-info">{c.customDomain}</span>}
                {row.limitPressure !== "NONE" && <span className="adm-pill adm-pill-warn">{row.limitPressure === "LIMIT" ? c.limitLimit : c.limitNear}</span>}
                {row.openTickets > 0 && <span className="adm-pill adm-pill-warn">{c.tickets(row.openTickets)}</span>}
                <span className={`adm-pill ${row.isPaid ? "adm-pill-info" : "adm-pill-neutral"}`}>{row.isPaid ? c.paid : c.free}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-panel-muted">
                <span>
                  {c.lastSeen}: <DateText value={row.lastSeenAt} withTime /> · {c.signedUp}: <DateText value={row.signedUpAt} />
                  {row.resource?.memoryMb != null && <> · {c.resources}: {row.resource.memoryMb} MB{row.resource.cpuPercent != null ? ` / ${row.resource.cpuPercent}% CPU` : ""}</>}
                </span>
                <span className="flex gap-2">
                  <button type="button" className="adm-btn" onClick={() => void copyDraft(row, data.offer.discountCode)}><Copy size={14} aria-hidden /> {c.copyDraft}</button>
                  {mailButton(row)}
                  <Link className="adm-btn" to={`/tiramisu/users/${row.userId}`}>{c.goUser}</Link>
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
