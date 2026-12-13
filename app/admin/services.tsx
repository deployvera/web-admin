import { confirmAction } from "../components/confirmation-dialog";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Server } from "lucide-react";
import { adminActionIntent, api, type AdminService } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { formatPrice } from "../data/plans";
import { internalMode } from "../lib/internal-mode";

import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { PageHeader, AsyncSection, EmptyState, RefreshButton, StatusBadge, StatusPill, ListCard } from "../clientarea/ui";
import { ListRows, ListToolbar, listCopy, matches } from "./list-kit";
import { isReauthCancelled, useReauth } from "./use-reauth";

/** Hizmet durumları büyük harf; rozetin anahtarları küçük harf. */
const BADGE: Record<string, string> = {
  ACTIVE: "active",
  PENDING: "pending",
  PROVISIONING: "pending",
  SUSPENDED: "suspended",
  CANCELLED: "closed",
  TERMINATED: "closed",
};

// Kalıcı kapatılan hizmetler operasyon listesini ve özet sayısını şişirmez.
// CANCELLED dönem sonuna kadar geri alınabildiği için hâlâ yönetilebilir.
const FILTERS = [null, "ACTIVE", "PENDING", "SUSPENDED", "CANCELLED"] as const;

function serviceFilterFrom(value: string | null): (typeof FILTERS)[number] {
  const normalized = value?.toUpperCase();
  return FILTERS.find((item) => item === normalized) ?? null;
}


const revokeCopy = {
  action: { tr: "Hediyeyi geri al", en: "Revoke gift", de: "Geschenk widerrufen", fr: "Révoquer l'offre", zh: "撤回赠送" },
  confirm: {
  },
};

export default function AdminServices() {
  const { t, pick, lang } = usePreferences();
  const { ensureReauth } = useReauth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = serviceFilterFrom(searchParams.get("status"));
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);
  const state = useApi(
    () => api.adminServices(filter ?? undefined).then((r) => r.services.filter((service) => service.status !== "TERMINATED")),
    [filter],
  );
  usePolling(() => void state.refresh(), 30_000);

  const chooseFilter = (next: (typeof FILTERS)[number]) => {
    const params = new URLSearchParams(searchParams);
    if (next) params.set("status", next.toLowerCase());
    else params.delete("status");
    setSearchParams(params, { preventScrollReset: true });
  };

  const setStatus = async (row: AdminService, status: AdminService["status"]) => {
    setBusy(row.id);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.serviceStatus(row.id));
      await api.adminSetServiceStatus(row.id, status);
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const revokeGift = async (row: AdminService) => {
    if (!(await confirmAction(pick(revokeCopy.confirm)))) return;
    setBusy(row.id);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.revokeComplimentary(row.id));
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const terminate = async (row: AdminService) => {
    if (!(await confirmAction(t("ad.terminateConfirm")))) return;
    void setStatus(row, "TERMINATED");
  };

  const filterItems = FILTERS.map((value) => ({ key: value ?? "all", label: value ? t(`st.${BADGE[value]}` as "st.active") : t("ad.all") }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("ad.servicesTitle")}
        description={t("ad.servicesLead")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />

      <ListToolbar
        search={search}
        onSearch={setSearch}
        placeholder={pick(listCopy.searchServices)}
        filters={filterItems}
        active={filter?.toString() ?? "all"}
        onFilter={(key) => chooseFilter(key === "all" ? null : (key as (typeof FILTERS)[number]))}
      />

      {error && <p className="text-sm text-danger">{t(error.key, error.vars)}</p>}

      <AsyncSection
        state={state}
        empty={{
          when: (rows: AdminService[]) => rows.length === 0,
          render: <EmptyState icon={<Server size={26} />} title={t("ad.noServices")} description="" />,
        }}
      >
        {(all: AdminService[]) => {
          const rows = all.filter((row) => matches(search, row.user_email, row.user_name, row.label, row.plan_id, row.plan_name ? pick(row.plan_name) : null, `DV-${row.id.slice(0, 8)}`, row.id));
          if (rows.length === 0) return <EmptyState icon={<Server size={26} />} title={pick(listCopy.noMatch)} description="" />;
          return (
            <ListRows>
              {rows.map((row) => {
                const inactive = row.status === "SUSPENDED" || row.status === "CANCELLED";
                const planText = internalMode ? (row.label || `DV-${row.id.slice(0, 8).toUpperCase()}`) : row.plan_name ? pick(row.plan_name) : row.plan_id;
                return (
                  <ListCard
                    key={row.id}
                    title={row.user_name ? `${row.user_name} · ${row.user_email}` : row.user_email}
                    href={`/tiramisu/users/${row.user_id}`}
                    icon={<Server size={18} />}
                    status={
                      <>
                        <StatusBadge status={BADGE[row.status] ?? "closed"} />
                        {row.is_sandbox && <StatusPill tone="warning">Sandbox</StatusPill>}
                      </>
                    }
                    meta={
                      <>
                        <span>{planText}</span>
                        {!internalMode && <span>{formatPrice(Number(row.unit_price) || 0, lang, row.currency)} · {t(row.billing_cycle === "YEARLY" ? "sv.yearly" : "sv.monthly")}</span>}
                        <span>{row.deployment_count} {pick(listCopy.apps)}</span>
                        <span className="font-mono">{t("sd.serviceId")}: DV-{row.id.slice(0, 8).toUpperCase()}</span>
                      </>
                    }
                    primaryAction={inactive ? (
                      <button type="button" disabled={busy === row.id} onClick={() => void setStatus(row, "ACTIVE")} className="nv-btn nv-btn-ghost panel-btn-sm">{t("ad.activate")}</button>
                    ) : undefined}
                    menu={[
                      ...(!inactive && isGift(row) ? [{ label: pick(revokeCopy.action), disabled: busy === row.id, onSelect: () => void revokeGift(row) }] : []),
                      ...(!inactive ? [{ label: t("ad.suspend"), disabled: busy === row.id, onSelect: () => void setStatus(row, "SUSPENDED") }] : []),
                      { label: t("ad.terminate"), danger: true, disabled: busy === row.id, onSelect: () => void terminate(row) },
                    ]}
                  />
                );
              })}
            </ListRows>
          );
        }}
      </AsyncSection>
    </div>
  );
}
