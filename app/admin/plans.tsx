import { useState } from "react";
import { adminActionIntent, api, type AdminPlan, type PlanUpdateInput } from "../api/client";
import { useApi } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { formatPrice } from "../data/plans";
import { usePreferences } from "../i18n/context";
import { Card, PageHeader, AsyncSection, RefreshButton } from "../clientarea/ui";
import { isReauthCancelled, useReauth } from "./use-reauth";

const inputClass =
  "w-full rounded-lg border border-panel-border bg-panel-bg px-2.5 py-1.5 text-sm text-fg outline-none transition-colors focus:border-accent/60";

type Draft = {
  monthlyPrice: string;
  yearlyPrice: string;
  monthlyPriceEur: string;
  yearlyPriceEur: string;
  monthlyPriceUsd: string;
  yearlyPriceUsd: string;
  active: boolean;
  cpuLimit: string;
  memoryMb: string;
  diskGb: string;
  appQuota: string;
};

const toDraft = (plan: AdminPlan): Draft => ({
  monthlyPrice: plan.monthly_price,
  yearlyPrice: plan.yearly_price,
  monthlyPriceEur: plan.monthly_price_eur ?? "",
  yearlyPriceEur: plan.yearly_price_eur ?? "",
  monthlyPriceUsd: plan.monthly_price_usd ?? "",
  yearlyPriceUsd: plan.yearly_price_usd ?? "",
  active: plan.active,
  cpuLimit: plan.cpu_limit ?? "",
  memoryMb: plan.memory_mb?.toString() ?? "",
  diskGb: plan.disk_gb?.toString() ?? "",
  appQuota: plan.app_quota.toString(),
});

function PlanRow({
  plan,
  onSaved,
}: {
  plan: AdminPlan;
  onSaved: (plan: AdminPlan) => void;
}) {
  const { t, pick, lang } = usePreferences();
  const { ensureReauth } = useReauth();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => toDraft(plan));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      // Fiyat/limit gibi geri dönüşü zor bir değişiklikten önce şifre +
      // TOTP tekrar isteniyor; geçerli bir onay varsa anında geçer.
      await ensureReauth(adminActionIntent.planUpdate(plan.id));

      const input: PlanUpdateInput = {
        monthlyPrice: Number(draft.monthlyPrice),
        yearlyPrice: Number(draft.yearlyPrice),
        monthlyPriceEur: draft.monthlyPriceEur === "" ? null : Number(draft.monthlyPriceEur),
        yearlyPriceEur: draft.yearlyPriceEur === "" ? null : Number(draft.yearlyPriceEur),
        monthlyPriceUsd: Number(draft.monthlyPriceUsd),
        yearlyPriceUsd: Number(draft.yearlyPriceUsd),
        active: draft.active,
        cpuLimit: draft.cpuLimit ? Number(draft.cpuLimit) : null,
        memoryMb: draft.memoryMb ? Number(draft.memoryMb) : null,
        diskGb: draft.diskGb ? Number(draft.diskGb) : null,
        appQuota: draft.appQuota ? Number(draft.appQuota) : null,
      };
      const { plan: updated } = await api.adminUpdatePlan(plan.id, input);
      onSaved(updated);
      setEditing(false);
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  if (!editing) {
    return (
      <tr className="border-b border-panel-border last:border-0 hover:bg-panel-hover/40">
        <th scope="row" className="px-4 py-3.5 text-left font-normal">
          <span className="block text-sm text-fg">{pick(plan.name)}</span>
          <span className="block font-mono text-xs text-panel-muted">{plan.id}</span>
        </th>
        <td className="px-4 py-3.5 text-xs text-panel-muted">{plan.category}</td>
        <td className="px-4 py-3.5 text-sm text-fg">
          {formatPrice(Number(plan.monthly_price) || 0, lang, "TRY")}
        </td>
        <td className="px-4 py-3.5 text-sm text-fg">
          {formatPrice(Number(plan.yearly_price) || 0, lang, "TRY")}
        </td>
        <td className="px-4 py-3.5 text-sm text-fg">
          {plan.monthly_price_usd == null ? "—" : formatPrice(Number(plan.monthly_price_usd), lang, "USD")}
        </td>
        <td className="px-4 py-3.5 text-sm text-fg">
          {plan.yearly_price_usd == null ? "—" : formatPrice(Number(plan.yearly_price_usd), lang, "USD")}
        </td>
        <td className="px-4 py-3.5 text-sm text-fg">{plan.monthly_price_eur == null ? "—" : formatPrice(Number(plan.monthly_price_eur),lang,"EUR")}</td>
        <td className="px-4 py-3.5 text-sm text-fg">{plan.yearly_price_eur == null ? "—" : formatPrice(Number(plan.yearly_price_eur),lang,"EUR")}</td>
        <td className="px-4 py-3.5 text-xs text-panel-muted">
          {`${plan.cpu_limit ?? "—"} vCPU · ${plan.memory_mb ?? "—"} MB · ${plan.disk_gb ?? "—"} GB`}
        </td>
        <td className="px-4 py-3.5 text-xs text-panel-muted">{plan.app_quota}</td>
        <td className="px-4 py-3.5">
          <span
            className={`adm-pill ${plan.active ? "adm-pill-ok" : "adm-pill-neutral"}`}
          >
            {plan.active ? t("ad.planActive") : t("ad.planInactive")}
          </span>
        </td>
        <td className="px-4 py-3.5 text-right">
          <button
            type="button"
            onClick={() => {
              setDraft(toDraft(plan));
              setEditing(true);
            }}
            className="adm-btn"
          >
            {t("ad.editPlan")}
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b border-panel-border bg-panel-hover/30 last:border-0">
      <th scope="row" colSpan={12} className="px-4 py-4 text-left font-normal">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-fg">{pick(plan.name)}</span>
          <span className="font-mono text-xs text-panel-muted">{plan.id}</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="text-xs text-panel-muted">
            {t("ad.monthlyPrice")}
            <input
              type="number"
              min={0}
              step="0.01"
              value={draft.monthlyPrice}
              onChange={(e) => set("monthlyPrice", e.target.value)}
              className={`${inputClass} mt-1`}
            />
          </label>
          <label className="text-xs text-panel-muted">
            {t("ad.yearlyPrice")}
            <input
              type="number"
              min={0}
              step="0.01"
              value={draft.yearlyPrice}
              onChange={(e) => set("yearlyPrice", e.target.value)}
              className={`${inputClass} mt-1`}
            />
          </label>
          <label className="text-xs text-panel-muted">
            {t("ad.monthlyPriceUsd")}
            <input type="number" min={0} step="0.01" required value={draft.monthlyPriceUsd} onChange={(e) => set("monthlyPriceUsd", e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-xs text-panel-muted">
            {t("ad.yearlyPriceUsd")}
            <input type="number" min={0} step="0.01" required value={draft.yearlyPriceUsd} onChange={(e) => set("yearlyPriceUsd", e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-xs text-panel-muted">{t("ad.monthlyPriceEur")}<input type="number" min={0} step="0.01" value={draft.monthlyPriceEur} onChange={e=>set("monthlyPriceEur",e.target.value)} className={`${inputClass} mt-1`}/></label>
          <label className="text-xs text-panel-muted">{t("ad.yearlyPriceEur")}<input type="number" min={0} step="0.01" value={draft.yearlyPriceEur} onChange={e=>set("yearlyPriceEur",e.target.value)} className={`${inputClass} mt-1`}/></label>
          <label className="text-xs text-panel-muted">
            {t("ad.appQuota")}
            <input
              type="number"
              min={1}
              value={draft.appQuota}
              onChange={(e) => set("appQuota", e.target.value)}
              className={`${inputClass} mt-1`}
            />
          </label>
          <label className="flex items-end pb-1.5 text-xs text-panel-muted">
            <span className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => set("active", e.target.checked)}
                className="h-4 w-4 rounded border-panel-border"
              />
              {t("ad.planActive")}
            </span>
          </label>

          <>
              <label className="text-xs text-panel-muted">
                {t("ad.cpuLimit")}
                <input
                  type="number"
                  min={0}
                  step="0.25"
                  value={draft.cpuLimit}
                  onChange={(e) => set("cpuLimit", e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="text-xs text-panel-muted">
                {t("ad.memoryMb")}
                <input
                  type="number"
                  min={0}
                  step="128"
                  value={draft.memoryMb}
                  onChange={(e) => set("memoryMb", e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="text-xs text-panel-muted">
                {t("ad.diskGb")}
                <input
                  type="number"
                  min={0}
                  value={draft.diskGb}
                  onChange={(e) => set("diskGb", e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
          </>
        </div>

        {error && <p className="mt-3 text-xs text-danger">{t(error.key, error.vars)}</p>}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            disabled={busy || !draft.monthlyPriceUsd || !draft.yearlyPriceUsd}
            onClick={() => void save()}
            className="nv-btn nv-btn-primary"
          >
            {busy ? t("auth.pending") : t("ad.save")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setEditing(false)}
            className="nv-btn nv-btn-ghost"
          >
            {t("ad.cancel")}
          </button>
        </div>
      </th>
    </tr>
  );
}

export default function AdminPlans() {
  const { t } = usePreferences();
  const state = useApi(() => api.adminPlans().then((r) => r.plans), []);

  const updateOne = (updated: AdminPlan) => {
    state.setData((state.data ?? []).map((p) => (p.id === updated.id ? updated : p)));
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("ad.plans")}
        description={t("ad.plansLead")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />

      <AsyncSection state={state}>
        {(rows: AdminPlan[]) => (
          <Card className="overflow-hidden">
            <div className="overflow-hidden">
              <table className="w-full table-fixed [&_td]:break-words [&_th]:break-words">
                <caption className="sr-only">{t("ad.plans")}</caption>
                <thead>
                  <tr className="border-b border-panel-border">
                    {["ad.colPlan", "ad.colCategory", "ad.monthlyPrice", "ad.yearlyPrice", "ad.monthlyPriceUsd", "ad.yearlyPriceUsd", "ad.monthlyPriceEur", "ad.yearlyPriceEur", "ad.colLimits", "ad.appQuota", "pa.colStatus", ""].map(
                      (key, index) => (
                        <th
                          key={key || `spacer-${index}`}
                          scope="col"
                          className="px-4 py-3.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted"
                        >
                          {key ? t(key as "pa.colStatus") : ""}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((plan) => (
                    <PlanRow key={plan.id} plan={plan} onSaved={updateOne} />
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </AsyncSection>
    </div>
  );
}
