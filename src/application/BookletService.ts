import { prisma } from "@/infrastructure/db/PrismaClient";
import { AppError } from "@/infrastructure/security/AppError";
import {
  computeBookletVerificationHash,
  evaluateBookletEligibility,
} from "@/domain/logbook/WeeklyLogRules";
import { loadTraineeProfileForUser } from "@/application/PlacementService";
import { asStringArray, requiredWeeksForProgram } from "@/application/WeeklyLogService";

const MS_PER_MONTH = 30.4375 * 86_400_000;

export function elapsedWholeMonths(startDate: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - startDate.getTime()) / MS_PER_MONTH));
}

export async function getTraineeBookletData(userId: string, now = new Date()) {
  const profile = await loadTraineeProfileForUser(userId);
  if (!profile) throw new AppError(403, "Trainee profile not found.", "PROFILE_MISSING");
  const placement = profile.placement
    ? await prisma.placement.findUnique({
        where: { id: profile.placement.id },
        include: {
          hostOrg: true,
          weeklyLogs: { orderBy: { weekNumber: "asc" } },
        },
      })
    : null;

  const logs = placement?.weeklyLogs ?? [];
  const approvedLogs = logs.filter((log) => log.state === "APPROVED" && log.approvedHash);
  const approvedWeeksCount = approvedLogs.length;
  const elapsedMonths = placement ? elapsedWholeMonths(placement.startDate, now) : 0;
  const duration = profile.program.ojetDurationMonths === 6 ? 6 : 12;
  const domainResult = evaluateBookletEligibility({
    ojetDurationMonths: duration,
    approvedWeeksCount,
    elapsedMonths,
    assessmentCount: placement?.assessmentCount ?? 0,
    examFeeCleared: profile.examFeeCleared,
  });

  const extraMissingGates: string[] = [];
  if (!placement || (placement.status !== "ACTIVE" && placement.status !== "COMPLETED")) {
    extraMissingGates.push("Confirmed active or completed placement");
  }
  if (!placement || !placement.zimdefIndemnityConfirmedAt) {
    extraMissingGates.push("ZIMDEF indemnity confirmation");
  }
  const missingGates = [...extraMissingGates, ...domainResult.missingGates];
  const eligible = missingGates.length === 0;

  const moduleCoverage = asStringArray(profile.program.modulesJson).map((moduleName) => {
    const weeks = approvedLogs
      .filter((log) => asStringArray(log.moduleTagsJson).includes(moduleName))
      .map((log) => log.weekNumber);
    return { module: moduleName, weeks, covered: weeks.length > 0 };
  });
  const verificationHash = computeBookletVerificationHash(
    profile.regNumber,
    approvedLogs.map((log) => log.approvedHash ?? "")
  );

  return {
    eligible,
    missingGates,
    requiredMonths: domainResult.requiredMonths,
    requiredWeeks: requiredWeeksForProgram(profile.program.ojetDurationMonths),
    elapsedMonths,
    approvedWeeksCount,
    approvedLogs,
    moduleCoverage,
    verificationHash,
    profile,
    placement,
    now,
  };
}
