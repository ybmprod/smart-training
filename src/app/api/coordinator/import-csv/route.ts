import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { importCsvSchema } from "@/application/validation/InputSchemas";
import { importTraineeCsv } from "@/application/CoordinatorService";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "coordinator-import", 10, 15 * 60 * 1000);
    const user = await requireApiRole(["COORDINATOR"]);
    const input = await parseJsonBody(request, importCsvSchema);
    const result = await importTraineeCsv(input.csvText, {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      polytechnicId: user.polytechnicId,
    });
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
