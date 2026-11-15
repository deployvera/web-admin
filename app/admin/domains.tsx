import { useState } from "react";
import { adminActionIntent, api, type AdminDomainPrice, type AdminDomainRegistration } from "../api/client";
import { useApi } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { ApiErrorText } from "../api/error-text";
import { billingCurrency, type BillingCurrency } from "../data/currency";
import { formatPrice } from "../data/plans";
import { confirmAction } from "../components/confirmation-dialog";
import { formatDate } from "../i18n/datetime";
import { usePreferences } from "../i18n/context";
import { AsyncSection, Card, PageHeader, RefreshButton } from "../clientarea/ui";
import { isReauthCancelled, useReauth } from "./use-reauth";

const inputClass =
  "w-full rounded-lg border border-panel-border bg-panel-bg px-2.5 py-1.5 text-sm text-fg outline-none transition-colors focus:border-accent/60";
const headClass = "px-4 py-3.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted";

const STATUS_PILL: Record<string, string> = {
  ACTIVE: "adm-pill-ok",
  PENDING_PAYMENT: "adm-pill-warn",
  REGISTERING: "adm-pill-info",
  FAILED: "adm-pill-bad",
  CANCELLED: "adm-pill-neutral",
  EXPIRED: "adm-pill-neutral",
};

type Draft = { tld: string; currency: BillingCurrency; registerPrice: string; renewPrice: string; active: boolean };
const emptyDraft: Draft = { tld: "", currency: "TRY", registerPrice: "", renewPrice: "", active: true };
const toDraft = (price: AdminDomainPrice): Draft => ({
  tld: price.tld,
  currency: billingCurrency(price.currency),
  registerPrice: String(price.registerPrice),
  renewPrice: String(price.renewPrice),
  active: price.active,
});
const validNumber = (value: string) => value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;
const cleanTld = (value: string) => value.trim().toLowerCase().replace(/^\./, "");

function PriceFields({ draft, onChange, lockKey }: { draft: Draft; onChange: (next: Draft) => void; lockKey: boolean }) {
  const { t } = usePreferences();
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => onChange({ ...draft, [key]: value });
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      <label className="text-xs text-panel-muted">
        {t("adm.domains.colTld")}
        <input value={draft.tld} disabled={lockKey} onChange={(e) => set("tld", e.currentTarget.value)} placeholder={t("adm.domains.tldPlaceholder")} autoCapitalize="none" className={`${inputClass} mt-1 font-mono disabled:opacity-60`} />
      </label>
      <label className="text-xs text-panel-muted">
        {t("adm.domains.colCurrency")}
        <select value={draft.currency} disabled={lockKey} onChange={(e) => set("currency", e.currentTarget.value as BillingCurrency)} className={`${inputClass} mt-1 disabled:opacity-60`}>
          <option value="TRY">TRY</option>
          <option value="USD">USD</option>
          <option value="EUR">EUR</option>
        </select>
      </label>
      <label className="text-xs text-panel-muted">
        {t("adm.domains.colRegister")}
        <input type="number" min={0} step="0.01" value={draft.registerPrice} onChange={(e) => set("registerPrice", e.currentTarget.value)} className={`${inputClass} mt-1`} />
      </label>
      <label className="text-xs text-panel-muted">
        {t("adm.domains.colRenew")}
        <input type="number" min={0} step="0.01" value={draft.renewPrice} onChange={(e) => set("renewPrice", e.currentTarget.value)} className={`${inputClass} mt-1`} />
      </label>
      <label className="flex items-end gap-2 pb-1.5 text-xs text-panel-muted">
        <input type="checkbox" checked={draft.active} onChange={(e) => set("active", e.currentTarget.checked)} className="size-4 rounded border-panel-border" />
        {t("adm.domains.colActive")}
      </label>
    </div>
  );
}

function PriceEditor({
  initial,
  lockKey,
  onSaved,
  onCancel,
  submitLabel,
}: {
  initial: Draft;
  lockKey: boolean;
  onSaved: () => void;
  onCancel?: () => void;
  submitLabel: string;
}) {
  const { t } = usePreferences();
  const { ensureReauth } = useReauth();
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);
  const [invalid, setInvalid] = useState(false);

  const save = async () => {
    const tld = cleanTld(draft.tld);
    if (!tld || !validNumber(draft.registerPrice) || !validNumber(draft.renewPrice)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setBusy(true);
    setError(null);
    try {
      // Fiyat değişikliği müşteriye yansıyan bir işlem; plan fiyatlarındaki gibi yeniden onay ister.
      await ensureReauth(adminActionIntent.domainPrice(tld));
      await api.setAdminDomainPrice(tld, {
        currency: draft.currency,
        registerPrice: Number(draft.registerPrice),
        renewPrice: Number(draft.renewPrice),
        active: draft.active,
      });
      if (!lockKey) setDraft(emptyDraft);
      onSaved();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <PriceFields draft={draft} onChange={setDraft} lockKey={lockKey} />
      {invalid && <p role="alert" className="text-xs text-danger">{t("adm.domains.priceInvalid")}</p>}
      {error && <p role="alert" className="text-xs text-danger"><ApiErrorText error={error} /></p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="nv-btn nv-btn-primary">{busy ? t("auth.pending") : submitLabel}</button>
        {onCancel && <button type="button" disabled={busy} onClick={onCancel} className="nv-btn nv-btn-ghost">{t("ad.cancel")}</button>}
      </div>
    </form>
  );
}

function PriceRow({ price, showCost, onSaved }: { price: AdminDomainPrice; showCost: boolean; onSaved: () => void }) {
  const { t, lang } = usePreferences();
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <tr className="border-b border-panel-border bg-panel-hover/30 last:border-0">
        <td colSpan={showCost ? 7 : 6} className="px-4 py-4">
          <PriceEditor
            initial={toDraft(price)}
            lockKey
            submitLabel={t("ad.save")}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              onSaved();
            }}
          />
        </td>
      </tr>
    );
  }
  return (
    <tr className="border-b border-panel-border last:border-0 hover:bg-panel-hover/40">
      <th scope="row" className="px-4 py-3.5 text-left font-mono text-sm font-normal text-fg">.{price.tld}</th>
      <td className="px-4 py-3.5 text-xs text-panel-muted">{price.currency}</td>
      <td className="px-4 py-3.5 text-sm tabular-nums text-fg">{formatPrice(Number(price.registerPrice) || 0, lang, price.currency)}</td>
      <td className="px-4 py-3.5 text-sm tabular-nums text-fg">{formatPrice(Number(price.renewPrice) || 0, lang, price.currency)}</td>
      {showCost && (
        <td className="px-4 py-3.5 text-sm tabular-nums text-panel-muted">
          {price.registrarCost == null ? "—" : formatPrice(Number(price.registrarCost), lang, price.registrarCostCurrency ?? price.currency)}
        </td>
      )}
      <td className="px-4 py-3.5">
        <span className={`adm-pill ${price.active ? "adm-pill-ok" : "adm-pill-neutral"}`}>{price.active ? t("ad.planActive") : t("ad.planInactive")}</span>
      </td>
      <td className="px-4 py-3.5 text-right">
        <button type="button" onClick={() => setEditing(true)} className="adm-btn">{t("adm.domains.edit")}</button>
      </td>
    </tr>
  );
}

function RegistrationRow({ registration, onRetried }: { registration: AdminDomainRegistration; onRetried: (message: string) => void }) {
  const { t, lang } = usePreferences();
  const { ensureReauth } = useReauth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  const retry = async () => {
    if (!(await confirmAction(t("adm.domains.retryConfirm", { domain: registration.domain })))) return;
    setBusy(true);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.domainRetry(registration.id));
      await api.retryAdminDomainRegistration(registration.id);
      onRetried(t("adm.domains.retryDone", { domain: registration.domain }));
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr className="border-b border-panel-border align-top last:border-0 hover:bg-panel-hover/40">
      <th scope="row" className="px-4 py-3.5 text-left font-normal">
        <span className="block break-all font-mono text-sm text-fg">{registration.domain}</span>
        <span className="block text-[11px] text-panel-muted">{formatDate(registration.createdAt, lang)}</span>
      </th>
      <td className="px-4 py-3.5 text-xs text-panel-muted break-all">{registration.userEmail ?? registration.userId ?? "—"}</td>
      <td className="px-4 py-3.5">
        <span className={`adm-pill ${STATUS_PILL[registration.status] ?? "adm-pill-neutral"}`}>
          {t(`dm.status.${registration.status}` as "dm.status.ACTIVE")}
        </span>
        {registration.failureCode && <code className="mt-1.5 block break-all text-[11px] text-danger">{registration.failureCode}</code>}
      </td>
      <td className="px-4 py-3.5 text-xs text-panel-muted">
        {t("dm.years", { count: registration.years })}
        <span className="block tabular-nums">{formatPrice(Number(registration.total) || 0, lang, registration.currency)}</span>
      </td>
      <td className="px-4 py-3.5 text-xs tabular-nums text-panel-muted">{registration.attempts ?? "—"}</td>
      <td className="px-4 py-3.5 text-right">
        {registration.status === "FAILED" && (
          <button type="button" disabled={busy} onClick={() => void retry()} className="adm-btn">
            {busy ? t("adm.domains.retrying") : t("adm.domains.retry")}
          </button>
        )}
        {error && <p role="alert" className="mt-1.5 text-left text-xs text-danger"><ApiErrorText error={error} /></p>}
      </td>
    </tr>
  );
}

export default function AdminDomains() {
  const { t } = usePreferences();
  const prices = useApi(() => api.adminDomainPrices().then((result) => result.prices), []);
  const registrations = useApi(() => api.adminDomainRegistrations().then((result) => result.registrations), []);
  const [notice, setNotice] = useState<string | null>(null);
  const showCost = (prices.data ?? []).some((price) => price.registrarCost != null);

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("adm.domains.title")}
        description={t("adm.domains.lead")}
        action={<RefreshButton onRefresh={async () => { await Promise.all([prices.reload(), registrations.reload()]); }} />}
      />
      {notice && <p role="status" className="text-sm text-success">{notice}</p>}

      <section aria-labelledby="adm-dm-prices" className="space-y-3">
        <h2 id="adm-dm-prices" className="text-base font-medium text-fg">{t("adm.domains.pricesTitle")}</h2>
        <AsyncSection state={prices}>
          {(rows: AdminDomainPrice[]) => (
            <>
              <Card className="overflow-x-auto">
                {rows.length === 0 ? (
                  <p className="p-6 text-sm text-panel-muted">{t("adm.domains.noPrices")}</p>
                ) : (
                  <table className="w-full min-w-[640px]">
                    <caption className="sr-only">{t("adm.domains.pricesTitle")}</caption>
                    <thead>
                      <tr className="border-b border-panel-border">
                        {[
                          "adm.domains.colTld",
                          "adm.domains.colCurrency",
                          "adm.domains.colRegister",
                          "adm.domains.colRenew",
                          ...(showCost ? ["adm.domains.colCost"] : []),
                          "adm.domains.colActive",
                          "",
                        ].map((key, index) => (
                          <th key={key || `spacer-${index}`} scope="col" className={headClass}>
                            {key ? t(key as "adm.domains.colTld") : <span className="sr-only">{t("adm.domains.edit")}</span>}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((price) => (
                        <PriceRow
                          key={`${price.tld}-${price.currency}`}
                          price={price}
                          showCost={showCost}
                          onSaved={() => {
                            setNotice(t("adm.domains.priceSaved"));
                            void prices.reload();
                          }}
                        />
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>
              {showCost && <p className="text-xs text-panel-muted">{t("adm.domains.costNote")}</p>}
              <Card className="space-y-3 p-5">
                <h3 className="text-sm font-medium text-fg">{t("adm.domains.addTld")}</h3>
                <PriceEditor
                  initial={emptyDraft}
                  lockKey={false}
                  submitLabel={t("adm.domains.addTld")}
                  onSaved={() => {
                    setNotice(t("adm.domains.priceSaved"));
                    void prices.reload();
                  }}
                />
              </Card>
            </>
          )}
        </AsyncSection>
      </section>

      <section aria-labelledby="adm-dm-regs" className="space-y-3">
        <h2 id="adm-dm-regs" className="text-base font-medium text-fg">{t("adm.domains.registrationsTitle")}</h2>
        <AsyncSection state={registrations}>
          {(rows: AdminDomainRegistration[]) =>
            rows.length === 0 ? (
              <Card className="p-6 text-sm text-panel-muted">{t("adm.domains.noRegistrations")}</Card>
            ) : (
              <Card className="overflow-x-auto">
                <table className="w-full min-w-[720px]">
                  <caption className="sr-only">{t("adm.domains.registrationsTitle")}</caption>
                  <thead>
                    <tr className="border-b border-panel-border">
                      {["adm.domains.colDomain", "adm.domains.colUser", "adm.domains.colStatus", "adm.domains.colTerm", "adm.domains.colAttempts", ""].map((key, index) => (
                        <th key={key || `spacer-${index}`} scope="col" className={headClass}>
                          {key ? t(key as "adm.domains.colDomain") : <span className="sr-only">{t("adm.domains.retry")}</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((registration) => (
                      <RegistrationRow
                        key={registration.id}
                        registration={registration}
                        onRetried={(message) => {
                          setNotice(message);
                          void registrations.reload();
                        }}
                      />
                    ))}
                  </tbody>
                </table>
              </Card>
            )
          }
        </AsyncSection>
      </section>
    </div>
  );
}
