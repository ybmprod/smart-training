import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAGIC_TOKEN_TTL_DAYS,
  computeMagicTokenExpiry,
  evaluateMagicTokenAccess,
  generateRawMagicToken,
  hashMagicToken,
  type MagicTokenState,
} from "@/domain/tokens/MagicTokenCrypto";

const NOW = new Date("2026-12-31T12:00:00.000Z");

function tokenState(overrides: Partial<MagicTokenState> = {}): MagicTokenState {
  return {
    scope: "WEEK1_CONFIRM",
    expiresAt: new Date(NOW.getTime() + 7 * 86_400_000),
    usedAt: null,
    revokedAt: null,
    ...overrides,
  };
}

describe("Zero-login magic token cryptography", () => {
  it("generates unpredictable url-safe 256-bit tokens", () => {
    const tokens = new Set(Array.from({ length: 50 }, () => generateRawMagicToken()));
    expect(tokens.size).toBe(50);
    for (const token of tokens) {
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(Buffer.from(token, "base64url")).toHaveLength(32);
    }
  });

  it("stores only a sha256 hex digest and never the raw token", () => {
    const raw = generateRawMagicToken();
    const hash = hashMagicToken(raw);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(crypto.createHash("sha256").update(raw).digest("hex"));
    expect(hash).not.toContain(raw);
    expect(hashMagicToken(raw)).toBe(hash);
    expect(hashMagicToken(`${raw}x`)).not.toBe(hash);
  });

  it("defaults expiry to seven days from creation", () => {
    expect(DEFAULT_MAGIC_TOKEN_TTL_DAYS).toBe(7);
    expect(computeMagicTokenExpiry(NOW).toISOString()).toBe("2027-01-07T12:00:00.000Z");
    expect(computeMagicTokenExpiry(NOW, 1).toISOString()).toBe("2027-01-01T12:00:00.000Z");
  });

  it("accepts a fresh, unused, unrevoked token with the matching scope", () => {
    expect(evaluateMagicTokenAccess(tokenState(), "WEEK1_CONFIRM", NOW)).toEqual({ usable: true });
    expect(evaluateMagicTokenAccess(tokenState(), null, NOW)).toEqual({ usable: true });
    expect(evaluateMagicTokenAccess(tokenState({ scope: "WEEKLY_BATCH" }), "WEEKLY_BATCH", NOW)).toEqual({ usable: true });
  });

  it("rejects unknown, revoked, used, expired, and wrong-scope tokens", () => {
    expect(evaluateMagicTokenAccess(null, "WEEK1_CONFIRM", NOW)).toEqual({ usable: false, reason: "INVALID" });
    expect(
      evaluateMagicTokenAccess(tokenState({ revokedAt: new Date(NOW.getTime() - 1000) }), "WEEK1_CONFIRM", NOW)
    ).toEqual({ usable: false, reason: "REVOKED" });
    expect(evaluateMagicTokenAccess(tokenState({ usedAt: new Date(NOW.getTime() - 1000) }), "WEEK1_CONFIRM", NOW)).toEqual({
      usable: false,
      reason: "USED",
    });
    expect(evaluateMagicTokenAccess(tokenState({ expiresAt: new Date(NOW.getTime()) }), "WEEK1_CONFIRM", NOW)).toEqual({
      usable: false,
      reason: "EXPIRED",
    });
    expect(evaluateMagicTokenAccess(tokenState({ expiresAt: new Date(NOW.getTime() - 1) }), "WEEK1_CONFIRM", NOW)).toEqual({
      usable: false,
      reason: "EXPIRED",
    });
    expect(evaluateMagicTokenAccess(tokenState(), "WEEKLY_BATCH", NOW)).toEqual({
      usable: false,
      reason: "WRONG_SCOPE",
    });
    expect(evaluateMagicTokenAccess(tokenState({ scope: "QUOTA_RECONFIRM" }), "WEEK1_CONFIRM", NOW)).toEqual({
      usable: false,
      reason: "WRONG_SCOPE",
    });
  });

  it("treats revoked as taking precedence over used and expiry", () => {
    const revokedAndUsed = tokenState({
      revokedAt: new Date(NOW.getTime() - 5000),
      usedAt: new Date(NOW.getTime() - 4000),
      expiresAt: new Date(NOW.getTime() - 3000),
    });
    expect(evaluateMagicTokenAccess(revokedAndUsed, "WEEK1_CONFIRM", NOW)).toEqual({
      usable: false,
      reason: "REVOKED",
    });
  });
});
