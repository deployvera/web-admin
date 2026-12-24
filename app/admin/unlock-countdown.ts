const MINUTE_MS = 60_000;

/** Kalan süre: dakikalar, son dakikada saniye ("42 sn"); süre bitmişse "0 dk". */
export function unlockCountdownLabel(ms: number): string {
  if (!(ms > 0)) return "0 dk";
  if (ms < MINUTE_MS) return `${Math.ceil(ms / 1000)} sn`;
  return `${Math.ceil(ms / MINUTE_MS)} dk`;
}

/** Rozetin bir sonraki yenilenme gecikmesi: son dakikada saniyelik, öncesinde 5 sn. */
export function unlockCountdownTickMs(ms: number): number {
  return ms > 0 && ms < MINUTE_MS ? 1_000 : 5_000;
}
