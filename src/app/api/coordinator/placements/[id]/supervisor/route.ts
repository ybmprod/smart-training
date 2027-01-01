import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { reassignSupervisorSchema } from "@/application/validation/InputSchemas";
import { reassignSupervisor } from "@/application/CoordinatorService";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceRateLimit(request, "coordinator-supervisor", 30, 10 * 60 * 1000);
    const user = await requireApiRole(["COORDINATOR"]);
    const { id } = await context.params;
    const input = await parseJsonBody(request, reassignSupervisorSchema);
    const placement = await reassignSupervisor(id, input, {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      polytechnicId: user.polytechnicId,
    });
    return NextResponse.json({
      ok: true,
      placementId: placement.id,
      supervisorName: placement.supervisorName,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
