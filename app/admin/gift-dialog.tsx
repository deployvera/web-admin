import { useState } from "react";
import { Gift, X } from "lucide-react";
import { adminActionIntent, api, type AdminPlan, type AdminUser } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import { GIFT_LIMITS, giftDuration, type GiftUnit } from "./gift-duration";
import { isReauthCancelled, useReauth } from "./use-reauth";

const copy = {
  title: { tr: "Ücretsiz hizmet ver", en: "Grant free service", de: "Kostenlosen Dienst vergeben", fr: "Offrir un service gratuit", zh: "赠送免费服务" },
  plan: { tr: "Paket", en: "Plan", de: "Tarif", fr: "Offre", zh: "套餐" },
  length: { tr: "Süre", en: "Length", de: "Dauer", fr: "Durée", zh: "时长" },
  months: { tr: "Ay (1-36)", en: "Months (1-36)", de: "Monate (1-36)", fr: "Mois (1-36)", zh: "月（1-36）" },
  years: { tr: "Yıl (1-3)", en: "Years (1-3)", de: "Jahre (1-3)", fr: "Années (1-3)", zh: "年（1-3）" },
  lifetime: { tr: "Süresiz", en: "No end date", de: "Unbefristet", fr: "Sans fin", zh: "无期限" },
  label: { tr: "Hizmet etiketi (isteğe bağlı)", en: "Service label (optional)", de: "Dienstbezeichnung (optional)", fr: "Libellé du service (facultatif)", zh: "服务标签（可选）" },
  hint: {
    tr: "Süre bitince hizmet planın normal fiyatıyla ücretli aboneliğe geçer; müşteriye fatura ve ödeme bağlantısı gider. Süreyi sonradan “geri al” ile 30 güne indirebilirsin.",
    en: "When the period ends the service continues as a paid subscription at the plan's normal price and the customer gets an invoice with a pay link. You can later shorten it to 30 days with “Revoke”.",
    de: "Nach Ablauf läuft der Dienst als kostenpflichtiges Abonnement zum regulären Preis weiter; der Kunde erhält eine Rechnung mit Zahlungslink. Mit „Widerrufen“ lässt sich die Frist später auf 30 Tage verkürzen.",
    fr: "À la fin de la période, le service continue en abonnement payant au tarif normal et le client reçoit une facture avec un lien de paiement. « Révoquer » peut ensuite ramener le délai à 30 jours.",
    zh: "期满后服务按套餐正常价格转为付费订阅，客户会收到带支付链接的账单。之后可通过“撤回”将期限缩短为 30 天。",
  },
  submit: { tr: "Tanımla", en: "Grant", de: "Vergeben", fr: "Accorder", zh: "授予" },
  invalid: { tr: "Süre aralık dışında.", en: "Length is out of range.", de: "Dauer außerhalb des Bereichs.", fr: "Durée hors limites.", zh: "时长超出范围。" },
};

/** Ücretsiz hizmet tanımlama formu: paket, sayı + birim (ay/yıl) ve isteğe bağlı etiket. */
export function GiftDialog({ user, plans, onClose, onDone }: { user: AdminUser; plans: AdminPlan[]; onClose: () => void; onDone: () => void }) {
  const { pick, t } = usePreferences();
  const { ensureReauth } = useReauth();
  const [planId, setPlanId] = useState(plans[0]?.id ?? "");
  const [unit, setUnit] = useState<GiftUnit>("MONTHS");
  const [amount, setAmount] = useState("3");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);
  const [invalid, setInvalid] = useState(false);
  const limits = unit === "LIFETIME" ? null : GIFT_LIMITS[unit];

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const length = giftDuration(unit, amount);
    setInvalid(!length);
    if (!length || !planId) return;
    setBusy(true);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.complimentaryService(user.id));
      await api.adminGrantComplimentaryService(user.id, { planId, label: label.trim() || undefined, ...length });
      onDone();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const field = "mt-1.5 w-full rounded-xl border border-panel-border bg-panel-bg px-3 py-2.5 text-sm text-fg outline-none focus:border-accent/60";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <form onSubmit={(event) => void submit(event)} className="w-full max-w-lg rounded-2xl border border-panel-border bg-panel-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="font-semibold text-fg">{pick(copy.title)}</h2><p className="mt-1 text-xs text-panel-muted">{user.email}</p></div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-panel-muted hover:bg-panel-hover"><X size={16} /></button>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-panel-muted sm:col-span-2">{pick(copy.plan)}
            <select value={planId} onChange={(e) => setPlanId(e.target.value)} className={field}>
              {plans.map((plan) => <option key={plan.id} value={plan.id}>{pick(plan.name)} ({plan.id})</option>)}
            </select>
          </label>
          <label className="text-xs text-panel-muted">{pick(copy.length)}
            <input type="number" inputMode="numeric" step={1} min={limits?.min} max={limits?.max} disabled={!limits} required={Boolean(limits)} value={limits ? amount : ""} onChange={(e) => setAmount(e.target.value)} className={field} />
          </label>
          <label className="text-xs text-panel-muted">&nbsp;
            <select value={unit} onChange={(e) => setUnit(e.target.value as GiftUnit)} className={field} aria-label={pick(copy.length)}>
              <option value="MONTHS">{pick(copy.months)}</option>
              <option value="YEARS">{pick(copy.years)}</option>
              <option value="LIFETIME">{pick(copy.lifetime)}</option>
            </select>
          </label>
          <label className="text-xs text-panel-muted sm:col-span-2">{pick(copy.label)}
            <input maxLength={100} value={label} onChange={(e) => setLabel(e.target.value)} className={field} />
          </label>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-panel-muted">{pick(copy.hint)}</p>
        {invalid && <p className="mt-3 text-xs text-danger">{pick(copy.invalid)}</p>}
        {error && <p className="mt-3 text-xs text-danger">{t(error.key, error.vars)}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="nv-btn nv-btn-ghost">{t("common.cancel")}</button>
          <button disabled={busy || !planId} className="nv-btn nv-btn-primary"><Gift size={14} />{pick(copy.submit)}</button>
        </div>
      </form>
    </div>
  );
}
