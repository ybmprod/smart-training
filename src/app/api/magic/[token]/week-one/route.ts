import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit, getClientIp } from "@/infrastructure/security/RateLimiter";
import { confirmWeekOneSchema } from "@/application/validation/InputSchemas";
import { confirmWeekOneViaMagicLink } from "@/application/WeekOneConfirmationService";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    enforceRateLimit(request, "magic-action", 40, 5 * 60 * 1000);
    const { token } = await context.params;
    const input = await parseJsonBody(request, confirmWeekOneSchema);
    const result = await confirmWeekOneViaMagicLink({
      rawToken: token,
      indemnityConfirmed: input.indemnityConfirmed,
      indemnityReference: input.indemnityReference,
      actorIp: getClientIp(request),
      actorUserAgent: request.headers.get("user-agent") ?? "Unknown",
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return errorResponse(error);
  }
}
