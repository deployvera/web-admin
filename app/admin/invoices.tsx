import { useState } from "react";
import { adminActionIntent, api, type AdminInvoice } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { formatPrice } from "../data/plans";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { badgeStatus, money } from "../clientarea/invoices/format";
import { isReauthCancelled, useReauth } from "./use-reauth";


export default function AdminInvoices() {
  const { ensureReauth } = useReauth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);


  const cancel = async (row: AdminInvoice) => {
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
    if (!transferDescription || transferDescription !== row.number) {
      return;
    }
    if (!reference) return;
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

  const refund = async (row: AdminInvoice) => {
    // Para geri veriliyor: yanlışlıkla tıklanması en pahalıya patlayacak
    // işlem, ikinci bir onay burada yerinde.
    setBusy(row.id);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.invoiceRefund(row.id));
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  return (
      <PageHeader
        title={t("ad.invoices")}
        description={t("ad.invoicesLead")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />



      <AsyncSection
        state={state}
        empty={{
          when: (list: AdminInvoice[]) => list.length === 0,
          render: <EmptyState icon={<Receipt size={26} />} title={t("ad.noInvoices")} description="" />,
        }}
      >
        )}
      </AsyncSection>
    </div>
  );
}
