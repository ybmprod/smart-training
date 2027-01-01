import { NextResponse, type NextRequest } from "next/server";
import { parseJsonBody, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { startSessionForUser } from "@/infrastructure/auth/ServerSession";
import { registerSchema } from "@/application/validation/InputSchemas";
import { registerTrainee } from "@/application/AuthService";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "auth-register", 5, 15 * 60 * 1000);
    const input = await parseJsonBody(request, registerSchema);
    const user = await registerTrainee(input);
    await startSessionForUser(user);
    return NextResponse.json({ ok: true, next: "/trainee" }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
