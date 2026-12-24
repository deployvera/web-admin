import { useEffect, useState } from "react";
import { ArrowRight, Code2, KeyRound, Link2, Rocket, Users, X } from "lucide-react";
import { Link } from "react-router";
import { adminActionIntent, api, type AdminUser } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";
import { PageHeader, AsyncSection, EmptyState, RefreshButton, StatusPill, ListCard } from "../clientarea/ui";
import { ListRows, ListToolbar, listCopy } from "./list-kit";
import { isReauthCancelled, useReauth } from "./use-reauth";
import { internalMode } from "../lib/internal-mode";
import { countryFlag } from "./audience-map";
import { GiftDialog } from "./gift-dialog";

const STATUS_TONES: Record<string, string> = {
  ACTIVE: "adm-pill-ok",
  PENDING_VERIFICATION: "adm-pill-warn",
  SUSPENDED: "adm-pill-bad",
  BANNED: "adm-pill-bad",
  DELETED: "adm-pill-neutral",
};

const viewCustomerCopy = { tr: "Detaya git", en: "View details",
 de: "Details anzeigen",
 fr: "Afficher les détails", zh: "查看详情" };
const pilotCopy = {
  title: { tr: "30 günlük tasarım ortağı pilotu", en: "30-day design partner pilot",
 de: "30-Tage-Design-Partner Pilot",
 fr: "Pilote avec un partenaire de conception de 30 jours", zh: "30 天设计合作伙伴试用" },
  lead: { tr: "Yalnız e-postası doğrulanmış, GitHub hesabını bağlamış ve ilk hizmetini alacak üç gerçek müşteri.", en: "Only three real customers with verified email, connected GitHub, and no previous service.",
 de: "Nur drei echte Kunden mit verifizierter E-Mail, angeschlossen GitHub, und kein vorheriger Service.",
 fr: "Seulement trois clients réels avec email vérifié, connecté GitHub, et aucun service précédent.", zh: "仅限三位已验证邮箱、已连接 GitHub 且没有既有服务的真实客户。" },
  seats: { tr: "{claimed}/3 dolu · {remaining} koltuk kaldı", en: "{claimed}/3 claimed · {remaining} seats left",
 de: "{claimed}/3 behauptete · {remaining} Sitze links",
 fr: "{claimed}/3 réclamés {remaining} sièges à gauche", zh: "已用 {claimed}/3 · 剩余 {remaining} 个名额" },
  verified: { tr: "Doğrulanmış müşteriler", en: "Verified customers",
 de: "Verifizierte Kunden",
 fr: "Clients vérifiés", zh: "已验证客户" },
  pending: { tr: "Doğrulanmamış hesaplar", en: "Unverified accounts",
 de: "Nicht verifizierte Konten",
 fr: "Comptes non vérifiés", zh: "未验证账户" },
  grant: { tr: "30 günlük pilot ver", en: "Grant 30-day pilot",
 de: "30-tägigen Pilottest freischalten",
 fr: "Accorder un essai pilote de 30 jours", zh: "授予 30 天试用" },
  githubRequired: { tr: "Önce GitHub hesabını bağlamalı", en: "GitHub must be connected first",
 de: "GitHub muss zuerst angeschlossen werden",
 fr: "GitHub doit d'abord être connecté", zh: "需要先连接 GitHub" },
  project: { tr: "Proje adı", en: "Project name",
 de: "Projektname",
 fr: "Nom du projet", zh: "项目名称" },
  repo: { tr: "GitHub depo adresi", en: "GitHub repository URL",
 de: "GitHub-Repository-URL",
 fr: "URL du dépôt GitHub", zh: "GitHub 仓库地址" },
  stack: { tr: "Teknoloji yığını (isteğe bağlı)", en: "Stack (optional)",
 de: "Technologien (optional)",
 fr: "Technologies (facultatif)", zh: "技术栈（可选）" },
  launch: { tr: "Hedef yayın tarihi (isteğe bağlı)", en: "Target launch date (optional)",
 de: "Zielstartdatum (fakultativ)",
 fr: "Date cible de lancement (facultatif)", zh: "目标发布日期（可选）" },
  confirm: { tr: "Pilotu tanımla", en: "Grant pilot",
 de: "Pilottest freischalten",
 fr: "Accorder l’essai pilote", zh: "授予试用" },
  noRows: { tr: "Bu görünümde hesap yok.", en: "No accounts in this view.",
 de: "Keine Konten in dieser Ansicht.",
 fr: "Aucun compte dans cette vue.", zh: "此视图中没有账户。" },
};

function PilotDialog({ user, onClose, onDone }: { user: AdminUser; onClose: () => void; onDone: () => void }) {
  const { pick, t } = usePreferences();
  const { ensureReauth } = useReauth();
  const [projectName, setProjectName] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [stack, setStack] = useState("");
  const [targetLaunchDate, setTargetLaunchDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.designPartnerPilot(user.id));
      await api.adminGrantDesignPartnerPilot(user.id, {
        projectName: projectName.trim(), repoUrl: repoUrl.trim(),
        stack: stack.trim() || undefined,
        targetLaunchDate: targetLaunchDate || undefined,
      });
      onDone();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <form onSubmit={(event) => void submit(event)} className="w-full max-w-lg rounded-2xl border border-panel-border bg-panel-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="font-semibold text-fg">{pick(pilotCopy.title)}</h2><p className="mt-1 text-xs text-panel-muted">{user.email} · @{user.github_login}</p></div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-panel-muted hover:bg-panel-hover"><X size={16} /></button>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-panel-muted">{pick(pilotCopy.lead)}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-panel-muted">{pick(pilotCopy.project)}<input required minLength={2} maxLength={120} value={projectName} onChange={(e) => setProjectName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-panel-border bg-panel-bg px-3 py-2.5 text-sm text-fg outline-none focus:border-accent/60" /></label>
          <label className="text-xs text-panel-muted">{pick(pilotCopy.launch)}<input type="date" value={targetLaunchDate} onChange={(e) => setTargetLaunchDate(e.target.value)} className="mt-1.5 w-full rounded-xl border border-panel-border bg-panel-bg px-3 py-2.5 text-sm text-fg outline-none focus:border-accent/60" /></label>
          <label className="text-xs text-panel-muted sm:col-span-2">{pick(pilotCopy.repo)}<input required type="url" pattern="https://github\.com/.+" placeholder="https://github.com/owner/repository" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} className="mt-1.5 w-full rounded-xl border border-panel-border bg-panel-bg px-3 py-2.5 text-sm text-fg outline-none focus:border-accent/60" /></label>
          <label className="text-xs text-panel-muted sm:col-span-2">{pick(pilotCopy.stack)}<input maxLength={500} placeholder="Next.js, Node.js, PostgreSQL" value={stack} onChange={(e) => setStack(e.target.value)} className="mt-1.5 w-full rounded-xl border border-panel-border bg-panel-bg px-3 py-2.5 text-sm text-fg outline-none focus:border-accent/60" /></label>
        </div>
        {error && <p className="mt-3 text-xs text-danger">{t(error.key, error.vars)}</p>}
        <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} className="nv-btn nv-btn-ghost">{t("common.cancel")}</button><button disabled={busy} className="nv-btn nv-btn-primary"><Rocket size={14} />{pick(pilotCopy.confirm)}</button></div>
      </form>
    </div>
  );
}

/**
 * Şifre sıfırlama kutusu.
 *
 * İki yol var ve ikisi de yerinde: bağlantı göndermek (hiçbir yerde düz
 * metin şifre durmaz — önerilen), ya da geçici şifre atamak (kullanıcıya
 * telefonla söylenecekse). Geçici şifre YALNIZCA burada bir kez görünüyor.
 */
function ResetDialog({
  user,
  onClose,
  onDone,
}: {
  user: AdminUser;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = usePreferences();
  const { ensureReauth } = useReauth();
  const [busy, setBusy] = useState(false);
  const [temp, setTemp] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

  const run = async (mode: "link" | "temp") => {
    setBusy(true);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.userPasswordReset(user.id));
      const result = await api.adminResetPassword(user.id, mode);
      if (mode === "temp") setTemp(result.tempPassword ?? null);
      else setSent(true);
      onDone();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-panel-border bg-panel-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-fg">{t("ad.resetPassword")}</h2>
            <p className="mt-1 truncate text-xs text-panel-muted">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.cancel")}
            className="shrink-0 rounded-lg p-1.5 text-panel-muted transition-colors hover:bg-panel-hover hover:text-fg"
          >
            <X size={16} />
          </button>
        </div>

        {temp ? (
          <div className="mt-5">
            <p className="text-xs leading-relaxed text-warning">{t("ad.tempCreated")}</p>
            <code className="mt-3 block rounded-xl bg-panel-bg p-4 text-center font-mono text-lg text-fg">
              {temp}
            </code>
          </div>
        ) : sent ? (
          <p className="mt-5 text-sm text-fg">{t("ad.resetLinkSent")}</p>
        ) : (
          <>
            <p className="mt-4 text-xs leading-relaxed text-panel-muted">{t("ad.resetHint")}</p>

            <div className="mt-5 space-y-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void run("link")}
                className="flex w-full items-center gap-2.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-dark disabled:opacity-50"
              >
                <Link2 size={15} />
                {t("ad.resetLink")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run("temp")}
                className="flex w-full items-center gap-2.5 rounded-xl border border-panel-border px-4 py-2.5 text-sm text-fg transition-colors hover:bg-panel-hover disabled:opacity-50"
              >
                <KeyRound size={15} />
                {t("ad.resetTemp")}
              </button>
            </div>
          </>
        )}

        {error && <p className="mt-3 text-xs text-danger">{t(error.key, error.vars)}</p>}
      </div>
    </div>
  );
}

export default function AdminUsers() {
  const { t, pick } = usePreferences();
  const { ensureReauth } = useReauth();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);
  const [resetting, setResetting] = useState<AdminUser | null>(null);
  const [piloting, setPiloting] = useState<AdminUser | null>(null);
  const [gifting, setGifting] = useState<AdminUser | null>(null);
  const [scope, setScope] = useState<"VERIFIED" | "PENDING">("VERIFIED");

  // Yazmayı bitirdikten kısa süre sonra aramayı gönderir. Böylece Enter'a
  // gerek kalmaz, fakat her tuş vuruşunda API'ye istek de yağdırılmaz.
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const state = useApi(() => api.adminUsers(query || undefined, scope).then((r) => r.users), [query, scope]);
  usePolling(() => void state.refresh(), 30_000);
  const pilotState = useApi(() => internalMode ? Promise.resolve({ pilot: { claimed: 0, remaining: 0 } }) : api.adminDesignPartnerPilots(), []);
  const plansState = useApi(() => internalMode ? Promise.resolve([]) : api.adminPlans().then((r) => r.plans.filter((plan) => plan.active)), []);

  const toggleStatus = async (user: AdminUser) => {
    const next = user.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    setBusy(user.id);
    setError(null);
    try {
      await ensureReauth(adminActionIntent.userStatus(user.id));
      await api.adminSetUserStatus(user.id, next);
      await state.reload();
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const scopeFilters = [
    { key: "VERIFIED", label: pick(pilotCopy.verified) },
    { key: "PENDING", label: pick(pilotCopy.pending) },
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("ad.users")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />

      <ListToolbar
        search={search}
        onSearch={setSearch}
        placeholder={t("ad.search")}
        filters={scopeFilters}
        active={scope}
        onFilter={setScope}
        extra={!internalMode && pilotState.data ? (
          <span className="adm-pill adm-pill-neutral" title={pick(pilotCopy.lead)}>
            {pick(pilotCopy.seats).replace("{claimed}", String(pilotState.data.pilot.claimed)).replace("{remaining}", String(pilotState.data.pilot.remaining))}
          </span>
        ) : undefined}
      />

      {error && <p className="text-sm text-danger">{t(error.key, error.vars)}</p>}

      <AsyncSection state={state}>
        {(users: AdminUser[]) => users.length === 0 ? (
          <EmptyState icon={<Users size={26} />} title={pick(pilotCopy.noRows)} description="" />
        ) : (
          <ListRows>
            {users.map((user) => {
              const verified = scope === "VERIFIED";
              const fullName = [user.name, user.surname].filter(Boolean).join(" ");
              const lastActive = user.last_active_at ?? user.last_login_at;
              return (
                <ListCard
                  key={user.id}
                  title={user.email}
                  href={`/tiramisu/users/${user.id}`}
                  icon={<Users size={18} />}
                  status={
                    <>
                      <span className={`adm-pill ${STATUS_TONES[user.status] ?? "adm-pill-neutral"}`}>{t(`st.${user.status.toLowerCase()}` as "st.active")}</span>
                      {user.role === "admin" && <StatusPill tone="warning">admin</StatusPill>}
                    </>
                  }
                  meta={
                    <>
                      {fullName && <span>{fullName}</span>}
                      {user.github_login && <span className="inline-flex items-center gap-1"><Code2 size={12} />@{user.github_login}</span>}
                      {user.country_code && <span>{countryFlag(user.country_code)} {user.country_code}{user.city ? ` · ${user.city}` : ""}</span>}
                      <span>{t("ad.services")}: {user.service_count}</span>
                      <span>{pick(listCopy.lastActive)}: {lastActive ? <DateText value={lastActive} withTime /> : "—"}</span>
                    </>
                  }
                  primaryAction={
                    <Link to={`/tiramisu/users/${user.id}`} className="nv-btn nv-btn-ghost panel-btn-sm">
                      {pick(viewCustomerCopy)} <ArrowRight size={13} />
                    </Link>
                  }
                  menu={verified ? [
                    ...(!internalMode ? [{ label: t("ad.giftService"), disabled: busy === user.id || !(plansState.data?.length), onSelect: () => setGifting(user) }] : []),
                    ...(!internalMode ? [{
                      label: user.github_login ? pick(pilotCopy.grant) : `${pick(pilotCopy.grant)} (${pick(pilotCopy.githubRequired)})`,
                      disabled: busy === user.id || !user.github_login || Number(user.service_count) > 0 || (pilotState.data?.pilot.remaining ?? 0) <= 0,
                      onSelect: () => setPiloting(user),
                    }] : []),
                    { label: t("ad.resetPassword"), onSelect: () => setResetting(user) },
                    { label: user.status === "SUSPENDED" ? t("ad.activate") : t("ad.suspend"), danger: user.status !== "SUSPENDED", disabled: busy === user.id, onSelect: () => void toggleStatus(user) },
                  ] : [{ label: pick(viewCustomerCopy), href: `/tiramisu/users/${user.id}` }]}
                />
              );
            })}
          </ListRows>
        )}
      </AsyncSection>

      {resetting && (
        <ResetDialog
          user={resetting}
          onClose={() => setResetting(null)}
          onDone={() => void state.reload()}
        />
      )}
      {!internalMode && gifting && plansState.data && <GiftDialog user={gifting} plans={plansState.data} onClose={() => setGifting(null)} onDone={() => { setGifting(null); void state.reload(); }} />}
      {!internalMode && piloting && <PilotDialog user={piloting} onClose={() => setPiloting(null)} onDone={() => { setPiloting(null); void Promise.all([state.reload(), pilotState.reload()]); }} />}
    </div>
  );
}
