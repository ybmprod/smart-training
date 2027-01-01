import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import {
  SESSION_COOKIE_NAME,
  sessionTtlSeconds,
  signSessionToken,
  verifySessionToken,
  type SessionClaims,
} from "@/infrastructure/auth/SessionToken";
import { PASSWORD_MIN_LENGTH, hashPassword, verifyPassword } from "@/infrastructure/auth/PasswordHasher";
import {
  checkRateLimit,
  enforceRateLimit,
  getClientIp,
  getClientKey,
  resetRateLimiterForTests,
} from "@/infrastructure/security/RateLimiter";
import { AppError } from "@/infrastructure/security/AppError";
import { getAppUrl, isLocalPilotMode, shouldUseSecureCookies } from "@/infrastructure/config/RuntimeConfig";

const TEST_SECRET = "unit-test-session-secret-that-is-long-enough-123456";
const ORIGINAL_SECRET = process.env.AUTH_SECRET;

const traineeClaims: SessionClaims = {
  userId: "user-trainee-1",
  role: "TRAINEE",
  tokenVersion: 2,
  polytechnicId: "poly-1",
};

async function signRaw(
  claims: Record<string, unknown>,
  options: { secret?: string; issuer?: string; audience?: string; expiresAt?: number } = {}
): Promise<string> {
  const secret = new TextEncoder().encode(options.secret ?? TEST_SECRET);
  let builder = new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(typeof claims.userId === "string" ? claims.userId : "user-x")
    .setIssuer(options.issuer ?? "smart-ojet")
    .setAudience(options.audience ?? "smart-ojet-portal")
    .setIssuedAt();
  builder = builder.setExpirationTime(options.expiresAt ?? Math.floor(Date.now() / 1000) + 3600);
  return builder.sign(secret);
}

describe("Session tokens", () => {
  beforeAll(() => {
    process.env.AUTH_SECRET = TEST_SECRET;
  });

  afterAll(() => {
    if (ORIGINAL_SECRET === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = ORIGINAL_SECRET;
  });

  it("uses separate 24-hour trainee and 4-hour staff lifetimes and an httpOnly cookie name", () => {
    expect(sessionTtlSeconds("TRAINEE")).toBe(86_400);
    expect(sessionTtlSeconds("COORDINATOR")).toBe(14_400);
    expect(sessionTtlSeconds("BOARD_ADMIN")).toBe(14_400);
    expect(SESSION_COOKIE_NAME).toBe("ojet_session");
  });

  it("signs and verifies a round-tripped session payload", async () => {
    const token = await signSessionToken(traineeClaims);
    expect(token.split(".")).toHaveLength(3);
    expect(token).not.toContain(TEST_SECRET);
    expect(await verifySessionToken(token)).toEqual(traineeClaims);

    const staff = await signSessionToken({
      userId: "user-coord-1",
      role: "COORDINATOR",
      tokenVersion: 0,
      polytechnicId: null,
    });
    expect(await verifySessionToken(staff)).toEqual({
      userId: "user-coord-1",
      role: "COORDINATOR",
      tokenVersion: 0,
      polytechnicId: null,
    });
  });

  it("rejects tampered, foreign-key, wrong-issuer, wrong-audience, and expired tokens", async () => {
    const token = await signSessionToken(traineeClaims);
    const [header, payload, signature] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ ...JSON.parse(Buffer.from(payload, "base64url").toString("utf8")), role: "BOARD_ADMIN" })
    ).toString("base64url");
    expect(await verifySessionToken(`${header}.${tamperedPayload}.${signature}`)).toBeNull();
    expect(await verifySessionToken(`${token}x`)).toBeNull();
    expect(await verifySessionToken("not-a-jwt")).toBeNull();

    const claims = { role: "TRAINEE", tokenVersion: 1, polytechnicId: "poly-1" };
    expect(await verifySessionToken(await signRaw(claims, { secret: "another-secret-that-is-at-least-thirty-two-chars" }))).toBeNull();
    expect(await verifySessionToken(await signRaw(claims, { issuer: "evil-issuer" }))).toBeNull();
    expect(await verifySessionToken(await signRaw(claims, { audience: "other-audience" }))).toBeNull();
    expect(await verifySessionToken(await signRaw(claims, { expiresAt: Math.floor(Date.now() / 1000) - 30 }))).toBeNull();
  });

  it("rejects tokens with unknown roles or malformed token versions", async () => {
    const base = { tokenVersion: 1, polytechnicId: "poly-1" };
    expect(await verifySessionToken(await signRaw({ ...base, role: "SUPER_ADMIN" }))).toBeNull();
    expect(await verifySessionToken(await signRaw({ ...base }))).toBeNull();
    expect(await verifySessionToken(await signRaw({ ...base, role: "TRAINEE", tokenVersion: "1" }))).toBeNull();
    expect(await verifySessionToken(await signRaw({ ...base, role: "TRAINEE", tokenVersion: 1.5 }))).toBeNull();
  });

  it("refuses to sign when AUTH_SECRET is missing or too short", async () => {
    const previous = process.env.AUTH_SECRET;
    try {
      process.env.AUTH_SECRET = "too-short";
      await expect(signSessionToken(traineeClaims)).rejects.toThrow("AUTH_SECRET must be at least 32 characters.");
      delete process.env.AUTH_SECRET;
      await expect(signSessionToken(traineeClaims)).rejects.toThrow("AUTH_SECRET must be at least 32 characters.");
    } finally {
      process.env.AUTH_SECRET = previous;
    }
  });
});

describe("Runtime configuration", () => {
  const keys = ["APP_URL", "COOKIE_SECURE", "LOCAL_PILOT_MODE", "NODE_ENV"] as const;
  const original: Record<string, string | undefined> = {};
  const env = process.env as Record<string, string | undefined>;
  for (const key of keys) original[key] = env[key];

  afterAll(() => {
    for (const key of keys) {
      if (original[key] === undefined) delete env[key];
      else env[key] = original[key];
    }
  });

  it("trims the trailing slash from APP_URL", () => {
    process.env.APP_URL = "https://ojet.example.test///";
    expect(getAppUrl()).toBe("https://ojet.example.test");
    delete process.env.APP_URL;
    expect(getAppUrl()).toBe("http://localhost:3000");
  });

  it("marks session cookies Secure based on the public URL protocol, with explicit override", () => {
    delete process.env.COOKIE_SECURE;
    process.env.APP_URL = "https://ojet.example.test";
    expect(shouldUseSecureCookies()).toBe(true);
    process.env.APP_URL = "http://localhost:3000";
    expect(shouldUseSecureCookies()).toBe(false);
    process.env.COOKIE_SECURE = "true";
    expect(shouldUseSecureCookies()).toBe(true);
    process.env.APP_URL = "https://ojet.example.test";
    process.env.COOKIE_SECURE = "false";
    expect(shouldUseSecureCookies()).toBe(false);
    delete process.env.COOKIE_SECURE;
    delete process.env.APP_URL;
    const mutableEnv = process.env as Record<string, string | undefined>;
    mutableEnv.NODE_ENV = "production";
    expect(shouldUseSecureCookies()).toBe(true);
    mutableEnv.NODE_ENV = "development";
    expect(shouldUseSecureCookies()).toBe(false);
  });

  it("keeps local pilot previews disabled in production builds", () => {
    const mutableEnv = process.env as Record<string, string | undefined>;
    process.env.LOCAL_PILOT_MODE = "true";
    mutableEnv.NODE_ENV = "development";
    expect(isLocalPilotMode()).toBe(true);
    mutableEnv.NODE_ENV = "production";
    expect(isLocalPilotMode()).toBe(false);
    process.env.LOCAL_PILOT_MODE = "false";
    mutableEnv.NODE_ENV = "development";
    expect(isLocalPilotMode()).toBe(false);
  });
});

describe("Password hashing", () => {
  it("stores a salted bcrypt hash that never contains the plaintext", async () => {
    const password = "PilotLedger#2026";
    expect(PASSWORD_MIN_LENGTH).toBe(10);
    const hash = await hashPassword(password);
    expect(hash).not.toBe(password);
    expect(hash).not.toContain(password);
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword(password, hash)).toBe(true);
    expect(await verifyPassword("PilotLedger#2027", hash)).toBe(false);

    const secondHash = await hashPassword(password);
    expect(secondHash).not.toBe(hash);
  });
});

describe("Rate limiter", () => {
  beforeEach(() => {
    resetRateLimiterForTests();
  });

  it("allows up to the limit and blocks further requests with a retry delay", () => {
    const start = 1_800_000_000_000;
    expect(checkRateLimit("login:1.2.3.4", 3, 60_000, start)).toEqual({
      allowed: true,
      remaining: 2,
      retryAfterSeconds: 0,
    });
    expect(checkRateLimit("login:1.2.3.4", 3, 60_000, start + 1000).remaining).toBe(1);
    expect(checkRateLimit("login:1.2.3.4", 3, 60_000, start + 2000).remaining).toBe(0);

    const blocked = checkRateLimit("login:1.2.3.4", 3, 60_000, start + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(50);
  });

  it("keeps buckets isolated by key and reopens after the window elapses", () => {
    const start = 1_800_000_000_000;
    checkRateLimit("magic:1.1.1.1", 1, 1000, start);
    expect(checkRateLimit("magic:1.1.1.1", 1, 1000, start + 100).allowed).toBe(false);
    expect(checkRateLimit("magic:2.2.2.2", 1, 1000, start + 100).allowed).toBe(true);
    expect(checkRateLimit("magic:1.1.1.1", 1, 1000, start + 1000).allowed).toBe(true);
  });

  it("throws a 429 AppError with Retry-After metadata from enforceRateLimit", () => {
    const request = new Request("http://localhost/api/auth/login", {
      headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" },
    });
    enforceRateLimit(request, "login", 1, 60_000);
    let thrown: unknown;
    try {
      enforceRateLimit(request, "login", 1, 60_000);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(AppError);
    const appError = thrown as AppError;
    expect(appError.status).toBe(429);
    expect(appError.code).toBe("RATE_LIMITED");
    expect(appError.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("derives the client IP from forwarding headers and falls back to local", () => {
    const forwarded = new Request("http://localhost/", { headers: { "x-forwarded-for": " 198.51.100.7 , 10.0.0.1" } });
    const realIp = new Request("http://localhost/", { headers: { "x-real-ip": "192.0.2.44" } });
    const anonymous = new Request("http://localhost/");
    expect(getClientIp(forwarded)).toBe("198.51.100.7");
    expect(getClientIp(realIp)).toBe("192.0.2.44");
    expect(getClientIp(anonymous)).toBe("local");
    expect(getClientKey(forwarded, "magic-submit")).toBe("magic-submit:198.51.100.7");
  });
});
