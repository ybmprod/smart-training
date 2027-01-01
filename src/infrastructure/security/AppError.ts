import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = "REQUEST_FAILED",
    public readonly details?: unknown,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    const headers: Record<string, string> = {};
    if (error.retryAfterSeconds) headers["Retry-After"] = String(error.retryAfterSeconds);
    return NextResponse.json(
      { error: error.message, code: error.code, ...(error.details ? { details: error.details } : {}) },
      { status: error.status, headers }
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Please correct the highlighted fields.",
        code: "VALIDATION_FAILED",
        details: error.issues.map((issue) => ({
          field: issue.path.join(".") || "form",
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }
  // Never echo raw error messages: Prisma errors can contain emails or other PII.
  console.error("[api] Unhandled error:", error instanceof Error ? error.name : "UnknownError");
  return NextResponse.json(
    { error: "Something went wrong. Please try again.", code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}

export async function parseJsonBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    throw new AppError(400, "Request body must be valid JSON.", "INVALID_JSON");
  }
  return schema.parse(payload);
}

export function assertFound<T>(value: T | null | undefined, message = "Record not found."): T {
  if (value === null || value === undefined) throw new AppError(404, message, "NOT_FOUND");
  return value;
}

export function isPrismaUniqueError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}
