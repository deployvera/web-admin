import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { LifeBuoy } from "lucide-react";
import { api, type ApiTicket } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { usePreferences } from "../i18n/context";
import { formatTicketNumber } from "../lib/ticket-number";
import { DateText } from "../components/datetime";
import {
  PageHeader,
  StatusBadge,
  StatusPill,
  AsyncSection,
  EmptyState,
  RefreshButton,
  ListCard,
} from "../clientarea/ui";
import {
  PENDING_TICKET_STATUS,
  isMcpFeedback,
  isPendingTicket,
  mcpFeedbackCopy,
  sortPendingFirst,
} from "./pending-tickets";
import { ListRows, ListToolbar, listCopy, matches } from "./list-kit";

const badgeStatus = (status: ApiTicket["status"]) =>
  status === "CLOSED" ? "closed" : status === "WAITING_CUSTOMER" ? "answered" : "open";


export default function AdminTickets() {
  const { t, pick } = usePreferences();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const onlyPending = view === "pending";

  const chooseView = (next: View) => {
    const search = new URLSearchParams();
    if (next === "pending") search.set("status", PENDING_TICKET_STATUS);
    if (next === "mcp") search.set("source", "mcp");
    setParams(search, { preventScrollReset: true });
  };

  const state = useApi(
    () => api.adminTickets(onlyPending ? PENDING_TICKET_STATUS : undefined).then((result) => result.tickets),
    [onlyPending],
  );
  usePolling(() => void state.refresh(), 30_000);

  const filters = [
    { key: "all", label: t("ad.all") },
    { key: "pending", label: pick(listCopy.pending) },
    { key: "mcp", label: pick(listCopy.mcp) },
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("ad.tickets")}
        description={t("ad.ticketsLead")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />
      <ListToolbar search={search} onSearch={setSearch} placeholder={pick(listCopy.searchTickets)} filters={filters} active={view} onFilter={chooseView} />
      <AsyncSection state={state}>
        {(tickets) => {
          const scoped = view === "mcp" ? tickets.filter(isMcpFeedback) : tickets;
            matches(search, ticket.subject, ticket.user_name, ticket.user_email, formatTicketNumber(ticket)),
          );
          if (rows.length === 0) {
          }
          return (
            <ListRows>
              {rows.map((ticket, index) => {
                const pending = isPendingTicket(ticket);
                const href = `/tiramisu/tickets/${ticket.id}`;
                return (
                  <ListCard
                    key={ticket.id}
                    title={ticket.subject}
                    href={href}
                    icon={<LifeBuoy size={18} />}
                    meta={
                      <>
                        <span className="font-mono">{formatTicketNumber(ticket)}</span>
                        <span>{ticket.user_name || t("tk.customer")}</span>
                        <span>{ticket.department}</span>
                        <DateText value={ticket.updated_at} withTime />
                        {isMcpFeedback(ticket) && (
                          <span>
                            {pick(mcpFeedbackCopy.tag)}
                            {ticket.feedback_kind ? ` · ${pick(mcpFeedbackCopy.kinds[ticket.feedback_kind])}` : ""}
                            {ticket.feedback_severity ? ` · ${pick(mcpFeedbackCopy.severities[ticket.feedback_severity])}` : ""}
                          </span>
                        )}
                      </>
                    }
                    primaryAction={
                      <Link to={href} className={`nv-btn panel-btn-sm ${pending && index === 0 ? "nv-btn-primary" : "nv-btn-ghost"}`}>
                        {pick(pending ? listCopy.reply : listCopy.open)}
                      </Link>
                    }
                    menu={[{ label: `${t("ad.customer")}: ${ticket.user_name || ticket.user_email || ""}`.trim(), href: `/tiramisu/users/${ticket.user_id}` }]}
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
