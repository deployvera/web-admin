import { Link, useSearchParams } from "react-router";
import { api, type ApiTicket } from "../api/client";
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
import {
  PENDING_TICKET_STATUS,
  isMcpFeedback,
  isPendingTicket,
  mcpFeedbackCopy,
  sortPendingFirst,
} from "./pending-tickets";

const badgeStatus = (status: ApiTicket["status"]) =>

export default function AdminTickets() {
  const { t, pick } = usePreferences();
    const search = new URLSearchParams();
  };
  const state = useApi(
    [onlyPending],
  );
  usePolling(() => void state.refresh(), 30_000);
  return (
      <PageHeader
        title={t("ad.tickets")}
        description={t("ad.ticketsLead")}
      />
                        <DateText value={ticket.updated_at} withTime />
      </AsyncSection>
    </div>
  );
}
