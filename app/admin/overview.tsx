import { Link } from "react-router";
import { Activity, ArrowRight, CheckCircle2, ChevronRight, Receipt, Rocket, UserCheck } from "lucide-react";
import { api, type AdminCounts, type AdminOverviewFx } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { formatPrice } from "../data/plans";
import { usePreferences } from "../i18n/context";
import { formatRelative } from "../i18n/datetime";
import type { TranslationKey } from "../i18n/translations";
import { AsyncSection, Card, PageHeader, RefreshButton, Section, StatCard } from "../clientarea/ui";
import { internalMode } from "../lib/internal-mode";
import { STATS_LABEL } from "./admin-nav";
import { summarizeLoad, type LoadLevel } from "./load-summary";
import { usePendingAbuse } from "./pending-abuse";
import { oldestPendingAt, PENDING_TICKET_STATUS, usePendingTickets } from "./pending-tickets";

/** bigint ve NUMERIC alanlar API'de metin döner. */
const num = (value: string | null | undefined) => Number(value ?? 0) || 0;

/** Bugünkü kayıtları saymak için çekilen en yeni hesap sayısı; hepsi bugünse "50+" yazılır. */
const NEW_USERS_SAMPLE = 50;

const copy = {
  todo: { tr: "Senin yapman gerekenler", en: "Waiting on you", de: "Wartet auf dich", fr: "En attente de vous", zh: "待你处理" },
  allClear: { tr: "Bekleyen iş yok. Her şey yolunda.", en: "Nothing is waiting. All good.", de: "Nichts wartet. Alles in Ordnung.", fr: "Rien en attente. Tout va bien.", zh: "没有待办事项，一切正常。" },
  tickets: { tr: "Yanıt bekleyen destek talebi", en: "Tickets awaiting reply", de: "Tickets ohne Antwort", fr: "Tickets en attente de réponse", zh: "待回复工单" },
  oldest: { tr: "En eskisi", en: "Oldest", de: "Ältestes", fr: "Le plus ancien", zh: "最早" },
  failed: { tr: "Başarısız dağıtım", en: "Failed deployments", de: "Fehlgeschlagene Deployments", fr: "Déploiements en échec", zh: "失败的部署" },
  failedHint: { tr: "Müşterinin uygulaması yayında değil", en: "The customer’s app is not live", de: "Die App des Kunden ist nicht live", fr: "L’application du client n’est pas en ligne", zh: "客户的应用未上线" },
  payments: { tr: "Onay bekleyen ödeme", en: "Payments to confirm", de: "Zu bestätigende Zahlungen", fr: "Paiements à confirmer", zh: "待确认付款" },
  overdue: { tr: "vadesi geçmiş", en: "overdue", de: "überfällig", fr: "en retard", zh: "已逾期" },
  paymentsHint: { tr: "Havale/IBAN ve ödenmemiş faturalar", en: "Bank transfers and unpaid invoices", de: "Überweisungen und offene Rechnungen", fr: "Virements et factures impayées", zh: "银行转账与未付发票" },
  abuse: { tr: "Açık kötüye kullanım olayı", en: "Open abuse cases", de: "Offene Missbrauchsfälle", fr: "Cas d’abus ouverts", zh: "未处理的滥用事件" },
  abuseHint: { tr: "Karantina kararı bekliyor", en: "Awaiting a quarantine decision", de: "Wartet auf Quarantäne-Entscheidung", fr: "En attente d’une décision de quarantaine", zh: "等待隔离决定" },
  signups: { tr: "Bugün yeni kayıt", en: "New sign-ups today", de: "Neue Registrierungen heute", fr: "Inscriptions aujourd’hui", zh: "今日新注册" },
  stale: { tr: "hesap uzun süredir doğrulanmadı", en: "accounts unverified for a long time", de: "Konten lange unbestätigt", fr: "comptes non vérifiés depuis longtemps", zh: "个账户长期未验证" },
  keyNumbers: { tr: "Temel göstergeler", en: "Key numbers", de: "Kennzahlen", fr: "Indicateurs clés", zh: "关键指标" },
  activeAccounts: { tr: "Etkin hesap", en: "Active accounts", de: "Aktive Konten", fr: "Comptes actifs", zh: "活跃账户" },
  revenue: { tr: "Bu ay tahsilat", en: "Collected this month", de: "Eingänge diesen Monat", fr: "Encaissé ce mois", zh: "本月收款" },
  health: { tr: "Sunucu durumu", en: "Server health", de: "Serverzustand", fr: "État du serveur", zh: "服务器状态" },
  live: { tr: "Yayındaki uygulama", en: "Live apps", de: "Live-Apps", fr: "Applications en ligne", zh: "在线应用" },
  more: { tr: "Grafikler, satış analitiği ve son hareketler", en: "Charts, sales analytics and recent activity", de: "Diagramme, Verkaufsanalyse und letzte Aktivität", fr: "Graphiques, ventes et activité récente", zh: "图表、销售分析与最近活动" },
};

type Tone = "bad" | "warn" | "info" | "ok";
type TodoRow = { key: string; count: number | null; label: string; hint?: string; href: string; tone: Tone };

const HEALTH_KEY: Record<LoadLevel, TranslationKey> = { ok: "ru.loadOk", busy: "ru.loadBusy", overloaded: "ru.loadOverloaded", unknown: "ru.noData" };
const HEALTH_TONE: Record<LoadLevel, "success" | "warning" | "danger" | "neutral"> = { ok: "success", busy: "warning", overloaded: "danger", unknown: "neutral" };

const isToday = (iso: string, now: Date) => new Date(iso).toDateString() === now.toDateString();

function TodoList({ rows, allClear }: { rows: TodoRow[]; allClear: string }) {
  const waiting = rows.some((row) => row.tone !== "info" && (row.count ?? 0) > 0);
  return (
    <Card className="overflow-hidden p-0">
      {!waiting && <p className="adm-allclear"><CheckCircle2 size={16} aria-hidden="true" />{allClear}</p>}
      <ul className="adm-list">
        {rows.map((row) => {
          const active = (row.count ?? 0) > 0;
          return (
            <li key={row.key}>
              <Link to={row.href} className="adm-row" data-testid={`todo-${row.key}`}>
                <span className="adm-dot" data-tone={active ? row.tone : undefined} aria-hidden="true" />
                <span className="adm-row-main">
                  <span className={`adm-row-title block ${active ? "" : "text-panel-muted"}`}>{row.label}</span>
                  {row.hint && <span className="adm-row-sub block">{row.hint}</span>}
                </span>
                <span className="adm-count" data-tone={active && row.tone !== "info" ? row.tone : undefined}>{row.count ?? "—"}</span>
                <ChevronRight size={14} className="text-panel-muted" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** Ana sayfa: yalnız kurucunun bugün dokunması gereken işler ve birkaç temel sayı. Gerisi /tiramisu/stats'ta. */
export default function AdminOverview() {
  const { t, lang, pick } = usePreferences();
  const state = useApi(() => api.adminOverview(), []);
  usePolling(() => void state.refresh(), 30_000);
  const tickets = usePendingTickets();
  const abuse = usePendingAbuse();
  // Yeni kayıtlar en yeniden eskiye gelir; bugünküleri saymak için ilk sayfa yeter.
  const newUsers = useApi(() => api.adminUsers(undefined, "ALL", NEW_USERS_SAMPLE).then((r) => r.users), []);
  // Sunucu durumu için en kısa aralık; ana sayfada bir kez çekilir, yoklanmaz.
  const health = useApi(() => api.adminResourceUsage("1h").then((r) => r.report), []);

  const reloadAll = async () => {
    await Promise.all([state.reload(), tickets.reload(), newUsers.reload(), health.reload()]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("ad.overview")}
        description=""
        action={<RefreshButton onRefresh={reloadAll} lastLoadedAt={state.lastLoadedAt} />}
      />

      <AsyncSection state={state}>
        {({ counts: c, fx }: { counts: AdminCounts; fx?: AdminOverviewFx | null }) => {
          const now = new Date();
          const waitingTickets = tickets.data ? tickets.data.length : null;
          const oldestAt = oldestPendingAt(tickets.data);
          const todaySignups = newUsers.data ? newUsers.data.filter((user) => isToday(user.created_at, now)).length : null;
          const stale = num(c.stale_pending_users);
          const overdue = num(c.overdue_invoices);
          const rows: TodoRow[] = [
            {
              key: "tickets",
              count: waitingTickets,
              label: pick(copy.tickets),
              hint: oldestAt ? `${pick(copy.oldest)}: ${formatRelative(oldestAt, lang)}` : undefined,
              href: tickets.data?.[0]?.id ? `/tiramisu/tickets/${tickets.data[0].id}` : `/tiramisu/tickets?status=${PENDING_TICKET_STATUS}`,
              tone: "warn",
            },
            { key: "failed", count: num(c.failed_deployments), label: pick(copy.failed), hint: pick(copy.failedHint), href: "/tiramisu/deployments?status=failed", tone: "bad" },
            ...(internalMode ? [] : [{
              key: "payments",
              count: num(c.unpaid_invoices),
              label: pick(copy.payments),
              hint: overdue > 0 ? `${overdue} ${pick(copy.overdue)} · ${pick(copy.paymentsHint)}` : pick(copy.paymentsHint),
              href: "/tiramisu/invoices?status=unpaid",
              tone: overdue > 0 ? "bad" : "warn",
            } satisfies TodoRow]),
            { key: "abuse", count: abuse.count, label: pick(copy.abuse), hint: pick(copy.abuseHint), href: "/tiramisu/abuse-signals", tone: "bad" },
            {
              key: "signups",
              count: todaySignups,
              label: pick(copy.signups) + (todaySignups === NEW_USERS_SAMPLE ? "+" : ""),
              hint: stale > 0 ? `${stale} ${pick(copy.stale)}` : undefined,
              href: "/tiramisu/users",
              tone: "info",
            },
          ];
          const load = health.data ? summarizeLoad(health.data.host.load, health.data.cpuCount) : null;
          const level: LoadLevel = health.data?.stale ? "unknown" : load?.level ?? "unknown";

          return (
            <div className="space-y-6">
              <Section title={pick(copy.todo)}>
                <TodoList rows={rows} allClear={pick(copy.allClear)} />
              </Section>

              <section aria-label={pick(copy.keyNumbers)} className="adm-stats">
                <StatCard href="/tiramisu/users" icon={<UserCheck size={14} />} label={pick(copy.activeAccounts)} value={c.active_users} />
                {!internalMode && (
                  <StatCard
                    href="/tiramisu/invoices?status=paid"
                    icon={<Receipt size={14} />}
                    label={pick(copy.revenue)}
                    value={fx ? `${formatPrice(fx.monthTotalTry, lang, "TRY")} · ${formatPrice(fx.monthTotalUsd, lang, "USD")}` : formatPrice(num(c.revenue_month), lang, "TRY")}
                  />
                )}
                <StatCard
                  href="/tiramisu/resource-usage"
                  icon={<Activity size={14} />}
                  label={pick(copy.health)}
                  value={health.data || health.error ? t(HEALTH_KEY[level]) : "…"}
                  tone={HEALTH_TONE[level]}
                />
                <StatCard href="/tiramisu/deployments?status=live" icon={<Rocket size={14} />} label={pick(copy.live)} value={c.live_deployments} />
              </section>

              <Link to="/tiramisu/stats" className="inline-flex items-center gap-1.5 text-xs font-medium text-panel-muted hover:text-fg">
                {pick(STATS_LABEL)}: {pick(copy.more).toLocaleLowerCase(lang)}
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          );
        }}
      </AsyncSection>
    </div>
  );
}
