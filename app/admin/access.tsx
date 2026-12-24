import { Fragment, useState } from "react";
import { useSearchParams } from "react-router";
import { Activity, ArrowLeft, Building2, Globe2, Network, Users } from "lucide-react";
import { api } from "../api/client";
import { useApi } from "../api/use-api";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { brandName } from "../lib/brand";
import { AsyncSection, Card, EmptyState, MetricCard, PageHeader, RefreshButton } from "../clientarea/ui";
import { ACCESS_LABEL } from "./admin-nav";
import { AccessFlowDiagram, AccessSeriesBars } from "../shared/access-flow";
import {
  ACCESS_RANGES, barPercent, countryName, formatCount, formatPct, isAccessEmpty, parseAccessRange, probableUserText,
  projectDisplayName, zoneLabel, type AccessConnections, type AccessIpRow, type AccessProjectDetail, type AccessRange, type AccessSummary, type AccessUser,
} from "../shared/access-map";

export function meta() {
  return [{ title: `${ACCESS_LABEL.tr} — ${brandName()}` }, { name: "robots", content: "noindex, nofollow" }];
}

const copy = {
  lead: { tr: "Hangi projeye veya servise kimin, nereden ve nasıl eriştiği. Veri proxy erişim günlüklerinden ve sunucu servis bağlantılarından gelir; kayıtlar 30 gün saklanır ve yalnızca yöneticiler görür.", en: "Who reached which project or service, from where and how. Data comes from the proxy access logs and server service connections; records are kept for 30 days and only administrators can see them.", de: "Wer auf welches Projekt oder welchen Dienst zugegriffen hat, von wo und wie. Die Daten stammen aus den Proxy-Zugriffsprotokollen und den Dienstverbindungen der Server; sie werden 30 Tage gespeichert und sind nur für Administratoren sichtbar.", fr: "Qui a accédé à quel projet ou service, d’où et comment. Les données proviennent des journaux d’accès du proxy et des connexions aux services des serveurs ; elles sont conservées 30 jours et visibles uniquement par les administrateurs.", zh: "谁从哪里、以何种方式访问了哪个项目或服务。数据来自代理访问日志和服务器服务连接；记录保存 30 天，仅管理员可见。" },
  range: { tr: "Zaman aralığı", en: "Time range", de: "Zeitraum", fr: "Période", zh: "时间范围" },
  r24h: { tr: "24 saat", en: "24 hours", de: "24 Stunden", fr: "24 heures", zh: "24 小时" },
  r7d: { tr: "7 gün", en: "7 days", de: "7 Tage", fr: "7 jours", zh: "7 天" },
  r30d: { tr: "30 gün", en: "30 days", de: "30 Tage", fr: "30 jours", zh: "30 天" },
  tabMap: { tr: "Erişim haritası", en: "Access map", de: "Zugriffskarte", fr: "Carte des accès", zh: "访问地图" },
  tabServices: { tr: "Sunucu servisleri", en: "Server services", de: "Server-Dienste", fr: "Services serveur", zh: "服务器服务" },
  emptyTitle: { tr: "Henüz erişim verisi yok.", en: "No access data yet.", de: "Noch keine Zugriffsdaten.", fr: "Aucune donnée d’accès pour l’instant.", zh: "暂无访问数据。" },
  emptyHint: { tr: "Proxy erişim günlükleri açıldığında burada görünecek.", en: "It will appear here once the proxy access logs are enabled.", de: "Sie erscheinen hier, sobald die Proxy-Zugriffsprotokolle aktiviert sind.", fr: "Elles apparaîtront ici dès que les journaux d’accès du proxy seront activés.", zh: "代理访问日志启用后将显示在此处。" },
  requests: { tr: "İstek", en: "Requests", de: "Anfragen", fr: "Requêtes", zh: "请求" },
  uniqueIps: { tr: "Benzersiz IP", en: "Unique IPs", de: "Eindeutige IPs", fr: "IP uniques", zh: "唯一 IP" },
  internalPct: { tr: "İç ağ", en: "Internal", de: "Intern", fr: "Interne", zh: "内部" },
  externalPct: { tr: "Dış (internet)", en: "External (internet)", de: "Extern (Internet)", fr: "Externe (internet)", zh: "外部（互联网）" },
  internalDetail: { tr: "isteklerin oranı", en: "share of requests", de: "Anteil der Anfragen", fr: "part des requêtes", zh: "请求占比" },
  avgDuration: { tr: "ort. yanıt süresi", en: "avg. response time", de: "Ø Antwortzeit", fr: "temps de réponse moyen", zh: "平均响应时间" },
  networkMap: { tr: "Ağ haritası", en: "Network map", de: "Netzwerkkarte", fr: "Carte réseau", zh: "网络地图" },
  networkMapHint: { tr: "Solda ağ bölgeleri (internet için ülke), sağda ulaştıkları projeler ve servisler; çizgi kalınlığı istek sayısıdır. Bir projeye tıklayarak ayrıntıya inin.", en: "Network zones on the left (countries for the internet), the projects and services they reached on the right; line thickness is the request count. Click a project for details.", de: "Links Netzbereiche (Länder für das Internet), rechts die erreichten Projekte und Dienste; die Linienstärke entspricht der Anzahl der Anfragen. Klicken Sie auf ein Projekt für Details.", fr: "À gauche, les zones réseau (pays pour internet), à droite les projets et services atteints ; l’épaisseur du trait est le nombre de requêtes. Cliquez sur un projet pour le détail.", zh: "左侧为网络区域（互联网按国家），右侧为其访问的项目和服务；线条粗细表示请求数。点击项目查看详情。" },
  geoOff: { tr: "Ülke bilgisi için çevrimdışı GeoIP dosyası tanımlı değil; dış adresler yalnızca “İnternet” olarak görünür.", en: "No offline GeoIP file is configured for countries; external addresses show only as “Internet”.", de: "Für Länder ist keine Offline-GeoIP-Datei konfiguriert; externe Adressen erscheinen nur als „Internet“.", fr: "Aucun fichier GeoIP hors ligne n’est configuré pour les pays ; les adresses externes apparaissent seulement comme « Internet ».", zh: "未配置用于国家信息的离线 GeoIP 文件；外部地址仅显示为“互联网”。" },
  zones: { tr: "Ağ bölgeleri", en: "Network zones", de: "Netzbereiche", fr: "Zones réseau", zh: "网络区域" },
  countries: { tr: "Ülkeler (dış)", en: "Countries (external)", de: "Länder (extern)", fr: "Pays (externe)", zh: "国家（外部）" },
  topProjects: { tr: "En çok erişilen projeler", en: "Most accessed projects", de: "Meistgenutzte Projekte", fr: "Projets les plus consultés", zh: "访问最多的项目" },
  topIps: { tr: "En çok istek yapan IP’ler", en: "Top IP addresses", de: "Aktivste IP-Adressen", fr: "Adresses IP les plus actives", zh: "请求最多的 IP" },
  statusClasses: { tr: "Durum sınıfları", en: "Status classes", de: "Statusklassen", fr: "Classes de statut", zh: "状态类别" },
  agents: { tr: "İstemci türü", en: "Client type", de: "Client-Typ", fr: "Type de client", zh: "客户端类型" },
  timeline: { tr: "Zaman içinde istekler", en: "Requests over time", de: "Anfragen im Zeitverlauf", fr: "Requêtes dans le temps", zh: "请求随时间变化" },
  project: { tr: "Proje / servis", en: "Project / service", de: "Projekt / Dienst", fr: "Projet / service", zh: "项目 / 服务" },
  other: { tr: "Diğer", en: "Other", de: "Sonstige", fr: "Autres", zh: "其他" },
  otherHint: { tr: "Bilinen bir projeye eşlenemeyen adresler", en: "Addresses that match no known project", de: "Adressen ohne passendes Projekt", fr: "Adresses ne correspondant à aucun projet connu", zh: "无法匹配到已知项目的地址" },
  lastSeen: { tr: "Son erişim", en: "Last seen", de: "Zuletzt gesehen", fr: "Dernier accès", zh: "最近访问" },
  ip: { tr: "IP", en: "IP", de: "IP", fr: "IP", zh: "IP" },
  zone: { tr: "Bölge", en: "Zone", de: "Bereich", fr: "Zone", zh: "区域" },
  country: { tr: "Ülke", en: "Country", de: "Land", fr: "Pays", zh: "国家" },
  probableUser: { tr: "Olası kullanıcı", en: "Probable user", de: "Wahrscheinlicher Nutzer", fr: "Utilisateur probable", zh: "可能的用户" },
  probableHint: { tr: "IP’yi en son kullanan hesaplar (giriş/oturum kayıtlarından); kesin kimlik değildir.", en: "Accounts that most recently used this IP (from login/session records); not a definitive identity.", de: "Konten, die diese IP zuletzt verwendet haben (aus Anmelde-/Sitzungsdaten); keine eindeutige Identität.", fr: "Comptes ayant utilisé cette IP en dernier (d’après les connexions/sessions) ; identité non certaine.", zh: "最近使用该 IP 的账户（来自登录/会话记录）；并非确切身份。" },
  paths: { tr: "En çok istenen yollar", en: "Most requested paths", de: "Meistgenutzte Pfade", fr: "Chemins les plus demandés", zh: "请求最多的路径" },
  path: { tr: "Yol", en: "Path", de: "Pfad", fr: "Chemin", zh: "路径" },
  host: { tr: "Adres", en: "Address", de: "Adresse", fr: "Adresse", zh: "地址" },
  back: { tr: "Genel görünüme dön", en: "Back to overview", de: "Zurück zur Übersicht", fr: "Retour à l’aperçu", zh: "返回概览" },
  addresses: { tr: "Adresler", en: "Addresses", de: "Adressen", fr: "Adresses", zh: "地址" },
  noTraffic: { tr: "Bu aralıkta bu proje için erişim kaydı yok.", en: "No access records for this project in this range.", de: "Keine Zugriffsdaten für dieses Projekt in diesem Zeitraum.", fr: "Aucun accès enregistré pour ce projet sur cette période.", zh: "此时间范围内该项目没有访问记录。" },
  svcLead: { tr: "Windows ve Debian makinelerindeki servislere (PM2 süreçleri, Windows servisleri) bağlanan uzak adresler. Örnekler her dakika alınır; “şimdi” son birkaç dakika içinde görülenlerdir.", en: "Remote addresses connected to services (PM2 processes, Windows services) on the Windows and Debian machines. Samples are taken every minute; “now” means seen within the last few minutes.", de: "Entfernte Adressen, die mit Diensten (PM2-Prozesse, Windows-Dienste) auf den Windows- und Debian-Rechnern verbunden sind. Proben werden jede Minute genommen; „jetzt“ bedeutet in den letzten Minuten gesehen.", fr: "Adresses distantes connectées aux services (processus PM2, services Windows) des machines Windows et Debian. Des échantillons sont pris chaque minute ; « maintenant » signifie vu ces dernières minutes.", zh: "连接到 Windows 和 Debian 主机上服务（PM2 进程、Windows 服务）的远程地址。每分钟采样一次；“当前”指最近几分钟内出现过。" },
  svcEmpty: { tr: "Henüz bağlantı kaydı yok. Servis köprüleri yapılandırıldığında burada görünecek.", en: "No connection records yet. They will appear here once the service bridges are configured.", de: "Noch keine Verbindungsdaten. Sie erscheinen hier, sobald die Dienstbrücken konfiguriert sind.", fr: "Aucune connexion enregistrée pour l’instant. Elles apparaîtront ici une fois les ponts de services configurés.", zh: "暂无连接记录。服务桥接配置完成后将显示在此处。" },
  service: { tr: "Servis", en: "Service", de: "Dienst", fr: "Service", zh: "服务" },
  typePm2: { tr: "PM2", en: "PM2", de: "PM2", fr: "PM2", zh: "PM2" },
  typeWinsvc: { tr: "Windows servisi", en: "Windows service", de: "Windows-Dienst", fr: "Service Windows", zh: "Windows 服务" },
  connectedNow: { tr: "şimdi bağlı", en: "connected now", de: "jetzt verbunden", fr: "connecté maintenant", zh: "当前已连接" },
  wasConnected: { tr: "daha önce bağlandı", en: "connected earlier", de: "früher verbunden", fr: "connecté auparavant", zh: "此前已连接" },
  ports: { tr: "Port", en: "Port", de: "Port", fr: "Port", zh: "端口" },
  samples: { tr: "Örnek", en: "Samples", de: "Proben", fr: "Échantillons", zh: "样本" },
  firstSeen: { tr: "İlk görülme", en: "First seen", de: "Erstmals gesehen", fr: "Première fois", zh: "首次出现" },
  uniqueIpsShort: { tr: "benzersiz IP", en: "unique IPs", de: "eindeutige IPs", fr: "IP uniques", zh: "个唯一 IP" },
  status2xx: { tr: "Başarılı (2xx)", en: "Successful (2xx)", de: "Erfolgreich (2xx)", fr: "Réussies (2xx)", zh: "成功 (2xx)" },
  status3xx: { tr: "Yönlendirme (3xx)", en: "Redirect (3xx)", de: "Weiterleitung (3xx)", fr: "Redirection (3xx)", zh: "重定向 (3xx)" },
  status4xx: { tr: "İstemci hatası (4xx)", en: "Client error (4xx)", de: "Client-Fehler (4xx)", fr: "Erreur client (4xx)", zh: "客户端错误 (4xx)" },
  status5xx: { tr: "Sunucu hatası (5xx)", en: "Server error (5xx)", de: "Server-Fehler (5xx)", fr: "Erreur serveur (5xx)", zh: "服务器错误 (5xx)" },
  status1xx: { tr: "Bilgi (1xx)", en: "Informational (1xx)", de: "Information (1xx)", fr: "Information (1xx)", zh: "信息 (1xx)" },
  statusother: { tr: "Diğer", en: "Other", de: "Sonstige", fr: "Autres", zh: "其他" },
  uaBrowser: { tr: "Tarayıcı", en: "Browser", de: "Browser", fr: "Navigateur", zh: "浏览器" },
  uaMobile: { tr: "Mobil", en: "Mobile", de: "Mobil", fr: "Mobile", zh: "移动端" },
  uaCurl: { tr: "Komut satırı / betik", en: "Command line / script", de: "Kommandozeile / Skript", fr: "Ligne de commande / script", zh: "命令行 / 脚本" },
  uaBot: { tr: "Bot / izleme", en: "Bot / monitoring", de: "Bot / Überwachung", fr: "Bot / supervision", zh: "机器人 / 监控" },
  uaOther: { tr: "Diğer", en: "Other", de: "Sonstige", fr: "Autres", zh: "其他" },
};

const RANGE_LABEL = { "24h": copy.r24h, "7d": copy.r7d, "30d": copy.r30d } as const;
const STATUS_LABEL: Record<string, typeof copy.status2xx> = { "1xx": copy.status1xx, "2xx": copy.status2xx, "3xx": copy.status3xx, "4xx": copy.status4xx, "5xx": copy.status5xx, other: copy.statusother };
const UA_LABEL: Record<string, typeof copy.uaBrowser> = { browser: copy.uaBrowser, mobile: copy.uaMobile, curl: copy.uaCurl, bot: copy.uaBot, other: copy.uaOther };

function RangeSelector({ range, onChange }: { range: AccessRange; onChange: (range: AccessRange) => void }) {
  const { pick } = usePreferences();
  return (
    <div role="group" aria-label={pick(copy.range)} className="flex gap-2">
      {ACCESS_RANGES.map((value) => (
        <button key={value} type="button" aria-pressed={range === value} className={`adm-btn ${range === value ? "adm-btn-active" : ""}`} onClick={() => onChange(value)}>
          {pick(RANGE_LABEL[value])}
        </button>
      ))}
    </div>
  );
}

function UserCell({ users }: { users: AccessUser[] }) {
  const { pick } = usePreferences();
  const text = probableUserText(users);
  if (!text) return <span className="text-panel-muted">—</span>;
  const title = users.map((user) => [user.name, user.email].filter(Boolean).join(" · ")).join("\n");
  return <span title={`${pick(copy.probableHint)}\n${title}`}>{text}</span>;
}

function BarList({ rows, labelOf }: { rows: { key: string; requests: number }[]; labelOf: (key: string) => string }) {
  const { lang } = usePreferences();
  const max = Math.max(...rows.map((row) => row.requests), 0);
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.key} className="text-sm">
          <div className="flex justify-between gap-3"><span>{labelOf(row.key)}</span><span className="tabular-nums text-panel-muted">{formatCount(row.requests, lang)}</span></div>
          <div className="mt-1 h-1.5 rounded bg-panel-border"><div className="h-1.5 rounded bg-accent" style={{ width: `${barPercent(row.requests, max)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

function IpTable({ rows }: { rows: AccessIpRow[] }) {
  const { pick, lang } = usePreferences();
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{pick(copy.topIps)}</caption>
        <thead>
          <tr>
            {[copy.ip, copy.zone, copy.country, copy.probableUser, copy.requests, copy.lastSeen].map((label) => <th key={label.en} scope="col" className="text-left">{pick(label)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.ip}>
              <td className="font-mono">{row.ip}</td>
              <td>{zoneLabel(row.zone, row.label, pick)}</td>
              <td>{row.internal ? "—" : row.country ? `${countryName(row.country, lang)} (${row.country})` : "—"}</td>
              <td><UserCell users={row.users} /></td>
              <td className="tabular-nums">{formatCount(row.requests, lang)}</td>
              <td>{row.lastSeen ? <DateText value={row.lastSeen} withTime /> : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function SummaryBody({ data, onOpenProject }: { data: AccessSummary | AccessProjectDetail; onOpenProject?: (id: string) => void }) {
  const { pick, lang } = usePreferences();
  const projectDetail = "project" in data ? data : null;
  const maxProject = Math.max(...data.projects.map((row) => row.requests), 0);
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label={pick(copy.requests)} value={formatCount(data.totals.requests, lang)} detail={`${formatCount(data.totals.avgDurationMs, lang)} ms ${pick(copy.avgDuration)}`} icon={Activity} tone="blue" />
        <MetricCard label={pick(copy.uniqueIps)} value={formatCount(data.totals.uniqueIps, lang)} icon={Users} tone="violet" />
        <MetricCard label={pick(copy.internalPct)} value={formatPct(data.totals.internalPct)} detail={pick(copy.internalDetail)} icon={Building2} tone="emerald" />
        <MetricCard label={pick(copy.externalPct)} value={formatPct(data.totals.externalPct)} detail={pick(copy.internalDetail)} icon={Globe2} tone="amber" />
      </div>

      {!projectDetail && (
        <Card className="space-y-3 p-5">
          <div>
            <h2 className="font-semibold text-fg">{pick(copy.networkMap)}</h2>
            <p className="mt-1 text-xs leading-relaxed text-panel-muted">{pick(copy.networkMapHint)}</p>
          </div>
          <AccessFlowDiagram flows={data.flows} onOpenProject={onOpenProject} />
          {!data.geoAvailable && <p className="text-xs text-panel-muted">{pick(copy.geoOff)}</p>}
        </Card>
      )}

      <Card className="space-y-3 p-5">
        <h2 className="font-semibold text-fg">{pick(copy.timeline)}</h2>
        <AccessSeriesBars series={data.series} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3 p-5">
          <h2 className="font-semibold text-fg">{pick(copy.zones)}</h2>
          <BarList rows={data.zones.map((zone) => ({ key: zone.zone, requests: zone.requests }))} labelOf={(key) => zoneLabel(key, data.zones.find((zone) => zone.zone === key)?.label ?? key, pick)} />
          {data.countries.length > 0 && (
            <>
              <h3 className="pt-2 text-sm font-medium text-fg">{pick(copy.countries)}</h3>
              <BarList rows={data.countries.slice(0, 8).map((country) => ({ key: country.code, requests: country.requests }))} labelOf={(code) => `${countryName(code, lang)} (${code})`} />
            </>
          )}
        </Card>
        <div className="grid gap-6">
          <Card className="space-y-3 p-5">
            <h2 className="font-semibold text-fg">{pick(copy.statusClasses)}</h2>
            <BarList rows={data.statusClasses} labelOf={(key) => pick(STATUS_LABEL[key] ?? copy.statusother)} />
          </Card>
          <Card className="space-y-3 p-5">
            <h2 className="font-semibold text-fg">{pick(copy.agents)}</h2>
            <BarList rows={data.uaFamilies} labelOf={(key) => pick(UA_LABEL[key] ?? copy.uaOther)} />
          </Card>
        </div>
      </div>

      {!projectDetail && (
        <section className="space-y-3">
          <h2 className="font-semibold text-fg">{pick(copy.topProjects)}</h2>
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{pick(copy.topProjects)}</caption>
              <thead><tr>{[copy.project, copy.requests, copy.uniqueIps, copy.lastSeen].map((label) => <th key={label.en} scope="col" className="text-left">{pick(label)}</th>)}</tr></thead>
              <tbody>
                {data.projects.map((row) => (
                  <tr key={row.id ?? "other"}>
                    <td>
                      {row.id && onOpenProject
                        ? <button type="button" className="text-left font-medium text-accent hover:underline" onClick={() => onOpenProject(row.id as string)}>{row.name}</button>
                        : <span className="font-medium" title={row.id === null ? pick(copy.otherHint) : undefined}>{projectDisplayName(row.id, row.name, pick(copy.other))}</span>}
                      {row.hosts.length > 0 && <div className="text-xs text-panel-muted">{row.hosts.slice(0, 2).join(", ")}</div>}
                      <div className="mt-1 h-1 rounded bg-panel-border"><div className="h-1 rounded bg-accent" style={{ width: `${barPercent(row.requests, maxProject)}%` }} /></div>
                    </td>
                    <td className="tabular-nums">{formatCount(row.requests, lang)}</td>
                    <td className="tabular-nums">{formatCount(row.uniqueIps, lang)}</td>
                    <td>{row.lastSeen ? <DateText value={row.lastSeen} withTime /> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </section>
      )}

      <section className="space-y-3">
        <div>
          <h2 className="font-semibold text-fg">{pick(copy.topIps)}</h2>
          <p className="mt-1 text-xs text-panel-muted">{pick(copy.probableHint)}</p>
        </div>
        <IpTable rows={data.ips} />
      </section>

      {projectDetail && (
        <section className="space-y-3">
          <h2 className="font-semibold text-fg">{pick(copy.paths)}</h2>
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{pick(copy.paths)}</caption>
              <thead><tr>{[copy.path, copy.host, copy.requests].map((label) => <th key={label.en} scope="col" className="text-left">{pick(label)}</th>)}</tr></thead>
              <tbody>
                {projectDetail.topPaths.map((row) => (
                  <tr key={`${row.host}${row.path}`}>
                    <td className="font-mono">{row.path}</td>
                    <td className="text-panel-muted">{row.host}</td>
                    <td className="tabular-nums">{formatCount(row.requests, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </section>
      )}
    </div>
  );
}

function EmptyAccess() {
  const { pick } = usePreferences();
  return <EmptyState icon={<Network size={26} />} title={pick(copy.emptyTitle)} description={pick(copy.emptyHint)} />;
}

function SummaryView({ range, onOpenProject }: { range: AccessRange; onOpenProject: (id: string) => void }) {
  const state = useApi(() => api.adminAccessSummary(range), [range]);
  return (
    <>
      <div className="flex justify-end"><RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} /></div>
      <AsyncSection state={state} empty={{ when: (data: AccessSummary) => isAccessEmpty(data), render: <EmptyAccess /> }}>
        {(data: AccessSummary) => <SummaryBody data={data} onOpenProject={onOpenProject} />}
      </AsyncSection>
    </>
  );
}

function ProjectView({ id, range, onBack }: { id: string; range: AccessRange; onBack: () => void }) {
  const { pick } = usePreferences();
  const state = useApi(() => api.adminAccessProject(id, range), [id, range]);
  return (
    <div className="space-y-5">
      <button type="button" className="adm-btn" onClick={onBack}><ArrowLeft size={14} aria-hidden="true" />{pick(copy.back)}</button>
      <AsyncSection state={state}>
        {(data: AccessProjectDetail) => (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-fg">{data.project.name}</h2>
              {data.project.hosts.length > 0 && <p className="mt-1 text-xs text-panel-muted">{pick(copy.addresses)}: {data.project.hosts.join(", ")}</p>}
            </div>
            {isAccessEmpty(data) ? <EmptyState icon={<Network size={26} />} title={pick(copy.emptyTitle)} description={pick(copy.noTraffic)} /> : <SummaryBody data={data} />}
          </div>
        )}
      </AsyncSection>
    </div>
  );
}

function ServicesView({ range }: { range: AccessRange }) {
  const { pick, lang } = usePreferences();
  const state = useApi(() => api.adminAccessConnections(range), [range]);
  const [openKey, setOpenKey] = useState<string | null>(null);
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <p className="max-w-3xl text-sm leading-relaxed text-panel-muted">{pick(copy.svcLead)}</p>
        <RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />
      </div>
      <AsyncSection state={state} empty={{ when: (data: AccessConnections) => data.hosts.length === 0, render: <EmptyState icon={<Network size={26} />} title={pick(copy.emptyTitle)} description={pick(copy.svcEmpty)} /> }}>
        {(data: AccessConnections) => (
          <div className="space-y-6">
            {data.hosts.map((host) => (
              <section key={host.id} className="space-y-3">
                <h2 className="font-semibold text-fg">{host.name}</h2>
                <Card className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <caption className="sr-only">{host.name}</caption>
                    <thead><tr>{[copy.service, copy.uniqueIps, copy.connectedNow].map((label) => <th key={label.en} scope="col" className="text-left">{pick(label)}</th>)}</tr></thead>
                    <tbody>
                      {host.services.map((service) => {
                        const key = `${host.id}:${service.kind}:${service.name}`;
                        const open = openKey === key;
                        return (
                          <Fragment key={key}>
                            <tr>
                              <td>
                                <button type="button" aria-expanded={open} className="font-mono text-left font-medium text-accent hover:underline" onClick={() => setOpenKey(open ? null : key)}>{service.name}</button>
                                <span className="adm-btn pointer-events-none ml-2" data-kind={service.kind}>{pick(service.kind === "winsvc" ? copy.typeWinsvc : copy.typePm2)}</span>
                              </td>
                              <td className="tabular-nums">{formatCount(service.uniqueIps, lang)}</td>
                              <td className="tabular-nums">{formatCount(service.connectedNow, lang)}</td>
                            </tr>
                            {open && (
                              <tr>
                                <td colSpan={3} className="bg-panel-bg/40 p-0">
                                  <table className="w-full text-sm">
                                    <thead><tr>{[copy.ip, copy.zone, copy.country, copy.probableUser, copy.ports, copy.samples, copy.firstSeen, copy.lastSeen, copy.connectedNow].map((label) => <th key={label.en} scope="col" className="text-left">{pick(label)}</th>)}</tr></thead>
                                    <tbody>
                                      {service.remotes.map((remote) => (
                                        <tr key={remote.ip}>
                                          <td className="font-mono">{remote.ip}</td>
                                          <td>{zoneLabel(remote.zone, remote.label, pick)}</td>
                                          <td>{remote.internal ? "—" : remote.country ? `${countryName(remote.country, lang)} (${remote.country})` : "—"}</td>
                                          <td><UserCell users={remote.users} /></td>
                                          <td className="font-mono">{remote.ports.join(", ")}</td>
                                          <td className="tabular-nums">{formatCount(remote.samples, lang)}</td>
                                          <td>{remote.firstSeen ? <DateText value={remote.firstSeen} withTime /> : "—"}</td>
                                          <td>{remote.lastSeen ? <DateText value={remote.lastSeen} withTime /> : "—"}</td>
                                          <td>
                                            <span className="inline-flex items-center gap-1.5">
                                              <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${remote.connectedNow ? "bg-emerald-500" : "bg-zinc-500"}`} />
                                              {pick(remote.connectedNow ? copy.connectedNow : copy.wasConnected)}
                                            </span>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </Card>
              </section>
            ))}
          </div>
        )}
      </AsyncSection>
    </>
  );
}

export default function AccessMap() {
  const { pick } = usePreferences();
  const [params, setParams] = useSearchParams();
  const range = parseAccessRange(params.get("range"));
  const projectId = params.get("project");
  const tab = params.get("tab") === "services" ? "services" : "map";

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key); else next.set(key, value);
    }
    setParams(next, { replace: false });
  };

  return (
    <div className="space-y-6">
      <PageHeader title={pick(ACCESS_LABEL)} description={pick(copy.lead)} action={<RangeSelector range={range} onChange={(value) => update({ range: value })} />} />
      {!projectId && (
        <div role="tablist" aria-label={pick(ACCESS_LABEL)} className="flex flex-wrap gap-2">
          {([["map", copy.tabMap], ["services", copy.tabServices]] as const).map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={`adm-btn ${tab === key ? "adm-btn-active" : ""}`} onClick={() => update({ tab: key === "map" ? null : key })}>{pick(label)}</button>
          ))}
        </div>
      )}
      {projectId
        ? <ProjectView key={projectId} id={projectId} range={range} onBack={() => update({ project: null })} />
        : tab === "services"
          ? <ServicesView range={range} />
          : <SummaryView range={range} onOpenProject={(id) => update({ project: id })} />}
    </div>
  );
}
