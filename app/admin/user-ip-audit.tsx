import { useState } from "react";
import { Link } from "react-router";
import { Search } from "lucide-react";
import { api, type AdminIpAccount } from "../api/client";
import { useApi } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";
import { Card, AsyncSection } from "../clientarea/ui";
import { countryFlag } from "./audience-map";

const copy = {
  title: { tr: "IP geçmişi (güvenlik/denetim kaydı)", en: "IP history (security/audit record)",
    de: "IP-Verlauf (Sicherheits-/Auditprotokoll)", fr: "Historique des IP (journal de sécurité/audit)", zh: "IP历史（安全/审计记录）" },
  note: {
    tr: "Yalnız güvenlik incelemesi içindir. Her görüntüleme ve arama denetim kaydına yazılır; kayıtlar {days} gün sonra silinir.",
    en: "For security investigations only. Every view and search is written to the audit log; records are deleted after {days} days.",
    de: "Nur für Sicherheitsuntersuchungen. Jede Ansicht und Suche wird im Auditprotokoll erfasst; Einträge werden nach {days} Tagen gelöscht.",
    fr: "Réservé aux enquêtes de sécurité. Chaque consultation et recherche est consignée dans le journal d'audit ; les données sont supprimées après {days} jours.",
    zh: "仅用于安全调查。每次查看和搜索都会写入审计日志；记录在 {days} 天后删除。" },
  empty: { tr: "Kayıtlı IP yok.", en: "No recorded IPs.", de: "Keine erfassten IP-Adressen.", fr: "Aucune IP enregistrée.", zh: "没有IP记录。" },
  ip: { tr: "IP", en: "IP", de: "IP", fr: "IP", zh: "IP" },
  first: { tr: "İlk görülme", en: "First seen", de: "Erstmals gesehen", fr: "Première vue", zh: "首次出现" },
  last: { tr: "Son görülme", en: "Last seen", de: "Zuletzt gesehen", fr: "Dernière vue", zh: "最近出现" },
  count: { tr: "Olay", en: "Events", de: "Ereignisse", fr: "Événements", zh: "事件数" },
  lastEvent: { tr: "Son olay", en: "Last event", de: "Letztes Ereignis", fr: "Dernier événement", zh: "最近事件" },
  agent: { tr: "Tarayıcı/cihaz", en: "User agent", de: "User-Agent", fr: "User-agent", zh: "用户代理" },
  shared: { tr: "Aynı IP'deki diğer hesap", en: "Other accounts on this IP", de: "Weitere Konten mit dieser IP", fr: "Autres comptes sur cette IP", zh: "同一IP的其他账户" },
  searchTitle: { tr: "IP ile hesap ara", en: "Find accounts by IP", de: "Konten per IP suchen", fr: "Rechercher des comptes par IP", zh: "按IP查找账户" },
  placeholder: { tr: "Tam IPv4/IPv6 adresi", en: "Full IPv4/IPv6 address", de: "Vollständige IPv4/IPv6-Adresse", fr: "Adresse IPv4/IPv6 complète", zh: "完整的 IPv4/IPv6 地址" },
  search: { tr: "Ara", en: "Search", de: "Suchen", fr: "Rechercher", zh: "搜索" },
  invalid: { tr: "Geçerli ve tam bir IP adresi girin.", en: "Enter a valid, complete IP address.", de: "Geben Sie eine gültige, vollständige IP-Adresse ein.", fr: "Saisissez une adresse IP valide et complète.", zh: "请输入有效且完整的IP地址。" },
  noAccounts: { tr: "Bu IP'yi kullanan hesap bulunamadı.", en: "No accounts used this IP.", de: "Kein Konto hat diese IP verwendet.", fr: "Aucun compte n'a utilisé cette IP.", zh: "没有账户使用过此IP。" },
  account: { tr: "Hesap", en: "Account", de: "Konto", fr: "Compte", zh: "账户" },
  status: { tr: "Durum", en: "Status", de: "Status", fr: "Statut", zh: "状态" },
  totalIps: { tr: "Toplam IP", en: "Total IPs", de: "IP gesamt", fr: "IP au total", zh: "IP总数" },
};

const IP_PATTERN = /^[0-9a-fA-F:.]{2,45}$/;

/** Reusable IP search: exact IP -> accounts that used it. Each search is audited by the API. */
export function IpAccountSearch({ initial = "" }: { initial?: string }) {
  const { pick, t } = usePreferences();
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | string | null>(null);
  const [result, setResult] = useState<{ ip: string; accounts: AdminIpAccount[] } | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const ip = value.trim();
    if (!IP_PATTERN.test(ip)) return setError(pick(copy.invalid));
    setBusy(true);
    setError(null);
    try {
      const response = await api.adminIpLookup(ip);
      setResult({ ip: response.ip, accounts: response.accounts });
    } catch (e) {
      setResult(null);
      setError(apiMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-4">
      <p className="text-sm font-semibold text-fg">{pick(copy.searchTitle)}</p>
      <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={pick(copy.placeholder)}
          aria-label={pick(copy.placeholder)}
          className="min-w-[14rem] flex-1 rounded-lg border border-panel-border bg-transparent px-3 py-2 font-mono text-sm text-fg"
          maxLength={45}
          spellCheck={false}
        />
        <button type="submit" disabled={busy || !value.trim()} className="adm-btn"><Search size={14} /> {pick(copy.search)}</button>
      </form>
      {error && <p className="mt-2 text-xs text-danger">{typeof error === "string" ? error : t(error.key, error.vars)}</p>}
      {result && (
        !result.accounts.length ? <p className="mt-3 text-xs text-panel-muted">{pick(copy.noAccounts)}</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-panel-border text-left text-xs text-panel-muted">
                <th className="p-2">{pick(copy.account)}</th><th className="p-2">{pick(copy.status)}</th>
                <th className="p-2">{pick(copy.last)}</th><th className="p-2">{pick(copy.count)}</th><th className="p-2">{pick(copy.totalIps)}</th>
              </tr></thead>
              <tbody>
                {result.accounts.map((a) => (
                  <tr key={a.user_id} className="border-b border-panel-border last:border-0">
                    <td className="p-2"><Link to={`/tiramisu/users/${a.user_id}`} className="break-all text-fg hover:text-accent">{a.email}</Link></td>
                    <td className="p-2 text-xs text-panel-muted">{a.status}</td>
                    <td className="p-2 text-xs text-panel-muted"><DateText value={a.last_seen_at} withTime /></td>
                    <td className="p-2 text-xs tabular-nums">{a.seen_count}{a.last_source ? ` · ${a.last_source}` : ""}</td>
                    <td className="p-2 text-xs tabular-nums">{a.user_ip_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </Card>
  );
}

/** Full per-user IP list (security/audit). Loaded only when the tab is opened, so each view is one audited call. */
export function UserIpAudit({ userId }: { userId: string }) {
  const { pick } = usePreferences();
  const state = useApi(() => api.adminUserIpHistory(userId), [userId]);
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-fg">{pick(copy.title)}</p>
        <p className="mt-1 text-xs text-panel-muted">{pick(copy.note).replace("{days}", String(state.data?.retentionDays ?? 365))}</p>
      </div>
      <AsyncSection state={state}>
        {(data) => !data.ips.length ? <p className="text-sm text-panel-muted">{pick(copy.empty)}</p> : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead><tr className="border-b border-panel-border text-left text-xs text-panel-muted">
                  <th className="p-3">{pick(copy.ip)}</th><th className="p-3">{pick(copy.first)}</th><th className="p-3">{pick(copy.last)}</th>
                  <th className="p-3">{pick(copy.count)}</th><th className="p-3">{pick(copy.lastEvent)}</th>
                  <th className="p-3">{pick(copy.shared)}</th><th className="p-3">{pick(copy.agent)}</th>
                </tr></thead>
                <tbody>
                  {data.ips.map((row) => (
                    <tr key={row.ip} className="border-b border-panel-border align-top last:border-0">
                      <td className="p-3 font-mono text-xs text-fg">
                        {row.ip}
                        <div className="font-sans text-[11px] text-panel-muted">
                          {row.country_code ? `${countryFlag(row.country_code)} ${row.country_code}` : ""}{row.city ? ` · ${row.city}` : ""}{row.isp ? ` · ${row.isp}` : ""}
                        </div>
                      </td>
                      <td className="p-3 text-xs text-panel-muted"><DateText value={row.first_seen_at} withTime /></td>
                      <td className="p-3 text-xs text-panel-muted"><DateText value={row.last_seen_at} withTime /></td>
                      <td className="p-3 text-xs tabular-nums">{row.seen_count}</td>
                      <td className="p-3 text-xs">{row.last_source ?? "—"}</td>
                      <td className={`p-3 text-xs tabular-nums ${row.other_accounts > 0 ? "font-semibold text-warning" : "text-panel-muted"}`}>{row.other_accounts}</td>
                      <td className="max-w-[220px] break-all p-3 text-[11px] text-panel-muted">{row.last_user_agent ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </AsyncSection>
      <IpAccountSearch />
    </div>
  );
}
