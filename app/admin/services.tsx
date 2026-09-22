import { useState } from "react";
import { adminActionIntent, api, type AdminService } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { formatPrice } from "../data/plans";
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


export default function AdminServices() {
  const { t, pick, lang } = usePreferences();
  const { ensureReauth } = useReauth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);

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

    void setStatus(row, "TERMINATED");
  };

  return (
      <PageHeader
        title={t("ad.servicesTitle")}
        description={t("ad.servicesLead")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />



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
