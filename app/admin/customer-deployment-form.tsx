import { useState } from "react";
import { api, adminActionIntent, type AdminDeployment, type AdminService, type AdminSourceMigration, type ApiDeployment } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import { Card } from "../clientarea/ui";
import { isReauthCancelled, useReauth } from "./use-reauth";

const inputClass = "mt-1.5 w-full rounded-xl border border-panel-border bg-panel-bg px-3 py-2 text-sm text-fg outline-none focus:border-accent/60";
const deployable = (service: AdminService) => service.plan_kind === "CONTAINER" && service.status === "ACTIVE";

type Props = {
  userId: string;
  services: AdminService[];
  deployment?: AdminDeployment;
  onDone: (deployment: ApiDeployment) => void;
  onCancel: () => void;
};

/** Yalnız yönetici destek akışı: kaynak public/kurum içi Gitea olmalıdır. */
export function CustomerDeploymentForm({ userId, services, deployment, onDone, onCancel }: Props) {
  const { t, pick } = usePreferences();
  const { ensureReauth } = useReauth();
  const eligible = services.filter(deployable);
  const [serviceId, setServiceId] = useState(eligible[0]?.id ?? "");
  const [name, setName] = useState(deployment?.name ?? "");
  const [repoUrl, setRepoUrl] = useState(deployment?.repo_url ?? "");
  const [branch, setBranch] = useState(deployment?.branch ?? "main");
  const [port, setPort] = useState("3000");
  const [buildPack, setBuildPack] = useState("railpack");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);
  const [migration, setMigration] = useState<AdminSourceMigration | null>(null);
  const editing = Boolean(deployment);
  const giteaTarget = /^https?:\/\/[^/]+:81\/.+\.git\/?$/i.test(repoUrl.trim());
  const requiresMigration = editing && deployment?.source_provider !== "PUBLIC" && giteaTarget;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^https?:\/\/\S+\/\S+/.test(repoUrl.trim())) {
      setError({ key: "err.repoInvalid" });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let saved: ApiDeployment;
      if (deployment) {
        if (requiresMigration) {
          await ensureReauth(adminActionIntent.deploymentSourceMigrationStart(deployment.id));
          const response = await api.adminStartDeploymentSourceMigration(deployment.id, {
            repoUrl: repoUrl.trim(), branch: branch.trim() || "main",
          });
          setMigration(response.migration);
          return;
        } else {
          await ensureReauth(adminActionIntent.deploymentSourceUpdate(deployment.id));
          const response = await api.adminUpdateDeploymentSource(deployment.id, {
            name: name.trim(), repoUrl: repoUrl.trim(), branch: branch.trim() || "main",
          });
          saved = response.deployment;
        }
      } else {
        await ensureReauth(adminActionIntent.customerDeploymentCreate(userId));
        const response = await api.adminCreateCustomerDeployment(userId, serviceId, {
          name: name.trim() || undefined,
          repoUrl: repoUrl.trim(),
          branch: branch.trim() || undefined,
          port: Number(port) || 3000,
          buildPack,
          source: "public",
        });
        saved = response.deployment;
      }
      onDone(saved);
    } catch (caught) {
      if (!isReauthCancelled(caught)) setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const refreshMigration = async () => {
    if (!deployment) return;
    setBusy(true);
    setError(null);
    try {
      const response = await api.adminDeploymentSourceMigration(deployment.id);
      setMigration(response.migration);
    } catch (caught) {
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const cutOver = async () => {
    if (!deployment) return;
    setBusy(true);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.deploymentSourceMigrationCutover(deployment.id));
      const response = await api.adminCompleteDeploymentSourceMigration(deployment.id);
      onDone(response.deployment);
    } catch (caught) {
      if (!isReauthCancelled(caught)) setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return <Card className="border-accent/35 bg-accent/[0.04] p-5">
    <h3 className="text-sm font-semibold text-fg">{editing ? pick({ tr: "Dağıtım kaynağını düzenle", en: "Edit deployment source", de: "Bereitstellungsquelle bearbeiten", fr: "Modifier la source du déploiement", zh: "编辑部署源" }) : t("dp.newTitle")}</h3>
    <p className="mt-1 text-xs leading-relaxed text-panel-muted">{pick({ tr: "Buradan public repo veya şirket Gitea adresi kullanılır. Özel GitHub/GitLab depoları müşterinin kendi bağlantısında kalır.", en: "Use a public repository or company Gitea URL here. Private GitHub/GitLab repositories stay connected to the customer account.", de: "Verwenden Sie hier ein öffentliches Repository oder eine Unternehmens-Gitea-URL. Private GitHub/GitLab-Repositories bleiben mit dem Kundenkonto verbunden.", fr: "Utilisez ici un dépôt public ou une URL Gitea de l’entreprise. Les dépôts GitHub/GitLab privés restent liés au compte client.", zh: "此处使用公共仓库或公司 Gitea 地址。私有 GitHub/GitLab 仓库仍连接到客户账户。" })}</p>
    <form onSubmit={(event) => void submit(event)} className="mt-5 grid gap-4 md:grid-cols-2">
      {!editing && <label className="text-xs font-medium text-panel-muted">{t("dp.service")}<select required value={serviceId} onChange={(event) => setServiceId(event.target.value)} className={inputClass}><option value="" disabled>{pick({ tr: "Etkin konteyner hizmeti seçin", en: "Select an active container service", de: "Aktiven Container-Dienst auswählen", fr: "Sélectionnez un service conteneur actif", zh: "选择一个活跃的容器服务" })}</option>{eligible.map((service) => <option key={service.id} value={service.id}>{service.label || service.plan_name?.tr || service.plan_id}</option>)}</select></label>}
      <label className="text-xs font-medium text-panel-muted">{t("dp.newApp")}<input required={editing} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} /></label>
      <label className="text-xs font-medium text-panel-muted md:col-span-2">{t("dp.repoUrl")}<input required type="url" value={repoUrl} onChange={(event) => setRepoUrl(event.target.value)} placeholder="http://192.168.1.7:81/owner/repo.git" className={`${inputClass} font-mono`} /></label>
      <label className="text-xs font-medium text-panel-muted">{t("dp.branch")}<input required value={branch} onChange={(event) => setBranch(event.target.value)} placeholder="main" className={`${inputClass} font-mono`} /></label>
      {!editing && <label className="text-xs font-medium text-panel-muted">{t("dp.port")}<input inputMode="numeric" value={port} onChange={(event) => setPort(event.target.value.replace(/\D/g, ""))} className={`${inputClass} font-mono`} /></label>}
      {!editing && <label className="text-xs font-medium text-panel-muted">{t("dp.buildPack")}<select value={buildPack} onChange={(event) => setBuildPack(event.target.value)} className={inputClass}><option value="railpack">{t("dp.buildPackAuto")}</option><option value="dockerfile">{t("dp.buildPackDockerfile")}</option></select></label>}
      {migration && <div className="md:col-span-2 rounded-[10px] border border-line-strong bg-elev p-4 text-xs text-panel-muted"><p className="font-medium text-fg">{migration.status === "READY" ? pick({ tr: "Gitea adayı hazır", en: "Gitea candidate is ready", de: "Gitea-Kandidat ist bereit", fr: "Le candidat Gitea est prêt", zh: "Gitea 候选已就绪" }) : pick({ tr: "Gitea adayı derleniyor", en: "Gitea candidate is building", de: "Gitea-Kandidat wird gebaut", fr: "Le candidat Gitea est en cours de compilation", zh: "Gitea 候选正在构建" })}</p>{migration.temporary_domain && <a href={migration.temporary_domain} target="_blank" rel="noopener noreferrer" className="mt-1 block break-all font-mono text-accent hover:underline">{migration.temporary_domain}</a>}<p className="mt-2 leading-relaxed">{pick({ tr: "Mevcut yayın değişmedi. Adayı kontrol edin; hazır olduğunda alan adlarını tek adımda Gitea uygulamasına aktarın.", en: "The current live site is unchanged. Verify the candidate, then move the domains to the Gitea application in one step.", de: "Die aktuelle Live-Seite bleibt unverändert. Prüfen Sie den Kandidaten und übertragen Sie dann die Domains in einem Schritt.", fr: "Le site en ligne actuel reste inchangé. Vérifiez le candidat, puis transférez les domaines en une étape.", zh: "当前线上站点未变。请验证候选版本，然后一步将域名切换到 Gitea 应用。" })}</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => void refreshMigration()} disabled={busy} className="nv-btn nv-btn-ghost">{pick({ tr: "Durumu yenile", en: "Refresh status", de: "Status aktualisieren", fr: "Actualiser l’état", zh: "刷新状态" })}</button>{migration.status === "READY" && <button type="button" onClick={() => void cutOver()} disabled={busy} className="nv-btn nv-btn-primary">{pick({ tr: "Gitea’ya geçir", en: "Cut over to Gitea", de: "Zu Gitea umschalten", fr: "Basculer vers Gitea", zh: "切换到 Gitea" })}</button>}</div></div>}
      {error && <p className="md:col-span-2 text-sm text-danger">{t(error.key, error.vars)}</p>}
      <div className="md:col-span-2 flex gap-2"><button disabled={busy || Boolean(migration) || (!editing && !serviceId)} className="nv-btn nv-btn-primary">{busy ? t("common.loading") : requiresMigration ? pick({ tr: "Gitea geçişini hazırla", en: "Prepare Gitea migration", de: "Gitea-Migration vorbereiten", fr: "Préparer la migration Gitea", zh: "准备 Gitea 迁移" }) : t("common.save")}</button><button type="button" onClick={onCancel} disabled={busy} className="nv-btn nv-btn-ghost">{t("common.cancel")}</button></div>
    </form>
  </Card>;
}
