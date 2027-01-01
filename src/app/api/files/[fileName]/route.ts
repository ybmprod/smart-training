import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { getSessionUser } from "@/infrastructure/auth/ServerSession";
import { readStoredFile } from "@/infrastructure/storage/EvidenceStorage";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ fileName: string }> }
) {
  try {
    enforceRateLimit(request, "file-download", 120, 10 * 60 * 1000);
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to continue.", code: "UNAUTHENTICATED" }, { status: 401 });
    }
    const { fileName } = await context.params;
    const stored = await readStoredFile(fileName);
    if (!stored) return NextResponse.json({ error: "File not found.", code: "NOT_FOUND" }, { status: 404 });
    const isPrivileged = user.role === "COORDINATOR" || user.role === "BOARD_ADMIN";
    if (!isPrivileged && stored.meta.ownerUserId !== user.id) {
      return NextResponse.json({ error: "File not found.", code: "NOT_FOUND" }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(stored.buffer), {
      status: 200,
      headers: {
        "Content-Type": stored.meta.contentType,
        "Content-Length": String(stored.buffer.length),
        "Content-Disposition": `inline; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
