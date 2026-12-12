import { useApi, usePolling } from "../api/use-api";
import { formatPrice } from "../data/plans";
import { usePreferences } from "../i18n/context";
import { formatRelative } from "../i18n/datetime";
import { internalMode } from "../lib/internal-mode";
import { usePendingAbuse } from "./pending-abuse";
import { oldestPendingAt, PENDING_TICKET_STATUS, usePendingTickets } from "./pending-tickets";

/** bigint ve NUMERIC alanlar API'de metin döner. */
const num = (value: string | null | undefined) => Number(value ?? 0) || 0;

const copy = {
  failed: { tr: "Başarısız dağıtım", en: "Failed deployments", de: "Fehlgeschlagene Deployments", fr: "Déploiements en échec", zh: "失败的部署" },
};


  return (
    </Card>
  );
}

export default function AdminOverview() {
  const { t, lang, pick } = usePreferences();
  const state = useApi(() => api.adminOverview(), []);
  const tickets = usePendingTickets();
  const abuse = usePendingAbuse();

  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("ad.overview")}
        description=""
      />

      <AsyncSection state={state}>
        {({ counts: c, fx }: { counts: AdminCounts; fx?: AdminOverviewFx | null }) => {

          return (
                <StatCard
                />

          );
        }}
      </AsyncSection>
    </div>
  );
}
