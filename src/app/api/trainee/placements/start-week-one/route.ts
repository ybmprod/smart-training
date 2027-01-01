import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { startWeekOneSchema } from "@/application/validation/InputSchemas";
import { startWeekOne } from "@/application/PlacementService";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "week1-start", 8, 15 * 60 * 1000);
    const user = await requireApiRole(["TRAINEE"]);
    const input = await parseJsonBody(request, startWeekOneSchema);
    const result = await startWeekOne(user.id, input);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
