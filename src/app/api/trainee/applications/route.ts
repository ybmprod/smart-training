import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { applicationCreateSchema } from "@/application/validation/InputSchemas";
import { createApplication } from "@/application/PlacementService";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "trainee-application", 30, 10 * 60 * 1000);
    const user = await requireApiRole(["TRAINEE"]);
    const input = await parseJsonBody(request, applicationCreateSchema);
    const application = await createApplication(user.id, input);
    return NextResponse.json(
      {
        ok: true,
        application: {
          id: application.id,
          channel: application.channel,
          status: application.status,
          expiresAt: application.expiresAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
