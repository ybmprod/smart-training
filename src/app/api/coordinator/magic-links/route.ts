import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { magicLinkRequestSchema } from "@/application/validation/InputSchemas";
import {
  issueQuotaReconfirmLink,
  issueWeeklyBatchLink,
} from "@/application/MagicLinkService";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "coordinator-magic-link", 30, 10 * 60 * 1000);
    const user = await requireApiRole(["COORDINATOR"]);
    const input = await parseJsonBody(request, magicLinkRequestSchema);
    const actor = {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      polytechnicId: user.polytechnicId,
    };
    const issued =
      input.kind === "WEEKLY_BATCH"
        ? await issueWeeklyBatchLink(input.placementId, actor)
        : await issueQuotaReconfirmLink(input.quotaId, actor);
    return NextResponse.json({ ok: true, ...issued }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
