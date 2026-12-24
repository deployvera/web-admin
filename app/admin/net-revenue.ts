import type { AdminRevenueMonth } from "../api/client";

export type RevenueBasis = "net" | "gross";

const money = (value: string | number | null | undefined) => Number(value ?? 0) || 0;
const cents = (value: number) => Math.round(value * 100) / 100;

/** Bir satırın brüt tahsilatı, KDV'si ve tahmini Paddle komisyonu. Eski API alanları göndermezse 0 sayılır. */
export function revenueParts(row: Pick<AdminRevenueMonth, "paid_total" | "tax_total" | "fee_estimate">) {
  const gross = money(row.paid_total);
  const tax = money(row.tax_total);
  const fee = money(row.fee_estimate);
  return { gross, tax, fee, net: cents(Math.max(0, gross - tax - fee)) };
}

export const revenueAmount = (row: Pick<AdminRevenueMonth, "paid_total" | "tax_total" | "fee_estimate">, basis: RevenueBasis) =>
  basis === "net" ? revenueParts(row).net : revenueParts(row).gross;

/** Satırların toplamı (aynı para birimi varsayılır). */
export function sumRevenue(rows: ReadonlyArray<Pick<AdminRevenueMonth, "paid_total" | "tax_total" | "fee_estimate">>) {
  return rows.reduce(
    (total, row) => {
      const part = revenueParts(row);
      return { gross: cents(total.gross + part.gross), tax: cents(total.tax + part.tax), fee: cents(total.fee + part.fee), net: cents(total.net + part.net) };
    },
    { gross: 0, tax: 0, fee: 0, net: 0 },
  );
}

/**
 * İçinde bulunulan (UTC) ayda Paddle'ın kendi net kazancı (ödeme para biriminde, ör. $19.95).
 * Aydaki herhangi bir fatura Paddle kaydına bağlı değilse null: o zaman kesin değil, tahmin gösterilir.
 */
export function currentMonthPayout(
  rows: ReadonlyArray<Pick<AdminRevenueMonth, "month" | "payout_currency" | "payout_earnings">>,
  now: Date = new Date(),
): { currency: string; amount: number } | null {
  const key = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  let currency: string | null = null;
  let amount = 0;
  for (const row of rows) {
    const date = new Date(row.month);
    if (`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}` !== key) continue;
    if (row.payout_earnings == null || !row.payout_currency) return null;
    if (currency && currency !== row.payout_currency) return null;
    currency = row.payout_currency;
    amount = cents(amount + money(row.payout_earnings));
  }
  return currency ? { currency, amount } : null;
}

/** İçinde bulunulan (UTC) ayın para birimine göre net geliri. Yalnız geliri olan para birimleri döner. */
export function currentMonthNet(rows: ReadonlyArray<AdminRevenueMonth>, now: Date = new Date()): Record<string, number> {
  const key = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const result: Record<string, number> = {};
  for (const row of rows) {
    const date = new Date(row.month);
    if (`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}` !== key) continue;
    const net = revenueParts(row).net;
    if (net > 0) result[row.currency] = cents((result[row.currency] ?? 0) + net);
  }
  return result;
}
