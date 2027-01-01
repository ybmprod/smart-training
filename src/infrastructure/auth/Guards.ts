import type { UserRole } from "@/generated/prisma";
import { AppError } from "@/infrastructure/security/AppError";
import { getCurrentTermsVersion } from "@/infrastructure/config/RuntimeConfig";
import { getSessionUser, type SessionUser } from "./ServerSession";

export function hasCurrentConsent(user: Pick<SessionUser, "termsAcceptedAt" | "termsVersion">): boolean {
  return Boolean(user.termsAcceptedAt && user.termsVersion === getCurrentTermsVersion());
}

export async function requireApiSession(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AppError(401, "Please sign in to continue.", "UNAUTHENTICATED");
  return user;
}

export async function requireApiConsent(): Promise<SessionUser> {
  const user = await requireApiSession();
  if (!hasCurrentConsent(user)) {
    throw new AppError(403, "Please accept the current legal terms to continue.", "CONSENT_REQUIRED");
  }
  return user;
}

export async function requireApiRole(roles: UserRole[]): Promise<SessionUser> {
  const user = await requireApiConsent();
  if (!roles.includes(user.role)) {
    throw new AppError(403, "You do not have permission to perform this action.", "FORBIDDEN");
  }
  return user;
}

export function requireTraineeProfile(user: SessionUser): NonNullable<SessionUser["traineeProfile"]> {
  if (!user.traineeProfile) {
    throw new AppError(403, "Your trainee profile is not set up yet. Contact your coordinator.", "PROFILE_MISSING");
  }
  return user.traineeProfile;
}
