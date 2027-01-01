import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/infrastructure/security/AppError";
import { enforceRateLimit } from "@/infrastructure/security/RateLimiter";
import { requireApiRole } from "@/infrastructure/auth/Guards";
import { buildZimdefRosterCsv, recordZimdefRosterExport } from "@/application/CoordinatorService";

export async function GET(request: NextRequest) {
  try {
    enforceRateLimit(request, "coordinator-zimdef", 20, 10 * 60 * 1000);
    const user = await requireApiRole(["COORDINATOR"]);
    const { csv, rowCount } = await buildZimdefRosterCsv();
    await recordZimdefRosterExport(
      { id: user.id, fullName: user.fullName, role: user.role, polytechnicId: user.polytechnicId },
      rowCount
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="Smart-OJET-ZIMDEF-Roster.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
