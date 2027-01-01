import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit, getClientIp } from "@/infrastructure/security/RateLimiter";
import { quotaReconfirmSchema } from "@/application/validation/InputSchemas";
import { confirmQuotaViaMagicLink } from "@/application/MagicLinkService";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    enforceRateLimit(request, "magic-action", 40, 5 * 60 * 1000);
    const { token } = await context.params;
    const input = await parseJsonBody(request, quotaReconfirmSchema);
    const result = await confirmQuotaViaMagicLink({
      rawToken: token,
      confirmation: input,
      actorIp: getClientIp(request),
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return errorResponse(error);
  }
}
