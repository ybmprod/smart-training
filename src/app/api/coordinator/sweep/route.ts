import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { sweepExpiredApplications, sweepExpiredPauses } from "@/application/PlacementService";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "coordinator-sweep", 10, 10 * 60 * 1000);
    await requireApiRole(["COORDINATOR"]);
    const now = new Date();
    const [expiredApplications, resumedCountdowns] = await Promise.all([
      sweepExpiredApplications(now),
      sweepExpiredPauses(now),
    ]);
    return NextResponse.json({ ok: true, expiredApplications, resumedCountdowns });
  } catch (error) {
    return errorResponse(error);
  }
}
