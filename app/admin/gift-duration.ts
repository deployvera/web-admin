/** Ücretsiz hizmet süresi: API'nin `duration` + `amount` alanlarına çevrilir (aralıklar API/SQL ile aynı). */
export type GiftUnit = "MONTHS" | "YEARS" | "LIFETIME";

export const GIFT_LIMITS: Record<Exclude<GiftUnit, "LIFETIME">, { min: number; max: number }> = {
  MONTHS: { min: 1, max: 36 },
  YEARS: { min: 1, max: 3 },
};

export type GiftDuration = { duration: GiftUnit; amount?: number };

/** Geçersizse null; süresiz için amount gönderilmez. */
export function giftDuration(unit: GiftUnit, rawAmount: string | number): GiftDuration | null {
  if (unit === "LIFETIME") return { duration: "LIFETIME" };
  const amount = typeof rawAmount === "number" ? rawAmount : Number(String(rawAmount).trim());
  const { min, max } = GIFT_LIMITS[unit];
  if (!Number.isInteger(amount) || amount < min || amount > max) return null;
  return { duration: unit, amount };
}
