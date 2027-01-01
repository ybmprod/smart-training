import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { startSessionForUser } from "@/infrastructure/auth/ServerSession";
import { homeForRole } from "@/infrastructure/auth/PageGuards";
import { loginSchema } from "@/application/validation/InputSchemas";
import { loginUser } from "@/application/AuthService";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "auth-login", 10, 5 * 60 * 1000);
    const input = await parseJsonBody(request, loginSchema);
    const { user, consentCurrent } = await loginUser(input);
    await startSessionForUser(user);
    return NextResponse.json({
      ok: true,
      role: user.role,
      next: consentCurrent ? homeForRole(user.role) : "/consent",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
