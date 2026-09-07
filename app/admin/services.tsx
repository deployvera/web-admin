import { useState } from "react";
import { Server } from "lucide-react";
import { formatPrice } from "../data/plans";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";

/** Hizmet durumları büyük harf; rozetin anahtarları küçük harf. */
const BADGE: Record<string, string> = {
  ACTIVE: "active",
  PENDING: "pending",
  PROVISIONING: "pending",
  SUSPENDED: "suspended",
  CANCELLED: "closed",
  TERMINATED: "closed",
};

const FILTERS = [null, "ACTIVE", "PENDING", "SUSPENDED", "CANCELLED"] as const;

export default function AdminServices() {
  const { t, pick, lang } = usePreferences();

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
