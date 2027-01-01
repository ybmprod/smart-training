import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { reopenWeekSchema } from "@/application/validation/InputSchemas";
import { reopenApprovedWeek } from "@/application/WeeklyLogService";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceRateLimit(request, "coordinator-reopen", 30, 10 * 60 * 1000);
    const user = await requireApiRole(["COORDINATOR", "BOARD_ADMIN"]);
    const { id } = await context.params;
    const input = await parseJsonBody(request, reopenWeekSchema);
    const result = await reopenApprovedWeek({
      logId: id,
      note: input.note,
      actor: { id: user.id, fullName: user.fullName, role: user.role },
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return errorResponse(error);
  }
}
