import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api, type AdminDeployment } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { DateText, TimeAgo } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { Card, PageHeader, AsyncSection, EmptyState, RefreshButton } from "../clientarea/ui";
import { DeployStatus, isTransitional } from "../clientarea/deployments/status";
import { safeExternalUrl } from "../lib/safe-external-url";



function filterFrom(value: string | null): Filter {
}

const copy = {
};

export default function AdminDeployments() {
  const { t, pick } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = filterFrom(searchParams.get("status"));
  const [search, setSearch] = useState("");
  const state = useApi(() => api.adminDeployments().then((result) => result.deployments), []);
  const busy = (state.data ?? []).some((deployment) => isTransitional(deployment.status));
  usePolling(() => void state.refresh(), busy ? 8000 : 30000);

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    return (state.data ?? []).filter((row) => {
      if (filter === "failed" && row.status !== "FAILED") return false;
      if (filter === "live" && row.status !== "LIVE") return false;
      if (filter === "progress" && !isTransitional(row.status)) return false;
      return !needle || [row.name, row.service_id, `DV-${row.service_id.slice(0, 8)}`, row.user_email, row.repo_url, row.domain, row.last_error]
        .some((value) => String(value ?? "").toLocaleLowerCase().includes(needle));
    });
  }, [state.data, filter, search]);

  const setFilter = (next: Filter) => {
    const params = new URLSearchParams(searchParams);
    if (next === "all") params.delete("status");
    else params.set("status", next);
    setSearchParams(params, { preventScrollReset: true });
  };



}
