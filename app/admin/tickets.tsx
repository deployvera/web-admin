import { useApi, usePolling } from "../api/use-api";
import { usePreferences } from "../i18n/context";
import { formatTicketNumber } from "../lib/ticket-number";
import { DateText } from "../components/datetime";
import {
  PageHeader,
  StatusBadge,
  AsyncSection,
  RefreshButton,
} from "../clientarea/ui";

const badgeStatus = (status: ApiTicket["status"]) =>

export default function AdminTickets() {
  const state = useApi(
  );
  usePolling(() => void state.refresh(), 30_000);
  return (
      <PageHeader
        title={t("ad.tickets")}
        description={t("ad.ticketsLead")}
      />
                    key={ticket.id}
                      </Link>
      </AsyncSection>
    </div>
  );
}
