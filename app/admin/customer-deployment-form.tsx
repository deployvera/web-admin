import { useState } from "react";
import { api, adminActionIntent, type AdminDeployment, type AdminService, type AdminSourceMigration, type ApiDeployment } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import { Card } from "../clientarea/ui";
import { isReauthCancelled, useReauth } from "./use-reauth";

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

    <h3 className="text-sm font-semibold text-fg">{editing ? pick({ tr: "Dağıtım kaynağını düzenle", en: "Edit deployment source", de: "Bereitstellungsquelle bearbeiten", fr: "Modifier la source du déploiement", zh: "编辑部署源" }) : t("dp.newTitle")}</h3>
    <p className="mt-1 text-xs leading-relaxed text-panel-muted">{pick({ tr: "Buradan public repo veya şirket Gitea adresi kullanılır. Özel GitHub/GitLab depoları müşterinin kendi bağlantısında kalır.", en: "Use a public repository or company Gitea URL here. Private GitHub/GitLab repositories stay connected to the customer account.", de: "Verwenden Sie hier ein öffentliches Repository oder eine Unternehmens-Gitea-URL. Private GitHub/GitLab-Repositories bleiben mit dem Kundenkonto verbunden.", fr: "Utilisez ici un dépôt public ou une URL Gitea de l’entreprise. Les dépôts GitHub/GitLab privés restent liés au compte client.", zh: "此处使用公共仓库或公司 Gitea 地址。私有 GitHub/GitLab 仓库仍连接到客户账户。" })}</p>
    <form onSubmit={(event) => void submit(event)} className="mt-5 grid gap-4 md:grid-cols-2">
      {!editing && <label className="text-xs font-medium text-panel-muted">{t("dp.service")}<select required value={serviceId} onChange={(event) => setServiceId(event.target.value)} className={inputClass}><option value="" disabled>{pick({ tr: "Etkin konteyner hizmeti seçin", en: "Select an active container service", de: "Aktiven Container-Dienst auswählen", fr: "Sélectionnez un service conteneur actif", zh: "选择一个活跃的容器服务" })}</option>{eligible.map((service) => <option key={service.id} value={service.id}>{service.label || service.plan_name?.tr || service.plan_id}</option>)}</select></label>}
      <label className="text-xs font-medium text-panel-muted">{t("dp.newApp")}<input required={editing} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} /></label>
      <label className="text-xs font-medium text-panel-muted md:col-span-2">{t("dp.repoUrl")}<input required type="url" value={repoUrl} onChange={(event) => setRepoUrl(event.target.value)} placeholder="http://192.168.1.7:81/owner/repo.git" className={`${inputClass} font-mono`} /></label>
      <label className="text-xs font-medium text-panel-muted">{t("dp.branch")}<input required value={branch} onChange={(event) => setBranch(event.target.value)} placeholder="main" className={`${inputClass} font-mono`} /></label>
      {!editing && <label className="text-xs font-medium text-panel-muted">{t("dp.port")}<input inputMode="numeric" value={port} onChange={(event) => setPort(event.target.value.replace(/\D/g, ""))} className={`${inputClass} font-mono`} /></label>}
    </form>
  </Card>;
}
