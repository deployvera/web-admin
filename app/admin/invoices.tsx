import { useState } from "react";
import { Receipt } from "lucide-react";
import { formatPrice } from "../data/plans";
import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { badgeStatus, money } from "../clientarea/invoices/format";


export default function AdminInvoices() {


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
