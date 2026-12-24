import { confirmAction, promptAction, notifyAction } from "../components/confirmation-dialog";
import { useState } from "react";
import { Receipt } from "lucide-react";
import { useSearchParams } from "react-router";
import { adminActionIntent, api, type AdminInvoice } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { formatPrice } from "../data/plans";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { PageHeader, AsyncSection, EmptyState, RefreshButton, StatusBadge, StatusPill, ListCard } from "../clientarea/ui";
import { ListRows, ListToolbar, listCopy, matches } from "./list-kit";
import { badgeStatus, money } from "../clientarea/invoices/format";
import { isReauthCancelled, useReauth } from "./use-reauth";

const FILTERS = [null, "UNPAID", "OVERDUE", "PAID", "REFUNDED"] as const;

function invoiceFilterFrom(value: string | null): (typeof FILTERS)[number] {
  const normalized = value?.toUpperCase();
  return FILTERS.find((item) => item === normalized) ?? null;
}

export default function AdminInvoices() {
  const { t, lang, pick } = usePreferences();
  const { ensureReauth } = useReauth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = invoiceFilterFrom(searchParams.get("status"));
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);
  const [refundRequested, setRefundRequested] = useState(false);
  const state = useApi(
    () => api.adminInvoices(filter === "OVERDUE" ? "UNPAID" : filter ?? undefined).then((r) => r.invoices),
    [filter],
  );
  usePolling(() => void state.refresh(), 30_000);

  const chooseFilter = (next: (typeof FILTERS)[number]) => {
    const params = new URLSearchParams(searchParams);
    if (next) params.set("status", next.toLowerCase());
    else params.delete("status");
    setSearchParams(params, { preventScrollReset: true });
  };

  const rows = (state.data ?? [])
    .filter((row) => filter !== "OVERDUE" || new Date(row.due_at).getTime() < Date.now())
    .filter((row) => matches(search, row.number, row.user_email, row.description));
  const formatSum = (list: AdminInvoice[]) =>
    ["TRY", "USD", "EUR"]
      .map((currency) => ({ currency, total: list.filter((row) => row.currency === currency).reduce((total, row) => total + money(row.total), 0) }))
      .filter((item) => item.total > 0)
      .map((item) => formatPrice(item.total, lang, item.currency))
      .join(" · ") || formatPrice(0, lang, "TRY");
  const liveRows = rows.filter((row) => !row.is_sandbox);
  const sandboxRows = rows.filter((row) => Boolean(row.is_sandbox));
  const sum = formatSum(liveRows);
  const sandboxSum = sandboxRows.length > 0 ? formatSum(sandboxRows) : null;

  const cancel = async (row: AdminInvoice) => {
    if (!(await confirmAction(t("ad.cancelInvoiceConfirm", { number: row.number })))) return;
    setBusy(row.id);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.invoiceCancel(row.id));
      await api.adminCancelInvoice(row.id);
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const approveTransfer = async (row: AdminInvoice) => {
    const transferDescription = (await promptAction(t("ad.transferDescriptionPrompt", { number: row.number })))?.trim();
    if (!transferDescription || transferDescription !== row.number) {
      if (transferDescription) (await notifyAction(t("ad.transferDescriptionMismatch", { number: row.number })));
      return;
    }
    const reference = (await promptAction(t("ad.transferReferencePrompt", { number: row.number })))?.trim();
    if (!reference) return;
    if (!(await confirmAction(t("ad.approveTransferConfirm", { number: row.number })))) return;
    setBusy(row.id);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.invoiceApproveTransfer(row.id));
      await api.adminApproveTransfer(row.id, reference, transferDescription);
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const markUnpaid = async (row: AdminInvoice) => {
    const reason = (await promptAction(pick({ tr: "Yanlış havale onayını geri alma nedeni (en az 3 karakter):", en: "Reason for reversing the bank transfer confirmation (at least 3 characters):", de: "Grund für die Rücknahme der Überweisungsbestätigung (mindestens 3 Zeichen):", fr: "Motif d’annulation de la confirmation du virement (3 caractères minimum) :", zh: "撤销银行转账确认的原因（至少3个字符）：" })))?.trim();
    if (!reason || reason.length < 3) return;
    if (!(await confirmAction(pick({ tr: "Fatura ödenmedi olacak. Vadesi geçmiş hizmet durdurulur; ilk sipariş yeniden ödeme bekler. Devam edilsin mi?", en: "Mark this invoice unpaid? Overdue services will stop; initial orders will await payment again.", de: "Rechnung als unbezahlt markieren? Überfällige Dienste werden gestoppt; Erstbestellungen warten erneut auf Zahlung.", fr: "Marquer cette facture impayée ? Les services en retard seront arrêtés ; les nouvelles commandes attendront de nouveau le paiement.", zh: "将此发票标记为未付款？逾期服务将停止，新订单将再次等待付款。" })))) return;
    setBusy(row.id); setError(null);
    try {
      await ensureReauth(adminActionIntent.invoiceMarkUnpaid(row.id));
      await api.adminMarkInvoiceUnpaid(row.id, reason);
      await state.reload();
    } catch (caught) {
      if (!isReauthCancelled(caught)) setError(apiMessage(caught));
    } finally { setBusy(null); }
  };

  const refund = async (row: AdminInvoice) => {
    // Para geri veriliyor: yanlışlıkla tıklanması en pahalıya patlayacak
    // işlem, ikinci bir onay burada yerinde.
    if (!(await confirmAction(t("ad.refundInvoiceConfirm", { number: row.number })))) return;
    setBusy(row.id);
    setError(null);
    setRefundRequested(false);
    try {
      await ensureReauth(adminActionIntent.invoiceRefund(row.id));
      const result = await api.adminRefundInvoice(row.id);
      if (result.status === "Refund requested") setRefundRequested(true);
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const filterItems = FILTERS.map((value) => ({
    key: value ?? "all",
    label: value === "OVERDUE" ? t("ad.overdue") : value ? t(`st.${badgeStatus(value)}` as "st.paid") : t("ad.all"),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("ad.invoices")}
        description={t("ad.invoicesLead")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />

      <ListToolbar
        search={search}
        onSearch={setSearch}
        placeholder={pick(listCopy.searchInvoices)}
        filters={filterItems}
        active={filter ?? "all"}
        onFilter={(key) => chooseFilter(key === "all" ? null : (key as (typeof FILTERS)[number]))}
      />
      {/* Listelenen kayıtların toplamı: seçilen süzgece göre değişir. */}
      <p className="text-sm text-panel-muted">
        {t("ad.listedTotal")}{" "}
        <span className="font-medium text-fg">{sum}</span>
        {sandboxSum && (
          <span className="ml-2 text-xs text-amber-400">
            ({pick({ tr: "Sandbox test hariç:", en: "Excl. sandbox:", de: "Ohne Sandbox:", fr: "Hors sandbox :", zh: "不含沙盒：" })} {sandboxSum})
          </span>
        )}
      </p>

      {error && <p className="text-sm text-danger">{t(error.key, error.vars)}</p>}
      {refundRequested && <p className="text-sm text-fg-muted" role="status">{t("ad.refundRequested")}</p>}

      <AsyncSection
        state={state}
        empty={{
          when: (list: AdminInvoice[]) => list.length === 0,
          render: <EmptyState icon={<Receipt size={26} />} title={t("ad.noInvoices")} description="" />,
        }}
      >
        {() => rows.length === 0 ? (
          <EmptyState icon={<Receipt size={26} />} title={search ? pick(listCopy.noMatch) : t("ad.noInvoices")} description="" />
        ) : (
          <ListRows>
            {rows.map((row) => (
              <ListCard
                key={row.id}
                title={<span className="font-mono">{row.number}</span>}
                icon={<Receipt size={18} />}
                status={
                  <>
                    <StatusBadge status={badgeStatus(row.status)} />
                    {row.is_sandbox && <StatusPill tone="warning">Sandbox</StatusPill>}
                  </>
                }
                meta={
                  <>
                    <span className="font-medium text-fg">{formatPrice(money(row.total), lang, row.currency)}</span>
                    <span>{row.user_email}</span>
                    {row.description && <span>{row.description}</span>}
                    {row.status === "PAID" && row.paid_at ? <span>{t("iv.paidAt")}: <DateText value={row.paid_at} /></span> : <span>{pick(listCopy.due)}: <DateText value={row.due_at} /></span>}
                  </>
                }
                primaryAction={row.status === "UNPAID" ? (
                  <button type="button" disabled={busy === row.id} onClick={() => void approveTransfer(row)} className="nv-btn nv-btn-ghost panel-btn-sm whitespace-nowrap">{pick(listCopy.markPaid)}</button>
                ) : undefined}
                menu={
                  row.status === "UNPAID"
                    ? [{ label: t("ad.cancelInvoice"), danger: true, disabled: busy === row.id, onSelect: () => void cancel(row) }]
                    : row.status === "PAID"
                      ? [
                          { label: pick(listCopy.markUnpaid), disabled: busy === row.id, onSelect: () => void markUnpaid(row) },
                          { label: t("ad.refundInvoice"), danger: true, disabled: busy === row.id, onSelect: () => void refund(row) },
                        ]
                      : []
                }
              />
            ))}
          </ListRows>
        )}
      </AsyncSection>
    </div>
  );
}
