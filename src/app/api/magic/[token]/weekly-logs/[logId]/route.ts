import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit, getClientIp } from "@/infrastructure/security/RateLimiter";
import { weeklyBatchActionSchema } from "@/application/validation/InputSchemas";
import { reviewWeeklyLogViaMagicLink } from "@/application/MagicLinkService";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string; logId: string }> }
) {
  try {
    enforceRateLimit(request, "magic-action", 40, 5 * 60 * 1000);
    const { token, logId } = await context.params;
    const input = await parseJsonBody(request, weeklyBatchActionSchema);
    const result = await reviewWeeklyLogViaMagicLink({
      rawToken: token,
      logId,
      action: input,
      actorIp: getClientIp(request),
      actorUserAgent: request.headers.get("user-agent") ?? "Unknown",
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return errorResponse(error);
  }
}
