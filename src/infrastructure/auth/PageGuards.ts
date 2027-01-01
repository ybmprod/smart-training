import { redirect } from "next/navigation";
import type { UserRole } from "@/generated/prisma";
import { getSessionUser, type SessionUser } from "./ServerSession";
import { hasCurrentConsent } from "./Guards";

export function homeForRole(role: UserRole): string {
  if (role === "COORDINATOR") return "/coordinator";
  if (role === "BOARD_ADMIN") return "/admin";
  return "/trainee";
}

export async function requirePageUser(roles?: UserRole[], options?: { skipConsent?: boolean }): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!options?.skipConsent && !hasCurrentConsent(user)) redirect("/consent");
  if (roles && !roles.includes(user.role)) redirect(homeForRole(user.role));
  return user;
}
