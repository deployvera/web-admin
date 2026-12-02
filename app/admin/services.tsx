import { confirmAction } from "../components/confirmation-dialog";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { adminActionIntent, api, type AdminService } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { formatPrice } from "../data/plans";
import { internalMode } from "../lib/internal-mode";

import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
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

export default function AdminServices() {
  const { t, pick, lang } = usePreferences();
  const { ensureReauth } = useReauth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = serviceFilterFrom(searchParams.get("status"));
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

  const terminate = async (row: AdminService) => {
    if (!(await confirmAction(t("ad.terminateConfirm")))) return;
    void setStatus(row, "TERMINATED");
  };

  return (
      <PageHeader
        title={t("ad.servicesTitle")}
        description={t("ad.servicesLead")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />


      {error && <p className="text-sm text-danger">{t(error.key, error.vars)}</p>}

      <AsyncSection
        state={state}
        empty={{
          when: (rows: AdminService[]) => rows.length === 0,
          render: <EmptyState icon={<Server size={26} />} title={t("ad.noServices")} description="" />,
        }}
      >
                        <StatusBadge status={BADGE[row.status] ?? "closed"} />
      </AsyncSection>
    </div>
  );
}
