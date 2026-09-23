import { Link } from "react-router";
import { api, type ActivityEntry } from "../api/client";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";
import { Card, PageHeader, AsyncSection, RefreshButton } from "../clientarea/ui";

type Source = "ALL" | ActivityEntry["source"];
type Result = "ALL" | "SUCCESS" | "FAILED";

const copy = {
};

};

function sourceCopy(source: ActivityEntry["source"]) {
  return source === "USER" ? copy.user : source === "LOGIN" ? copy.login : copy.admin;
}

function targetLink(entry: ActivityEntry) {
  if (!entry.target_id) return null;
  if (entry.target_type === "user") return `/tiramisu/users/${entry.target_id}`;
  if (entry.target_type === "ticket") return `/tiramisu/tickets/${entry.target_id}`;
  if (entry.target_type === "deployment") return `/tiramisu/deployments/${entry.target_id}`;
  return null;
}

function details(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value).filter(([, item]) => item != null && typeof item !== "object");
}

function actionLabel(action: string) {
}

export default function AdminAudit() {
  const { t, pick } = usePreferences();
    </AsyncSection>
  </div>;
}
