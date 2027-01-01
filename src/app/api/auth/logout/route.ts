import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { clearSessionCookie, getSessionUser } from "@/infrastructure/auth/ServerSession";
import { revokeUserSessions } from "@/application/AuthService";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "auth-logout", 30, 5 * 60 * 1000);
    const user = await getSessionUser();
    if (user) await revokeUserSessions(user.id, user.fullName);
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
