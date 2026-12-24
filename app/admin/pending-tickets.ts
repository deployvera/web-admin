import { useEffect, useRef, useState } from "react";
import { api, type ApiTicket } from "../api/client";
import { useApi, usePolling } from "../api/use-api";

/**
 * Yanıt bekleyen destek talepleri (admin henüz yanıtlamadı). Kenar çubuğu rozeti,
 * genel bakış uyarısı ve talep listesi bu tek veri kaynağını paylaşır.
 */
export const PENDING_TICKET_STATUS = "WAITING_SUPPORT" as const;

export const isPendingTicket = (ticket: Pick<ApiTicket, "status">) =>
  ticket.status === PENDING_TICKET_STATUS;

const ticketTime = (ticket: ApiTicket) => {
  const ms = new Date(ticket.updated_at).getTime();
  return Number.isFinite(ms) ? ms : 0;
};

/** Bekleyenler en eskiden en yeniye üstte; diğer talepler kendi sırasını korur. */
export function sortPendingFirst(tickets: readonly ApiTicket[]): ApiTicket[] {
  return [...tickets].sort((a, b) => {
    const pendingA = isPendingTicket(a);
    const pendingB = isPendingTicket(b);
    if (pendingA !== pendingB) return pendingA ? -1 : 1;
    if (!pendingA) return 0;
    const timeA = ticketTime(a);
    const timeB = ticketTime(b);
    return timeA === timeB ? 0 : timeA < timeB ? -1 : 1;
  });
}

/** En eski bekleyen talebin zamanı (bekleme süresi için). */
export function oldestPendingAt(tickets: readonly ApiTicket[] | null | undefined): string | null {
  let oldest: ApiTicket | null = null;
  for (const ticket of tickets ?? []) {
    if (!oldest || ticketTime(ticket) < ticketTime(oldest)) oldest = ticket;
  }
  return oldest?.updated_at ?? null;
}

/**
 * Yanıt bekleyen talepleri 30 sn'de bir yeniler. `pulse`, sayı artınca kısa süre
 * true olur; rozet bu anda nabız animasyonu oynatır.
 */
export function usePendingTickets() {
  const state = useApi(
    () => api.adminTickets(PENDING_TICKET_STATUS).then((result) => result.tickets),
    [],
  );
  usePolling(() => void state.refresh(), 30_000);

  const count = state.data ? state.data.length : null;
  const [pulse, setPulse] = useState(false);
  const previous = useRef<number | null>(null);

  useEffect(() => {
    if (count === null) return;
    const before = previous.current;
    previous.current = count;
    if (before === null || count <= before) {
      setPulse(false);
      return;
    }
    setPulse(true);
    const timer = window.setTimeout(() => setPulse(false), 6000);
    return () => window.clearTimeout(timer);
  }, [count]);

  return { ...state, count, pulse };
}

export const pendingCopy = {
  title: (n: number) => ({
    tr: `${n} destek talebi yanıt bekliyor`,
    en: `${n} support ticket(s) awaiting reply`,
    de: `${n} Support-Ticket(s) warten auf Antwort`,
    fr: `${n} ticket(s) de support en attente de réponse`,
    zh: `${n} 个支持工单待回复`,
  }),
  oldest: (ago: string) => ({
    tr: `En eski talep: ${ago}`,
    en: `Oldest request: ${ago}`,
    de: `Ältestes Ticket: ${ago}`,
    fr: `Demande la plus ancienne : ${ago}`,
    zh: `最早的工单：${ago}`,
  }),
  cta: { tr: "Bekleyenleri gör", en: "View pending", de: "Wartende anzeigen", fr: "Voir en attente", zh: "查看待回复" },
  rowLabel: { tr: "Yanıt bekliyor", en: "Awaiting reply", de: "Wartet auf Antwort", fr: "En attente de réponse", zh: "待回复" },
  onlyPending: { tr: "Yalnız yanıt bekleyenler", en: "Awaiting reply only", de: "Nur wartende", fr: "En attente uniquement", zh: "仅待回复" },
  showAll: { tr: "Tüm talepleri göster", en: "Show all tickets", de: "Alle Tickets anzeigen", fr: "Afficher tous les tickets", zh: "显示全部工单" },
};

/** MCP (yapay zekâ) geri bildirimi: `source = MCP` olan talepler, db/179. */
export const isMcpFeedback = (ticket: Pick<ApiTicket, "source">) => ticket.source === "MCP";

export const mcpFeedbackCopy = {
  filterOn: { tr: "Yalnız MCP geri bildirimi", en: "MCP feedback only", de: "Nur MCP-Feedback", fr: "Retours MCP uniquement", zh: "仅 MCP 反馈" },
  filterOff: { tr: "MCP filtresini kaldır", en: "Clear MCP filter", de: "MCP-Filter entfernen", fr: "Retirer le filtre MCP", zh: "清除 MCP 筛选" },
  tag: { tr: "MCP geri bildirimi", en: "MCP feedback", de: "MCP-Feedback", fr: "Retour MCP", zh: "MCP 反馈" },
  kinds: {
    bug: { tr: "Hata", en: "Bug", de: "Fehler", fr: "Bogue", zh: "缺陷" },
    friction: { tr: "Sürtünme", en: "Friction", de: "Reibung", fr: "Friction", zh: "使用阻力" },
    suggestion: { tr: "Öneri", en: "Suggestion", de: "Vorschlag", fr: "Suggestion", zh: "建议" },
    docs_gap: { tr: "Doküman eksiği", en: "Docs gap", de: "Doku-Lücke", fr: "Doc manquante", zh: "文档缺失" },
    feature_request: { tr: "Özellik isteği", en: "Feature request", de: "Funktionswunsch", fr: "Demande de fonction", zh: "功能请求" },
    praise: { tr: "Memnuniyet", en: "Praise", de: "Lob", fr: "Compliment", zh: "好评" },
  },
  severities: {
    low: { tr: "Düşük", en: "Low", de: "Niedrig", fr: "Faible", zh: "低" },
    medium: { tr: "Orta", en: "Medium", de: "Mittel", fr: "Moyen", zh: "中" },
    high: { tr: "Yüksek", en: "High", de: "Hoch", fr: "Élevée", zh: "高" },
  },
} as const;
