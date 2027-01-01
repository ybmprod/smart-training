import { NextResponse, type NextRequest } from "next/server";
import { AppError, errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { saveUploadedFile } from "@/infrastructure/storage/EvidenceStorage";

const ALLOWED_PURPOSES = new Set(["evidence", "cv", "letter"]);

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "file-upload", 20, 10 * 60 * 1000);
    const user = await requireApiRole(["TRAINEE"]);
    const formData = await request.formData();
    const file = formData.get("file");
    const purpose = formData.get("purpose");
    if (!(file instanceof File)) throw new AppError(400, "Select a file to upload.", "UPLOAD_MISSING");
    if (typeof purpose !== "string" || !ALLOWED_PURPOSES.has(purpose)) {
      throw new AppError(400, "Choose a valid upload purpose.", "UPLOAD_PURPOSE");
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await saveUploadedFile({
      buffer,
      originalName: file.name,
      ownerUserId: user.id,
      purpose,
    });
    return NextResponse.json({ ok: true, ...saved }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
