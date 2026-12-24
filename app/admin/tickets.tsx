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
import { isQuietTicket } from "./ticket-staleness";

const badgeStatus = (status: ApiTicket["status"]) =>
  status === "CLOSED" ? "closed" : status === "WAITING_CUSTOMER" ? "answered" : "open";

type View = "active" | "all" | "pending" | "mcp";

export default function AdminTickets() {
  const { t, pick } = usePreferences();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const view: View = params.get("source") === "mcp" ? "mcp" : params.get("status") === PENDING_TICKET_STATUS ? "pending" : params.get("status") === "all" ? "all" : "active";
  const onlyPending = view === "pending";

  const chooseView = (next: View) => {
    const search = new URLSearchParams();
    if (next === "pending") search.set("status", PENDING_TICKET_STATUS);
    if (next === "all") search.set("status", "all");
    if (next === "mcp") search.set("source", "mcp");
    setParams(search, { preventScrollReset: true });
  };

  const state = useApi(
    () => api.adminTickets(onlyPending ? PENDING_TICKET_STATUS : undefined).then((result) => result.tickets),
    [onlyPending],
  );
  usePolling(() => void state.refresh(), 30_000);

  const filters = [
    { key: "active", label: pick(listCopy.active) },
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
          // Yönetici talepleri kapatmak zorunda değil: yanıtlanıp sessiz kalanlar yalnız "Tümü"nde görünür.
          const visible = view === "active" ? scoped.filter((ticket) => !isQuietTicket(ticket) && ticket.status !== "CLOSED") : scoped;
          const rows = sortPendingFirst(visible).filter((ticket) =>
            matches(search, ticket.subject, ticket.user_name, ticket.user_email, formatTicketNumber(ticket)),
          );
          if (rows.length === 0) {
            return <EmptyState icon={<LifeBuoy size={26} />} title={visible.length === 0 ? t("ad.noTickets") : pick(listCopy.noMatch)} description="" />;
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
                    status={pending ? <StatusPill tone="warning">{pick({ tr: "Yanıt bekliyor", en: "Awaiting reply", de: "Wartet auf Antwort", fr: "En attente de réponse", zh: "待回复" })}</StatusPill> : isQuietTicket(ticket) ? <StatusPill tone="neutral">{pick(listCopy.quiet)}</StatusPill> : <StatusBadge status={badgeStatus(ticket.status)} />}
                    meta={
                      <>
                        <span className="font-mono">{formatTicketNumber(ticket)}</span>
                        <span>{ticket.user_name || t("tk.customer")}</span>
                        <span>{ticket.department}</span>
                        <DateText value={ticket.updated_at} withTime />
                        {ticket.status === "WAITING_CUSTOMER" && (
                          <span>
                            {ticket.customer_last_seen_at && ticket.customer_last_seen_at >= ticket.updated_at
                              ? pick({ tr: "Görüldü", en: "Seen", de: "Gesehen", fr: "Vu", zh: "已读" })
                              : pick({ tr: "Henüz görülmedi", en: "Not seen yet", de: "Noch nicht gesehen", fr: "Pas encore vu", zh: "尚未查看" })}
                          </span>
                        )}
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
