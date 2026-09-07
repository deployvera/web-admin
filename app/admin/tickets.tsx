import { usePreferences } from "../i18n/context";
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
