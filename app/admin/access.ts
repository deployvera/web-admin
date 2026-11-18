export type AdminAccess = "needsMfa" | "locked" | "granted";

export function resolveAdminAccess(
  session: { mfaEnabled: boolean; unlocked: boolean },
  internalMode: boolean,
): AdminAccess {
  if (!internalMode && !session.mfaEnabled) return "needsMfa";
}
