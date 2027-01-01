import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@/generated/prisma";

export const SESSION_COOKIE_NAME = "ojet_session";
const SESSION_ISSUER = "smart-ojet";
const SESSION_AUDIENCE = "smart-ojet-portal";

export interface SessionClaims {
  userId: string;
  role: UserRole;
  tokenVersion: number;
  polytechnicId: string | null;
}

function getSessionSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be at least 32 characters.");
  }
  return new TextEncoder().encode(secret);
}

export function sessionTtlSeconds(role: UserRole): number {
  return role === "TRAINEE" ? 24 * 60 * 60 : 4 * 60 * 60;
}

export async function signSessionToken(claims: SessionClaims): Promise<string> {
  const ttl = sessionTtlSeconds(claims.role);
  return new SignJWT({
    role: claims.role,
    tokenVersion: claims.tokenVersion,
    polytechnicId: claims.polytechnicId,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(claims.userId)
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(getSessionSecret());
}

export async function verifySessionToken(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), {
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
      algorithms: ["HS256"],
    });
    const role = payload.role;
    if (
      typeof payload.sub !== "string" ||
      (role !== "TRAINEE" && role !== "COORDINATOR" && role !== "BOARD_ADMIN") ||
      typeof payload.tokenVersion !== "number" ||
      !Number.isInteger(payload.tokenVersion)
    ) {
      return null;
    }
    const polytechnicId = typeof payload.polytechnicId === "string" ? payload.polytechnicId : null;
    return {
      userId: payload.sub,
      role,
      tokenVersion: payload.tokenVersion,
      polytechnicId,
    };
  } catch {
    return null;
  }
}
