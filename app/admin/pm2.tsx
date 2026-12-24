import { useEffect, useMemo, useState } from "react";
import { Cpu, RefreshCw, X } from "lucide-react";
import { adminActionIntent, api, type Pm2Action, type Pm2Host, type Pm2Item, type Pm2Kind } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { apiMessage } from "../api/errors";
import { confirmAction } from "../components/confirmation-dialog";
import { usePreferences } from "../i18n/context";
import { brandName } from "../lib/brand";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";
import { actionNeedsConfirm, formatMemoryMb, formatUptime, itemActions, itemKey, itemKind, itemRunning, itemTone } from "./internal-admin";
import { PM2_LABEL } from "./admin-nav";
import { isReauthCancelled, useReauth } from "./use-reauth";
import { groupBlueGreen, groupOwner, groupOwnerValue, groupOwnersDiffer, primaryMember, type Pm2Group } from "../shared/pm2-groups";
import { ADMIN_USER_SUFFIX } from "./adopt-resources";
import { BULK_LABEL, NO_OWNER_LABEL, OWNER_COLUMN_LABEL, OWNER_PLACEHOLDER, bulkConfirmMessage, bulkItemCount, canBulkAssign, hostOffersKind, ownerSelectOptions, ownerValue } from "./pm2-owners";
import { LogOutput } from "../clientarea/deployments/log-output";

export function meta() {
  return [{ title: `${PM2_LABEL.tr} — ${brandName()}` }, { name: "robots", content: "noindex, nofollow" }];
}

const copy = {
  lead: { tr: "Makinelerdeki PM2 süreçlerini ve Windows servislerini izleyin; yeniden başlatın, durdurun veya loglarına bakın. Liste 10 saniyede bir yenilenir.", en: "Watch the PM2 processes and Windows services on your machines; restart, stop or read their logs. The list refreshes every 10 seconds.", de: "PM2-Prozesse und Windows-Dienste auf Ihren Rechnern überwachen, neu starten, stoppen oder Logs lesen. Die Liste wird alle 10 Sekunden aktualisiert.", fr: "Surveillez les processus PM2 et les services Windows de vos machines ; redémarrez, arrêtez ou lisez leurs journaux. La liste se rafraîchit toutes les 10 secondes.", zh: "查看各台主机上的 PM2 进程和 Windows 服务，可重启、停止或查看日志。列表每 10 秒刷新一次。" },
  hosts: { tr: "Makineler", en: "Hosts", de: "Rechner", fr: "Machines", zh: "主机" },
  name: { tr: "Ad", en: "Name", de: "Name", fr: "Nom", zh: "名称" },
  type: { tr: "Tür", en: "Type", de: "Typ", fr: "Type", zh: "类型" },
  status: { tr: "Durum", en: "Status", de: "Status", fr: "État", zh: "状态" },
  resources: { tr: "CPU / RAM", en: "CPU / RAM", de: "CPU / RAM", fr: "CPU / RAM", zh: "CPU / 内存" },
  uptimeRestarts: { tr: "Süre / yeniden başlatma", en: "Uptime / restarts", de: "Laufzeit / Neustarts", fr: "Disponibilité / redémarrages", zh: "运行时间 / 重启次数" },
  actions: { tr: "İşlemler", en: "Actions", de: "Aktionen", fr: "Actions", zh: "操作" },
  typePm2: { tr: "PM2", en: "PM2", de: "PM2", fr: "PM2", zh: "PM2" },
  typeWinsvc: { tr: "Windows servisi", en: "Windows service", de: "Windows-Dienst", fr: "Service Windows", zh: "Windows 服务" },
  restart: { tr: "Yeniden başlat", en: "Restart", de: "Neu starten", fr: "Redémarrer", zh: "重启" },
  reload: { tr: "Yeniden yükle", en: "Reload", de: "Neu laden", fr: "Recharger", zh: "重新加载" },
  stop: { tr: "Durdur", en: "Stop", de: "Stoppen", fr: "Arrêter", zh: "停止" },
  start: { tr: "Başlat", en: "Start", de: "Starten", fr: "Démarrer", zh: "启动" },
  logs: { tr: "Loglar", en: "Logs", de: "Logs", fr: "Journaux", zh: "日志" },
  events: { tr: "Olay günlüğü", en: "Event log", de: "Ereignisprotokoll", fr: "Journal d’événements", zh: "事件日志" },
  confirmStop: { tr: "Servis durdurulsun mu? Çalışan kullanıcılar etkilenebilir.", en: "Stop this service? Running users may be affected.", de: "Dienst stoppen? Aktive Nutzer können betroffen sein.", fr: "Arrêter ce service ? Les utilisateurs actifs peuvent être affectés.", zh: "停止该服务？正在使用的用户可能受影响。" },
  confirmRestart: { tr: "Servis yeniden başlatılsın mı? Kısa bir kesinti olabilir.", en: "Restart this service? There may be a short interruption.", de: "Dienst neu starten? Es kann kurz zu einer Unterbrechung kommen.", fr: "Redémarrer ce service ? Une brève interruption est possible.", zh: "重启该服务？可能出现短暂中断。" },
  bridgeTitle: { tr: "PM2 köprüsü yapılandırılmamış", en: "PM2 bridge is not configured", de: "PM2-Brücke ist nicht konfiguriert", fr: "Le pont PM2 n’est pas configuré", zh: "尚未配置 PM2 桥接" },
  bridgeHint: { tr: "Kurulum rehberindeki “PM2 köprüsü” bölümüne bakın (docs/ops/INTERNAL-WORKSPACE.md).", en: "See the “PM2 bridge” section of the install guide (docs/ops/INTERNAL-WORKSPACE.md).", de: "Siehe Abschnitt „PM2-Brücke“ im Installationsleitfaden (docs/ops/INTERNAL-WORKSPACE.md).", fr: "Voir la section « Pont PM2 » du guide d’installation (docs/ops/INTERNAL-WORKSPACE.md).", zh: "请参阅安装指南中的“PM2 桥接”一节（docs/ops/INTERNAL-WORKSPACE.md）。" },
  hostDownTitle: { tr: "Bu makineye ulaşılamıyor", en: "This host cannot be reached", de: "Dieser Rechner ist nicht erreichbar", fr: "Cette machine est injoignable", zh: "无法连接到此主机" },
  hostDownHint: { tr: "Makinenin açık olduğunu, köprünün çalıştığını ve güvenlik duvarında bu sunucuya izin verildiğini denetleyin. Diğer makineler etkilenmez.", en: "Check that the machine is on, the bridge is running and the firewall allows this server. Other hosts are not affected.", de: "Prüfen Sie, ob der Rechner läuft, die Brücke aktiv ist und die Firewall diesen Server zulässt. Andere Rechner sind nicht betroffen.", fr: "Vérifiez que la machine est allumée, que le pont fonctionne et que le pare-feu autorise ce serveur. Les autres machines ne sont pas affectées.", zh: "请确认主机已开机、桥接正在运行且防火墙允许此服务器访问。其他主机不受影响。" },
  reachable: { tr: "ulaşılabilir", en: "reachable", de: "erreichbar", fr: "joignable", zh: "可连接" },
  unreachable: { tr: "ulaşılamıyor", en: "unreachable", de: "nicht erreichbar", fr: "injoignable", zh: "无法连接" },
  empty: { tr: "Bu makinede süreç veya servis bulunamadı", en: "No processes or services found on this host", de: "Keine Prozesse oder Dienste auf diesem Rechner", fr: "Aucun processus ni service sur cette machine", zh: "此主机上未找到进程或服务" },
  refresh: { tr: "Yenile", en: "Refresh", de: "Aktualisieren", fr: "Actualiser", zh: "刷新" },
  close: { tr: "Kapat", en: "Close", de: "Schließen", fr: "Fermer", zh: "关闭" },
  ownerSaved: { tr: "Sahip güncellendi.", en: "Owner updated.", de: "Eigentümer aktualisiert.", fr: "Responsable mis à jour.", zh: "负责人已更新。" },
  bulkDone: { tr: "Toplu atama tamamlandı.", en: "Bulk assignment done.", de: "Sammelzuweisung abgeschlossen.", fr: "Attribution groupée terminée.", zh: "批量分配完成。" },
  bulkAssign: { tr: "Ata", en: "Assign", de: "Zuweisen", fr: "Attribuer", zh: "分配" },
  cancel: { tr: "Vazgeç", en: "Cancel", de: "Abbrechen", fr: "Annuler", zh: "取消" },
  mixedOwners: { tr: "Farklı sahipler", en: "Different owners", de: "Unterschiedliche Eigentümer", fr: "Responsables différents", zh: "负责人不同" },
  noLines: { tr: "(boş)", en: "(empty)", de: "(leer)", fr: "(vide)", zh: "（空）" },
};

function LogDrawer({ host, kind, name, onClose }: { host: string; kind: Pm2Kind; name: string; onClose: () => void }) {
  const { pick, t } = usePreferences();
  const [tab, setTab] = useState<"out" | "err">("out");
  const state = useApi(() => api.adminPm2Logs(host, kind, name, 200), [host, kind, name]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const lines = state.data ? state.data[tab] : [];
  const title = kind === "winsvc" ? copy.events : copy.logs;
  return (
    <aside role="dialog" aria-label={`${pick(title)}: ${name}`} className="fixed inset-y-0 right-0 z-50 flex w-[min(640px,100vw)] flex-col border-l border-panel-border bg-panel-card shadow-2xl">
      <div className="flex items-center justify-between gap-3 border-b border-panel-border px-5 py-4">
        <h2 className="min-w-0 truncate text-base font-semibold text-fg">{pick(title)} — <span className="font-mono">{name}</span></h2>
        <div className="flex items-center gap-2">
          <button type="button" className="adm-btn" onClick={() => void state.reload()}><RefreshCw size={13} aria-hidden="true" />{pick(copy.refresh)}</button>
          <button type="button" className="adm-icon-btn" onClick={onClose} aria-label={pick(copy.close)}><X size={16} aria-hidden="true" /></button>
        </div>
      </div>
      {kind === "pm2" && (
        <div className="flex gap-2 border-b border-panel-border px-5 py-3" role="tablist">
          {(["out", "err"] as const).map((key) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={`adm-btn ${tab === key ? "adm-btn-active" : ""}`} onClick={() => setTab(key)}>{key}</button>
          ))}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-auto p-4">
        {state.error ? <p className="text-sm text-danger">{t(state.error.key)}</p>
          : state.loading && !state.data ? <p className="text-sm text-panel-muted">…</p>
          : <LogOutput className="whitespace-pre-wrap break-words p-3 font-mono text-xs leading-relaxed text-fg">{lines.length ? lines.join("\n") : pick(copy.noLines)}</LogOutput>}
      </div>
    </aside>
  );
}

function HostView({ host }: { host: Pm2Host }) {
  const { pick, t } = usePreferences();
  const { ensureReauth } = useReauth();
  const state = useApi(async () => (await api.adminPm2Processes(host.id)).processes, [host.id]);
  const [busy, setBusy] = useState<string | null>(null);
  const [logsFor, setLogsFor] = useState<Pm2Item | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [bulkKind, setBulkKind] = useState<Pm2Kind | null>(null);
  const [bulkUser, setBulkUser] = useState("");
  const usersState = useApi(async () => (await api.adminUsers("", "VERIFIED", 200)).users, []);
  const adminSuffix = pick(ADMIN_USER_SUFFIX);
  const baseOptions = useMemo(() => ownerSelectOptions(usersState.data ?? [], adminSuffix, null), [usersState.data, adminSuffix]);
  const [ownerBusy, setOwnerBusy] = useState(false);
  // Sekme görünürken 10 sn'de bir yenilenir (usePolling gizli sekmeyi atlar).
  usePolling(() => void state.refresh(), 10_000, host.reachable);

  const act = async (item: Pm2Item, action: Pm2Action) => {
    if (actionNeedsConfirm(action) && !(await confirmAction(`${item.name}: ${pick(action === "stop" ? copy.confirmStop : copy.confirmRestart)}`))) return;
    const key = itemKey(item);
    setBusy(key);
    setActionError(null);
    try {
      await ensureReauth(adminActionIntent.pm2Action(item.name, action));
      await api.adminPm2Action(host.id, itemKind(item), item.name, action);
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setActionError(t(apiMessage(caught).key));
    } finally {
      setBusy(null);
    }
  };

  const setOwner = async (items: Pm2Item[], userId: string) => {
    setOwnerBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      // Blue/green grubunda sahip her iki sürece sırayla uygulanır.
      for (const item of items) await api.adminPm2SetOwner(host.id, itemKind(item), item.name, userId || null);
      await state.reload();
      setNotice(pick(copy.ownerSaved));
    } catch (caught) {
      setActionError(t(apiMessage(caught).key));
    } finally {
      setOwnerBusy(false);
    }
  };

  const bulkAssign = async (kind: Pm2Kind) => {
    const count = bulkItemCount(state.data ?? [], kind);
    if (!canBulkAssign(bulkUser, count, ownerBusy)) return;
    const label = baseOptions.find((option) => option.id === bulkUser)?.label ?? bulkUser;
    if (!(await confirmAction(pick(bulkConfirmMessage(kind, count, label, host.name))))) return;
    setOwnerBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await api.adminPm2BulkOwner(host.id, kind, bulkUser);
      setBulkKind(null);
      setBulkUser("");
      await state.reload();
      setNotice(pick(copy.bulkDone));
    } catch (caught) {
      setActionError(t(apiMessage(caught).key));
    } finally {
      setOwnerBusy(false);
    }
  };

  if (!host.reachable || state.error?.code === "PM2_BRIDGE_UNAVAILABLE") {
    return <EmptyState icon={<Cpu size={26} />} title={pick(copy.hostDownTitle)} description={pick(copy.hostDownHint)} />;
  }

  return (
    <div className="space-y-4">
      {actionError && <p role="alert" className="text-sm text-danger">{actionError}</p>}
      {notice && <p role="status" className="text-sm text-accent">{notice}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {(["pm2", "winsvc"] as const).filter((kind) => hostOffersKind(host.kinds, kind)).map((kind) => (
          <button key={kind} type="button" className={`adm-btn ${bulkKind === kind ? "adm-btn-active" : ""}`} aria-expanded={bulkKind === kind} onClick={() => { setBulkKind(bulkKind === kind ? null : kind); setBulkUser(""); }}>{pick(BULK_LABEL[kind])}</button>
        ))}
      </div>
      {bulkKind && (
        <div role="group" aria-label={pick(BULK_LABEL[bulkKind])} className="flex flex-wrap items-center gap-2 rounded-lg border border-panel-border p-3">
          <select aria-label={pick(OWNER_COLUMN_LABEL)} value={bulkUser} onChange={(event) => setBulkUser(event.target.value)} className="adm-input min-w-56">
            <option value="">{pick(OWNER_PLACEHOLDER)}</option>
            {baseOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
          <button type="button" className="adm-btn adm-btn-active" disabled={!canBulkAssign(bulkUser, bulkItemCount(state.data ?? [], bulkKind), ownerBusy)} onClick={() => void bulkAssign(bulkKind)}>{pick(copy.bulkAssign)}</button>
          <button type="button" className="adm-btn" onClick={() => { setBulkKind(null); setBulkUser(""); }}>{pick(copy.cancel)}</button>
        </div>
      )}
      <AsyncSection
        state={state}
        empty={{ when: (rows: Pm2Item[]) => rows.length === 0, render: <EmptyState icon={<Cpu size={26} />} title={pick(copy.empty)} description="" /> }}
      >
        {(rows: Pm2Item[]) => (
          <Card className="overflow-x-auto">
            <table className="adm-table-fixed">
              <caption className="sr-only">{pick(PM2_LABEL)}: {host.name}</caption>
              <thead>
                <tr>
                  <th scope="col" aria-label={pick(copy.status)} className="w-8" />
                  {[copy.name, copy.type, OWNER_COLUMN_LABEL, copy.status, copy.resources, copy.uptimeRestarts, copy.actions].map((label) => (
                    <th key={label.en} scope="col" className="text-left">{pick(label)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groupBlueGreen(rows).map((group: Pm2Group) => {
                  const kind = group.kind;
                  const primary = primaryMember(group, itemRunning).item;
                  const running = group.members.some((member) => itemRunning(member.item));
                  const tone = running ? "ok" : itemTone(primary);
                  const grouped = group.members.length > 1;
                  const mixed = groupOwnersDiffer(group);
                  return (
                    <tr key={group.key}>
                      <td><span role="img" aria-label={primary.status} title={primary.status} className={`inline-block h-2.5 w-2.5 rounded-full ${tone === "ok" ? "bg-emerald-500" : tone === "bad" ? "bg-red-500" : "bg-zinc-500"}`} data-status={primary.status} /></td>
                      <td>
                        <div className="font-mono">{group.baseName}</div>
                        {!grouped && primary.kind === "winsvc" && primary.displayName && primary.displayName !== primary.name && <div className="text-xs text-panel-muted">{primary.displayName}</div>}
                        {grouped && (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {group.members.map(({ item, color }) => (
                              <span key={item.name} title={item.name} data-color={color} className={`rounded-full border px-2 py-0.5 text-xs ${itemRunning(item) ? (color === "blue" ? "border-blue-500/50 bg-blue-500/15 text-blue-200" : "border-emerald-500/50 bg-emerald-500/15 text-emerald-200") : "border-panel-border text-panel-muted"}`}>{color} · {item.status}</span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td><span className="adm-btn pointer-events-none" data-kind={kind}>{pick(kind === "winsvc" ? copy.typeWinsvc : copy.typePm2)}</span></td>
                      <td>
                        <select aria-label={`${pick(OWNER_COLUMN_LABEL)}: ${group.baseName}`} title={mixed ? pick(copy.mixedOwners) : undefined} value={grouped ? groupOwnerValue(group) : ownerValue(primary)} disabled={ownerBusy} onChange={(event) => void setOwner(group.members.map((member) => member.item), event.target.value)} className="adm-input min-w-44">
                          <option value="">{pick(mixed ? copy.mixedOwners : NO_OWNER_LABEL)}</option>
                          {ownerSelectOptions(usersState.data ?? [], adminSuffix, grouped ? groupOwner(group) : primary.owner).map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                        </select>
                      </td>
                      <td>{grouped ? group.members.map(({ item, color }) => `${color}: ${item.status}`).join(" / ") : primary.status}</td>
                      <td>{primary.kind === "winsvc" ? "—" : `${primary.cpu.toFixed(1)}% / ${formatMemoryMb(primary.memoryBytes)} MB`}</td>
                      <td>{primary.kind === "winsvc" ? "—" : `${itemRunning(primary) ? formatUptime(primary.uptimeMs) : "—"} / ${primary.restarts}`}</td>
                      <td>
                        <div className="flex flex-col gap-1.5">
                          {group.members.map(({ item, color }) => {
                            const key = itemKey(item);
                            const suffix = color ? ` (${color})` : "";
                            return (
                              <div key={key} className="flex flex-wrap items-center gap-1.5">
                                {itemActions(item).map((action) => (
                                  <button key={action} type="button" className={`adm-btn ${action === "stop" ? "adm-btn-danger" : ""}`} disabled={busy === key} onClick={() => void act(item, action)}>{pick(copy[action])}{suffix}</button>
                                ))}
                                <button type="button" className="adm-btn" onClick={() => setLogsFor(item)}>{pick(kind === "winsvc" ? copy.events : copy.logs)}{suffix}</button>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </AsyncSection>
      {logsFor && <LogDrawer host={host.id} kind={itemKind(logsFor)} name={logsFor.name} onClose={() => setLogsFor(null)} />}
    </div>
  );
}

export default function Pm2Services() {
  const { pick } = usePreferences();
  const hostsState = useApi(async () => (await api.adminPm2Hosts()).hosts, []);
  const [selected, setSelected] = useState<string | null>(null);
  usePolling(() => void hostsState.refresh(), 10_000, hostsState.error?.code !== "PM2_BRIDGE_UNAVAILABLE");

  const hosts = hostsState.data ?? [];
  const current = hosts.find((host) => host.id === selected) ?? hosts[0] ?? null;

  if (hostsState.error?.code === "PM2_BRIDGE_UNAVAILABLE" || (hostsState.data && hosts.length === 0)) {
    return (
      <div className="space-y-8">
        <PageHeader title={pick(PM2_LABEL)} description={pick(copy.lead)} />
        <EmptyState icon={<Cpu size={26} />} title={pick(copy.bridgeTitle)} description={pick(copy.bridgeHint)} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={pick(PM2_LABEL)} description={pick(copy.lead)} action={<RefreshButton onRefresh={hostsState.reload} lastLoadedAt={hostsState.lastLoadedAt} />} />
      <AsyncSection state={hostsState}>
        {() => (
          <div className="space-y-4">
            <div role="tablist" aria-label={pick(copy.hosts)} className="flex flex-wrap gap-2">
              {hosts.map((host) => (
                <button
                  key={host.id}
                  type="button"
                  role="tab"
                  aria-selected={current?.id === host.id}
                  className={`adm-btn ${current?.id === host.id ? "adm-btn-active" : ""}`}
                  onClick={() => setSelected(host.id)}
                >
                  <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${host.reachable ? "bg-emerald-500" : "bg-red-500"}`} />
                  {host.name}
                  <span className="sr-only"> ({pick(host.reachable ? copy.reachable : copy.unreachable)})</span>
                </button>
              ))}
            </div>
            {current && <HostView key={current.id} host={current} />}
          </div>
        )}
      </AsyncSection>
    </div>
  );
}
