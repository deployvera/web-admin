import { useMemo, useState } from "react";
import { api, type AdminDeployment } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { DateText, TimeAgo } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { Card, PageHeader, AsyncSection, EmptyState, RefreshButton } from "../clientarea/ui";
import { DeployStatus, isTransitional } from "../clientarea/deployments/status";


const copy = {
};

export default function AdminDeployments() {
  const { t, pick } = usePreferences();
  const [search, setSearch] = useState("");
  const state = useApi(() => api.adminDeployments().then((result) => result.deployments), []);
  const busy = (state.data ?? []).some((deployment) => isTransitional(deployment.status));

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    return (state.data ?? []).filter((row) => {
      if (filter === "failed" && row.status !== "FAILED") return false;
      if (filter === "live" && row.status !== "LIVE") return false;
        .some((value) => String(value ?? "").toLocaleLowerCase().includes(needle));
    });
  }, [state.data, filter, search]);


}
