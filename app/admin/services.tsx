import { confirmAction } from "../components/confirmation-dialog";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Server } from "lucide-react";
import { adminActionIntent, api, type AdminService } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { formatPrice } from "../data/plans";
import { internalMode } from "../lib/internal-mode";

import { DateText } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { PageHeader, AsyncSection, EmptyState, RefreshButton, StatusBadge, StatusPill, ListCard } from "../clientarea/ui";
import { ListRows, ListToolbar, listCopy, matches } from "./list-kit";
import { isReauthCancelled, useReauth } from "./use-reauth";

/** Hizmet durumları büyük harf; rozetin anahtarları küçük harf. */
const BADGE: Record<string, string> = {
  ACTIVE: "active",
  PENDING: "pending",
  PROVISIONING: "pending",
  SUSPENDED: "suspended",
  CANCELLED: "closed",
  TERMINATED: "closed",
};

// Kalıcı kapatılan hizmetler operasyon listesini ve özet sayısını şişirmez.
// CANCELLED dönem sonuna kadar geri alınabildiği için hâlâ yönetilebilir.
const FILTERS = [null, "ACTIVE", "PENDING", "SUSPENDED", "CANCELLED"] as const;

function serviceFilterFrom(value: string | null): (typeof FILTERS)[number] {
  const normalized = value?.toUpperCase();
  return FILTERS.find((item) => item === normalized) ?? null;
}

/** Yönetici hediyesi (API `is_complimentary_grant`); süre bitince ücretli aboneliğe geçer. */
const isGift = (row: AdminService) => !internalMode && row.is_complimentary_grant === true;

const revokeCopy = {
  action: { tr: "Hediyeyi geri al", en: "Revoke gift", de: "Geschenk widerrufen", fr: "Révoquer l'offre", zh: "撤回赠送" },
  confirm: {
    tr: "Müşteriye e-posta gönderilecek ve hizmet 30 gün daha ücretsiz kalacak, sonra ödeme gerekecek. Devam edilsin mi?",
    en: "The customer will be emailed and the service stays free for 30 more days, then needs payment. Continue?",
    de: "Der Kunde wird per E-Mail informiert und der Dienst bleibt noch 30 Tage kostenlos, danach ist eine Zahlung nötig. Fortfahren?",
    fr: "Le client sera prévenu par e-mail et le service reste gratuit 30 jours de plus, puis un paiement sera nécessaire. Continuer ?",
    zh: "将向客户发送邮件，服务再免费保留 30 天，之后需要付款。是否继续？",
  },
  freeUntil: { tr: "Ücretsiz bitiş", en: "Free until", de: "Kostenlos bis", fr: "Gratuit jusqu'au", zh: "免费至" },
  freeForever: { tr: "Ücretsiz (süresiz)", en: "Free (no end date)", de: "Kostenlos (unbefristet)", fr: "Gratuit (sans fin)", zh: "免费（无期限）" },
  revoked: { tr: "Geri alındı", en: "Revoked", de: "Widerrufen", fr: "Révoquée", zh: "已撤回" },
  notSent: {
    tr: "Geri alma kaydedildi ama müşteri e-postası gönderilmedi (daha önce gönderilmiş ya da gönderilemedi). Gerekirse işlemi tekrar dene.",
    en: "Revoke saved but no customer email was sent (already sent earlier, or delivery failed). Retry if needed.",
    de: "Widerruf gespeichert, aber keine Kunden-E-Mail gesendet (bereits früher gesendet oder Zustellung fehlgeschlagen). Bei Bedarf erneut versuchen.",
    fr: "Révocation enregistrée mais aucun e-mail envoyé au client (déjà envoyé ou échec d'envoi). Réessayez si besoin.",
    zh: "撤回已保存，但未发送客户邮件（此前已发送或发送失败）。必要时重试。",
  },
};

export default function AdminServices() {
  const { t, pick, lang } = usePreferences();
  const { ensureReauth } = useReauth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = serviceFilterFrom(searchParams.get("status"));
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const state = useApi(
    () => api.adminServices(filter ?? undefined).then((r) => r.services.filter((service) => service.status !== "TERMINATED")),
    [filter],
  );
  usePolling(() => void state.refresh(), 30_000);

  const chooseFilter = (next: (typeof FILTERS)[number]) => {
    const params = new URLSearchParams(searchParams);
    if (next) params.set("status", next.toLowerCase());
    else params.delete("status");
    setSearchParams(params, { preventScrollReset: true });
  };

  const setStatus = async (row: AdminService, status: AdminService["status"]) => {
    setBusy(row.id);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.serviceStatus(row.id));
      await api.adminSetServiceStatus(row.id, status);
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const revokeGift = async (row: AdminService) => {
    if (!(await confirmAction(pick(revokeCopy.confirm)))) return;
    setBusy(row.id);
    setError(null);
    setNotice(null);
    try {
      await ensureReauth(adminActionIntent.revokeComplimentary(row.id));
      const result = await api.adminRevokeComplimentary(row.id);
      if (!result.customerNotified) setNotice(pick(revokeCopy.notSent));
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const terminate = async (row: AdminService) => {
    if (!(await confirmAction(t("ad.terminateConfirm")))) return;
    void setStatus(row, "TERMINATED");
  };

  const filterItems = FILTERS.map((value) => ({ key: value ?? "all", label: value ? t(`st.${BADGE[value]}` as "st.active") : t("ad.all") }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("ad.servicesTitle")}
        description={t("ad.servicesLead")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />

      <ListToolbar
        search={search}
        onSearch={setSearch}
        placeholder={pick(listCopy.searchServices)}
        filters={filterItems}
        active={filter?.toString() ?? "all"}
        onFilter={(key) => chooseFilter(key === "all" ? null : (key as (typeof FILTERS)[number]))}
      />

      {error && <p className="text-sm text-danger">{t(error.key, error.vars)}</p>}
      {notice && <p className="text-sm text-warning">{notice}</p>}

      <AsyncSection
        state={state}
        empty={{
          when: (rows: AdminService[]) => rows.length === 0,
          render: <EmptyState icon={<Server size={26} />} title={t("ad.noServices")} description="" />,
        }}
      >
        {(all: AdminService[]) => {
          const rows = all.filter((row) => matches(search, row.user_email, row.user_name, row.label, row.plan_id, row.plan_name ? pick(row.plan_name) : null, `DV-${row.id.slice(0, 8)}`, row.id));
          if (rows.length === 0) return <EmptyState icon={<Server size={26} />} title={pick(listCopy.noMatch)} description="" />;
          return (
            <ListRows>
              {rows.map((row) => {
                const inactive = row.status === "SUSPENDED" || row.status === "CANCELLED";
                const planText = internalMode ? (row.label || `DV-${row.id.slice(0, 8).toUpperCase()}`) : row.plan_name ? pick(row.plan_name) : row.plan_id;
                return (
                  <ListCard
                    key={row.id}
                    title={row.user_name ? `${row.user_name} · ${row.user_email}` : row.user_email}
                    href={`/tiramisu/users/${row.user_id}`}
                    icon={<Server size={18} />}
                    status={
                      <>
                        <StatusBadge status={BADGE[row.status] ?? "closed"} />
                        {row.is_sandbox && <StatusPill tone="warning">Sandbox</StatusPill>}
                      </>
                    }
                    meta={
                      <>
                        <span>{planText}</span>
                        {!internalMode && <span>{formatPrice(Number(row.unit_price) || 0, lang, row.currency)} · {t(row.billing_cycle === "YEARLY" ? "sv.yearly" : "sv.monthly")}</span>}
                        <span>{row.deployment_count} {pick(listCopy.apps)}</span>
                        {isGift(row) ? (
                          <span>{row.period_ends_at ? <>{pick(revokeCopy.freeUntil)}: <DateText value={row.period_ends_at} /></> : pick(revokeCopy.freeForever)}{row.complimentary_revoked_at ? ` · ${pick(revokeCopy.revoked)}` : ""}</span>
                        ) : !internalMode && row.period_ends_at && <span>{pick(listCopy.renews)}: <DateText value={row.period_ends_at} /></span>}
                        <span className="font-mono">{t("sd.serviceId")}: DV-{row.id.slice(0, 8).toUpperCase()}</span>
                      </>
                    }
                    primaryAction={inactive ? (
                      <button type="button" disabled={busy === row.id} onClick={() => void setStatus(row, "ACTIVE")} className="nv-btn nv-btn-ghost panel-btn-sm">{t("ad.activate")}</button>
                    ) : undefined}
                    menu={[
                      ...(!inactive && isGift(row) ? [{ label: pick(revokeCopy.action), disabled: busy === row.id, onSelect: () => void revokeGift(row) }] : []),
                      ...(!inactive ? [{ label: t("ad.suspend"), disabled: busy === row.id, onSelect: () => void setStatus(row, "SUSPENDED") }] : []),
                      { label: t("ad.terminate"), danger: true, disabled: busy === row.id, onSelect: () => void terminate(row) },
                    ]}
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
