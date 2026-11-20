import { useState } from "react";
import { ArrowLeft, Pencil, Plus, Rocket } from "lucide-react";
import { Link, useParams } from "react-router";
import { api, type AdminCustomerWorkspace, type AdminDeployment, type ApiDeployment } from "../api/client";
import { useApi } from "../api/use-api";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card, RefreshButton } from "../clientarea/ui";
import { DeployStatus } from "../clientarea/deployments/status";
import { CustomerDeploymentForm } from "./customer-deployment-form";

export default function CustomerDeploymentManager() {
  const { id = "" } = useParams();
  const { pick, t } = usePreferences();
  const [editor, setEditor] = useState<"new" | string | null>(null);
  const state = useApi(() => api.adminUserWorkspace(id), [id]);

  return <div className="space-y-8">
    <Link to={`/tiramisu/users/${id}`} className="inline-flex items-center gap-2 text-sm text-panel-muted hover:text-fg"><ArrowLeft size={16} />{pick({ tr: "Müşteri detayına dön", en: "Back to customer", de: "Zurück zum Kunden", fr: "Retour au client", zh: "返回客户" })}</Link>
    <AsyncSection state={state}>{(data: AdminCustomerWorkspace) => {
      const selected = editor && editor !== "new" ? data.deployments.find((item) => item.id === editor) : undefined;
      const done = (saved: ApiDeployment) => {
        const service = data.services.find((item) => item.id === saved.service_id);
        const deployment: AdminDeployment = {
          ...saved,
          user_id: id,
          user_email: data.user.email,
          plan_id: service?.plan_id ?? "",
          service_label: service?.label ?? null,
        };
        state.setData({
          ...data,
          deployments: data.deployments.some((item) => item.id === deployment.id)
            ? data.deployments.map((item) => item.id === deployment.id ? { ...item, ...deployment } : item)
            : [deployment, ...data.deployments],
        });
        setEditor(null);
      };
      return <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">{data.user.email}</p><h1 className="mt-2 text-2xl tracking-[-0.035em] text-fg">{pick({ tr: "Müşteri dağıtım yönetimi", en: "Customer deployment management", de: "Kundenbereitstellungsverwaltung", fr: "Gestion des déploiements client", zh: "客户部署管理" })}</h1><p className="mt-2 text-sm text-panel-muted">{pick({ tr: "Kaynağı değiştirin veya müşterinin etkin hizmetinde yeni bir public/Gitea uygulaması oluşturun.", en: "Change a source or create a public/Gitea application on the customer’s active service.", de: "Ändern Sie eine Quelle oder erstellen Sie eine öffentliche/Gitea-Anwendung im aktiven Dienst des Kunden.", fr: "Modifiez une source ou créez une application publique/Gitea sur le service actif du client.", zh: "更改源，或在客户的活跃服务上创建公共/Gitea 应用。" })}</p></div><div className="flex gap-2"><button type="button" onClick={() => setEditor("new")} className="nv-btn nv-btn-primary"><Plus size={14} />{t("dp.newTitle")}</button><RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} /></div></div>
        {editor && <CustomerDeploymentForm key={editor} userId={id} services={data.services} deployment={selected} onDone={done} onCancel={() => setEditor(null)} />}
        <div className="space-y-3">{data.deployments.map((deployment) => <Card key={deployment.id} className="p-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2"><h2 className="font-semibold text-fg">{deployment.name}</h2><DeployStatus status={deployment.status} lastError={deployment.last_error} /></div><p className="mt-2 break-all font-mono text-xs text-panel-muted">{deployment.repo_url || "—"}</p><p className="mt-1 font-mono text-xs text-fg-subtle">{deployment.branch}</p></div><button type="button" onClick={() => setEditor(deployment.id)} className="adm-btn shrink-0"><Pencil size={13} />{pick({ tr: "Kaynağı düzenle", en: "Edit source", de: "Quelle bearbeiten", fr: "Modifier la source", zh: "编辑源" })}</button></div></Card>)}{!data.deployments.length && <Card className="p-8 text-center text-sm text-panel-muted"><Rocket className="mx-auto mb-3 text-accent" size={24} />{pick({ tr: "Henüz dağıtım yok.", en: "No deployment yet.", de: "Noch keine Bereitstellung.", fr: "Aucun déploiement.", zh: "尚无部署。" })}</Card>}</div>
      </div>;
    }}</AsyncSection>
  </div>;
}
