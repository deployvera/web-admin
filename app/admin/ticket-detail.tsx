import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, Send } from "lucide-react";
import { api, type ApiTicket, type ApiTicketAttachment, type TicketStatus } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { useApi } from "../api/use-api";
import { usePreferences } from "../i18n/context";
import { formatTicketNumber } from "../lib/ticket-number";
import { DateText } from "../components/datetime";
import { Card, StatusBadge, AsyncSection } from "../clientarea/ui";
import { AttachmentList } from "../clientarea/support/ticket-attachments";

const badgeStatus = (status: ApiTicket["status"]) =>
  status === "CLOSED"
    ? "closed"
    : status === "WAITING_CUSTOMER"
      ? "answered"
      : "open";

export default function AdminTicketDetail() {
  const { t, pick } = usePreferences();
  const { id = "" } = useParams();
  const state = useApi(
    () => api.adminTicket(id).then((result) => result.ticket),
    [id],
  );
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);
  const download = (attachment: ApiTicketAttachment) =>
    api.downloadAdminTicketAttachment(id, attachment.id);
  const reply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    setBusy(true);
    setError(null);
    try {
      state.setData((await api.adminReplyTicket(id, draft.trim())).ticket);
      setDraft("");
    } catch (caught) {
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };
  const setStatus = async (status: TicketStatus) => {
    setBusy(true);
    setError(null);
    try {
      state.setData((await api.adminSetTicketStatus(id, status)).ticket);
    } catch (caught) {
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <Link
        to="/tiramisu/tickets"
        className="inline-flex items-center gap-1.5 text-sm text-panel-muted hover:text-fg"
      >
        <ArrowLeft size={15} />
        {t("ad.tickets")}
      </Link>
      <AsyncSection state={state}>
        {(ticket) => (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl text-fg sm:text-3xl">
                    {ticket.subject}
                  </h1>
                  <StatusBadge status={badgeStatus(ticket.status)} />
                </div>
                <p className="mt-2 text-sm text-panel-muted">
                  {formatTicketNumber(ticket)} ·{" "}
                  {ticket.user_name || t("tk.customer")} · {ticket.department}{" "}
                  · {ticket.priority}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void setStatus(
                    ticket.status === "CLOSED" ? "WAITING_SUPPORT" : "CLOSED",
                  )
                }
                className="adm-btn"
              >
                {ticket.status === "CLOSED" ? t("tk.reopen") : t("tk.close")}
              </button>
            </div>
            <div className="mt-8 space-y-3">
              {ticket.messages?.map((message) => {
                const support = message.sender_role === "SUPPORT";
                return (
                  <div
                    key={message.id}
                    className={`flex gap-3 ${support ? "flex-row-reverse" : ""}`}
                  >
                    <div
                      className={`max-w-[min(100%,650px)] ${support ? "text-right" : ""}`}
                    >
                      <p className="text-xs text-panel-muted">
                        {message.author_name} ·{" "}
                        <DateText value={message.created_at} withTime />
                      </p>
                      <div
                        className={`mt-1.5 inline-block whitespace-pre-wrap rounded-2xl border p-4 text-left text-sm leading-relaxed ${support ? "border-accent/25 bg-accent/[0.07]" : "border-panel-border bg-panel-card"}`}
                      >
                        {message.body}
                      </div>
                      <AttachmentList
                        attachments={message.attachments}
                        onDownload={download}
                      />
                      {support && (
                        <p className="mt-1 text-[11px] text-panel-muted">
                          {ticket.customer_last_seen_at && ticket.customer_last_seen_at >= message.created_at ? (
                            <>
                              {pick({ tr: "Görüldü", en: "Seen", de: "Gesehen", fr: "Vu", zh: "已读" })} ·{" "}
                              <DateText value={ticket.customer_last_seen_at} withTime />
                            </>
                          ) : (
                            pick({ tr: "Henüz görülmedi", en: "Not seen yet", de: "Noch nicht gesehen", fr: "Pas encore vu", zh: "尚未查看" })
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {ticket.status !== "CLOSED" && (
              <Card className="mt-8 p-5">
                <form onSubmit={(event) => void reply(event)}>
                  <label className="mb-2 block text-sm font-medium text-fg">
                    {t("tk.reply")}
                  </label>
                  <textarea
                    maxLength={10000}
                    rows={5}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    className="w-full resize-y rounded-xl border border-panel-border bg-panel-bg px-4 py-3 text-sm text-fg outline-none focus:border-accent/70"
                  />
                  {error && (
                    <p className="mt-2 text-xs text-danger">
                      {t(error.key, error.vars)}
                    </p>
                  )}
                  <div className="mt-3 flex justify-end">
                    <button
                      disabled={busy || !draft.trim()}
                      className="nv-btn nv-btn-primary"
                    >
                      <Send size={15} />
                      {busy ? t("auth.pending") : t("tk.send")}
                    </button>
                  </div>
                </form>
              </Card>
            )}
            {ticket.status === "CLOSED" && error && (
              <p className="text-xs text-danger">{t(error.key, error.vars)}</p>
            )}
          </>
        )}
      </AsyncSection>
    </div>
  );
}
