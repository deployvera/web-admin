import { useMemo, useState } from "react";
import { ExternalLink, Link2 } from "lucide-react";
import { api, type AdoptableResource, type AdoptedResource } from "../api/client";
import { useApi } from "../api/use-api";
import { useOptionalAuth } from "../api/auth";
import { apiMessage } from "../api/errors";
import { confirmAction } from "../components/confirmation-dialog";
import { usePreferences } from "../i18n/context";
import { brandName } from "../lib/brand";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";
import { ADOPT_LABEL } from "./admin-nav";
import { ADMIN_USER_SUFFIX, KIND_LABEL, adoptUserOptions, canAdopt, defaultOwnerId, displayNameOrUndefined, resourceStatusTone, safeResourceLink, typeBadge } from "./adopt-resources";

export function meta() {
  return [{ title: `${ADOPT_LABEL.tr} — ${brandName()}` }, { name: "robots", content: "noindex, nofollow" }];
}

const copy = {
  lead: { tr: "Zaten çalışan bir servisi (n8n, GlitchTip, Uptime Kuma ...) bir kullanıcıya bağlayın; kullanıcının panelinde kendi projesi gibi görünür. Bağlamak servise dokunmaz ve kullanıcı bu kaynağı silemez.", en: "Link an already running service (n8n, GlitchTip, Uptime Kuma ...) to a user; it shows up in their panel like their own project. Linking does not touch the service and the user cannot delete it.", de: "Verknüpfen Sie einen bereits laufenden Dienst (n8n, GlitchTip, Uptime Kuma ...) mit einem Nutzer; er erscheint im Panel wie ein eigenes Projekt. Das Verknüpfen verändert den Dienst nicht, und der Nutzer kann ihn nicht löschen.", fr: "Liez un service déjà en cours d’exécution (n8n, GlitchTip, Uptime Kuma ...) à un utilisateur ; il apparaît dans son panneau comme son propre projet. La liaison ne modifie pas le service et l’utilisateur ne peut pas le supprimer.", zh: "将已在运行的服务（n8n、GlitchTip、Uptime Kuma 等）关联给用户，它会像用户自己的项目一样显示在其面板中。关联不会改动该服务，用户也无法删除它。" },
  adoptable: { tr: "Bağlanabilir kaynaklar", en: "Available resources", de: "Verfügbare Ressourcen", fr: "Ressources disponibles", zh: "可关联的资源" },
  adopted: { tr: "Bağlı kaynaklar", en: "Linked resources", de: "Verknüpfte Ressourcen", fr: "Ressources liées", zh: "已关联的资源" },
  name: { tr: "Ad", en: "Name", de: "Name", fr: "Nom", zh: "名称" },
  type: { tr: "Tür", en: "Type", de: "Typ", fr: "Type", zh: "类型" },
  server: { tr: "Sunucu", en: "Server", de: "Server", fr: "Serveur", zh: "服务器" },
  status: { tr: "Durum", en: "Status", de: "Status", fr: "État", zh: "状态" },
  link: { tr: "Bağlantı", en: "Link", de: "Link", fr: "Lien", zh: "链接" },
  user: { tr: "Kullanıcı", en: "User", de: "Nutzer", fr: "Utilisateur", zh: "用户" },
  userPlaceholder: { tr: "Kullanıcı seçin", en: "Select a user", de: "Nutzer wählen", fr: "Choisir un utilisateur", zh: "选择用户" },
  displayName: { tr: "Görünen ad (isteğe bağlı)", en: "Display name (optional)", de: "Anzeigename (optional)", fr: "Nom affiché (facultatif)", zh: "显示名称（可选）" },
  adopt: { tr: "Bağla", en: "Link", de: "Verknüpfen", fr: "Lier", zh: "关联" },
  detach: { tr: "Bağlantıyı kaldır", en: "Remove link", de: "Verknüpfung entfernen", fr: "Retirer le lien", zh: "移除关联" },
  actions: { tr: "İşlemler", en: "Actions", de: "Aktionen", fr: "Actions", zh: "操作" },
  detachConfirm: { tr: "Bağlantı kaldırılsın mı? Yalnızca kullanıcının panelindeki kayıt silinir; çalışan servise dokunulmaz.", en: "Remove this link? Only the entry in the user's panel is deleted; the running service is not touched.", de: "Verknüpfung entfernen? Nur der Eintrag im Panel des Nutzers wird gelöscht; der laufende Dienst bleibt unberührt.", fr: "Retirer ce lien ? Seule l’entrée du panneau de l’utilisateur est supprimée ; le service en cours n’est pas modifié.", zh: "移除此关联？仅删除用户面板中的记录，正在运行的服务不会受到影响。" },
  emptyAdoptable: { tr: "Bağlanabilecek kaynak yok", en: "No resources available to link", de: "Keine Ressourcen zum Verknüpfen", fr: "Aucune ressource à lier", zh: "没有可关联的资源" },
  emptyAdopted: { tr: "Henüz bağlı kaynak yok", en: "No linked resources yet", de: "Noch keine verknüpften Ressourcen", fr: "Aucune ressource liée pour l’instant", zh: "尚无已关联的资源" },
  done: { tr: "Kaynak bağlandı", en: "Resource linked", de: "Ressource verknüpft", fr: "Ressource liée", zh: "资源已关联" },
  removed: { tr: "Bağlantı kaldırıldı", en: "Link removed", de: "Verknüpfung entfernt", fr: "Lien retiré", zh: "关联已移除" },
  alreadyAdopted: { tr: "Bu kaynak zaten bağlı", en: "This resource is already linked", de: "Diese Ressource ist bereits verknüpft", fr: "Cette ressource est déjà liée", zh: "该资源已被关联" },
  domainInUse: { tr: "Bu kaynağın adresi başka bir kayıtta kullanılıyor", en: "This resource's address is already used by another entry", de: "Die Adresse dieser Ressource wird bereits von einem anderen Eintrag verwendet", fr: "L’adresse de cette ressource est déjà utilisée par une autre entrée", zh: "该资源的地址已被其他记录使用" },
};

const toneClass = (tone: "ok" | "bad" | "neutral") => (tone === "ok" ? "bg-emerald-500" : tone === "bad" ? "bg-red-500" : "bg-zinc-500");

function AdoptRow({ resource, users, defaultUserId, onDone, onError }: {
  resource: AdoptableResource;
  users: { id: string; label: string }[];
  defaultUserId: string;
  onDone: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const { pick, t } = usePreferences();
  const failureText = (caught: unknown) => {
    const { code, key } = apiMessage(caught);
    return code === "ALREADY_ADOPTED" ? pick(copy.alreadyAdopted) : code === "DOMAIN_IN_USE" ? pick(copy.domainInUse) : t(key);
  };
  const [picked, setPicked] = useState("");
  const userId = picked || defaultUserId;
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const badge = typeBadge(resource);
  const href = safeResourceLink(resource.fqdn);
  const tone = resourceStatusTone(resource.status);

  const submit = async () => {
    if (!canAdopt(userId, busy)) return;
    setBusy(true);
    onError("");
    try {
      await api.adminAdopt({ coolify_uuid: resource.uuid, kind: resource.kind, user_id: userId, name: displayNameOrUndefined(name) });
      await onDone();
    } catch (caught) {
      onError(failureText(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr>
      <td><span role="img" aria-label={resource.status ?? ""} title={resource.status ?? ""} className={`inline-block h-2.5 w-2.5 rounded-full ${toneClass(tone)}`} /></td>
      <td><div className="font-medium">{resource.name}</div>{resource.project && <div className="text-xs text-panel-muted">{resource.project}</div>}</td>
      <td><span className="adm-btn pointer-events-none">{typeof badge === "string" ? badge : pick(badge)}</span></td>
      <td>{resource.server ?? "—"}</td>
      <td>{resource.status || "—"}</td>
      <td>{href ? <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline"><ExternalLink size={13} aria-hidden="true" />{new URL(href).host}</a> : "—"}</td>
      <td>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label={pick(copy.user)} value={userId} onChange={(event) => setPicked(event.target.value)} className="adm-input min-w-48">
            <option value="">{pick(copy.userPlaceholder)}</option>
            {users.map((user) => <option key={user.id} value={user.id}>{user.label}</option>)}
          </select>
          <input aria-label={pick(copy.displayName)} placeholder={pick(copy.displayName)} value={name} maxLength={120} onChange={(event) => setName(event.target.value)} className="adm-input w-48" />
          <button type="button" className="adm-btn adm-btn-active" disabled={!canAdopt(userId, busy)} onClick={() => void submit()}>{pick(copy.adopt)}</button>
        </div>
      </td>
    </tr>
  );
}

export default function AdoptResources() {
  const { pick, t } = usePreferences();
  const state = useApi(() => api.adminAdoptable(), []);
  const usersState = useApi(async () => (await api.adminUsers("", "VERIFIED", 200)).users, []);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const meId = useOptionalAuth()?.user?.id;
  const adminSuffix = pick(ADMIN_USER_SUFFIX);
  const users = useMemo(() => adoptUserOptions(usersState.data ?? [], adminSuffix), [usersState.data, adminSuffix]);
  const defaultUserId = defaultOwnerId(users, meId);

  const reload = async () => { await state.reload(); };
  const adopted = async () => { setError(""); setMessage(pick(copy.done)); await reload(); };

  const detach = async (row: AdoptedResource) => {
    if (!(await confirmAction(pick(copy.detachConfirm)))) return;
    setError("");
    setMessage("");
    try {
      await api.adminDetachAdopted(row.id);
      setMessage(pick(copy.removed));
      await reload();
    } catch (caught) {
      setError(t(apiMessage(caught).key));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={pick(ADOPT_LABEL)} description={pick(copy.lead)} action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />} />
      {message && <p role="status" className="text-sm text-accent">{message}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <AsyncSection state={state}>
        {(raw: { adoptable?: AdoptableResource[] | null; adopted?: AdoptedResource[] | null }) => {
          const data = { adoptable: Array.isArray(raw?.adoptable) ? raw.adoptable : [], adopted: Array.isArray(raw?.adopted) ? raw.adopted : [] };
          return (
          <div className="space-y-8">
            <section aria-labelledby="adoptable-heading" className="space-y-3">
              <h2 id="adoptable-heading" className="text-lg font-medium text-fg">{pick(copy.adoptable)}</h2>
              {data.adoptable.length === 0 ? (
                <EmptyState icon={<Link2 size={26} />} title={pick(copy.emptyAdoptable)} description="" />
              ) : (
                <Card className="overflow-x-auto">
                  <table className="adm-table-fixed">
                    <caption className="sr-only">{pick(copy.adoptable)}</caption>
                    <thead>
                      <tr>
                        <th scope="col" aria-label={pick(copy.status)} className="w-8" />
                        {[copy.name, copy.type, copy.server, copy.status, copy.link, copy.actions].map((label) => <th key={label.en} scope="col" className="text-left">{pick(label)}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {data.adoptable.map((resource) => <AdoptRow key={`${resource.kind}:${resource.uuid}`} resource={resource} users={users} defaultUserId={defaultUserId} onDone={adopted} onError={setError} />)}
                    </tbody>
                  </table>
                </Card>
              )}
            </section>

            <section aria-labelledby="adopted-heading" className="space-y-3">
              <h2 id="adopted-heading" className="text-lg font-medium text-fg">{pick(copy.adopted)}</h2>
              {data.adopted.length === 0 ? (
                <EmptyState icon={<Link2 size={26} />} title={pick(copy.emptyAdopted)} description="" />
              ) : (
                <Card className="overflow-x-auto">
                  <table className="adm-table-fixed">
                    <caption className="sr-only">{pick(copy.adopted)}</caption>
                    <thead>
                      <tr>{[copy.name, copy.type, copy.user, copy.status, copy.actions].map((label) => <th key={label.en} scope="col" className="text-left">{pick(label)}</th>)}</tr>
                    </thead>
                    <tbody>
                      {data.adopted.map((row) => (
                        <tr key={row.id}>
                          <td>{row.name}</td>
                          <td><span className="adm-btn pointer-events-none">{pick(KIND_LABEL[row.kind] ?? KIND_LABEL.APPLICATION)}</span></td>
                          <td>{row.userName ? `${row.userName} — ${row.userEmail}` : (row.userEmail ?? "—")}</td>
                          <td>{row.status}</td>
                          <td><button type="button" className="adm-btn adm-btn-danger" onClick={() => void detach(row)}>{pick(copy.detach)}</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              )}
            </section>
          </div>
          );
        }}
      </AsyncSection>
    </div>
  );
}
