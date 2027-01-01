import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { checkInApplication } from "@/application/PlacementService";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceRateLimit(request, "trainee-application", 30, 10 * 60 * 1000);
    const user = await requireApiRole(["TRAINEE"]);
    const { id } = await context.params;
    const application = await checkInApplication(user.id, id);
    return NextResponse.json({ ok: true, lastCheckedInAt: application.lastCheckedInAt });
  } catch (error) {
    return errorResponse(error);
  }
}
