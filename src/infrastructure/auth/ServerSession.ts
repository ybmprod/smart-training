import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/infrastructure/db/PrismaClient";
import { shouldUseSecureCookies } from "@/infrastructure/config/RuntimeConfig";
import {
  SESSION_COOKIE_NAME,
  sessionTtlSeconds,
  signSessionToken,
  verifySessionToken,
} from "./SessionToken";
import type { UserRole } from "@/generated/prisma";

async function loadSessionUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    include: { traineeProfile: true },
  });
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof loadSessionUser>>>;

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;
  const claims = await verifySessionToken(rawToken);
  if (!claims) return null;
  const user = await loadSessionUser(claims.userId);
  if (!user) return null;
  if (user.tokenVersion !== claims.tokenVersion || user.role !== claims.role) return null;
  return user;
});

export async function startSessionForUser(user: {
  id: string;
  role: UserRole;
  tokenVersion: number;
  polytechnicId: string | null;
}): Promise<void> {
  const token = await signSessionToken({
    userId: user.id,
    role: user.role,
    tokenVersion: user.tokenVersion,
    polytechnicId: user.polytechnicId,
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookies(),
    path: "/",
    maxAge: sessionTtlSeconds(user.role),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookies(),
    path: "/",
    maxAge: 0,
  });
}
