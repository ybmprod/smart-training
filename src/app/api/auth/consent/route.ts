import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiSession } from "@/infrastructure/auth/Guards";
import { homeForRole } from "@/infrastructure/auth/PageGuards";
import { consentSchema } from "@/application/validation/InputSchemas";
import { acceptCurrentTerms } from "@/application/AuthService";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "auth-consent", 20, 10 * 60 * 1000);
    const user = await requireApiSession();
    await parseJsonBody(request, consentSchema);
    await acceptCurrentTerms(user.id, user.fullName);
    return NextResponse.json({ ok: true, next: homeForRole(user.role) });
  } catch (error) {
    return errorResponse(error);
  }
}
