import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { weeklyLogSaveSchema } from "@/application/validation/InputSchemas";
import { saveWeeklyLog } from "@/application/WeeklyLogService";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "trainee-log", 40, 10 * 60 * 1000);
    const user = await requireApiRole(["TRAINEE"]);
    const input = await parseJsonBody(request, weeklyLogSaveSchema);
    const result = await saveWeeklyLog(user.id, input);
    return NextResponse.json(
      {
        ok: true,
        submitted: result.submitted,
        log: {
          id: result.log.id,
          weekNumber: result.log.weekNumber,
          state: result.log.state,
          workStatus: result.log.workStatus,
        },
        magicLinkPreview: result.magicLinkPreview,
        linkExpiresAt: result.linkExpiresAt,
        emailDelivered: result.emailDelivered,
      },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
