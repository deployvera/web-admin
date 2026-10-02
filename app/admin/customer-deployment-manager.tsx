import { useState } from "react";
import { ArrowLeft, Pencil, Plus, Rocket } from "lucide-react";
import { Link, useParams } from "react-router";
import { useApi } from "../api/use-api";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card, RefreshButton } from "../clientarea/ui";
import { DeployStatus } from "../clientarea/deployments/status";
import { CustomerDeploymentForm } from "./customer-deployment-form";

export default function CustomerDeploymentManager() {
  const { id = "" } = useParams();
  const { pick, t } = usePreferences();
  const [editor, setEditor] = useState<"new" | string | null>(null);

  return <div className="space-y-8">
    <Link to={`/tiramisu/users/${id}`} className="inline-flex items-center gap-2 text-sm text-panel-muted hover:text-fg"><ArrowLeft size={16} />{pick({ tr: "Müşteri detayına dön", en: "Back to customer", de: "Zurück zum Kunden", fr: "Retour au client", zh: "返回客户" })}</Link>
    <AsyncSection state={state}>{(data: AdminCustomerWorkspace) => {
      const selected = editor && editor !== "new" ? data.deployments.find((item) => item.id === editor) : undefined;
      return <div className="space-y-6">
      </div>;
    }}</AsyncSection>
  </div>;
}
