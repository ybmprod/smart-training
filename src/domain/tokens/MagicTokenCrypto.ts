import crypto from "node:crypto";

export type MagicTokenScopeValue = "QUOTA_RECONFIRM" | "WEEK1_CONFIRM" | "WEEKLY_BATCH";

export const DEFAULT_MAGIC_TOKEN_TTL_DAYS = 7;

export function generateRawMagicToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashMagicToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function computeMagicTokenExpiry(now: Date, ttlDays = DEFAULT_MAGIC_TOKEN_TTL_DAYS): Date {
  return new Date(now.getTime() + ttlDays * 86_400_000);
}

export interface MagicTokenState {
  scope: MagicTokenScopeValue;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
}

export function evaluateMagicTokenAccess(
  token: MagicTokenState | null,
  expectedScope: MagicTokenScopeValue | null,
  now: Date
): { usable: boolean; reason?: "INVALID" | "EXPIRED" | "USED" | "REVOKED" | "WRONG_SCOPE" } {
  if (!token) return { usable: false, reason: "INVALID" };
  if (token.revokedAt) return { usable: false, reason: "REVOKED" };
  if (token.usedAt) return { usable: false, reason: "USED" };
  if (token.expiresAt.getTime() <= now.getTime()) return { usable: false, reason: "EXPIRED" };
  if (expectedScope && token.scope !== expectedScope) {
    return { usable: false, reason: "WRONG_SCOPE" };
  }
  return { usable: true };
}
