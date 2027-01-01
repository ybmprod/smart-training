import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { complianceSchema } from "@/application/validation/InputSchemas";
import { updateTraineeCompliance } from "@/application/CoordinatorService";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceRateLimit(request, "coordinator-compliance", 60, 10 * 60 * 1000);
    const user = await requireApiRole(["COORDINATOR"]);
    const { id } = await context.params;
    const input = await parseJsonBody(request, complianceSchema);
    const result = await updateTraineeCompliance(id, input, {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      polytechnicId: user.polytechnicId,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return errorResponse(error);
  }
}
