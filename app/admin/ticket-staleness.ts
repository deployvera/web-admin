/** Yanıtlanıp bu kadar gün sessiz kalan talep "sessiz" sayılır; yönetici talepleri kapatmak zorunda değildir. */
export const QUIET_TICKET_DAYS = 7;

const DAY_MS = 86_400_000;

type TicketLike = { status: string; updated_at: string };

/** Yönetici yanıtladı (WAITING_CUSTOMER), müşteri QUIET_TICKET_DAYS gündür dönmedi. Bekleyen ve kapalı talepler sessiz değildir. */
export function isQuietTicket(ticket: TicketLike, now: number = Date.now()): boolean {
  if (ticket.status !== "WAITING_CUSTOMER") return false;
  const updated = new Date(ticket.updated_at).getTime();
  return Number.isFinite(updated) && now - updated >= QUIET_TICKET_DAYS * DAY_MS;
}
