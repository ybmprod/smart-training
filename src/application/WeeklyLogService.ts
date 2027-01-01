import type { UserRole } from "@/generated/prisma";
import { prisma } from "@/infrastructure/db/PrismaClient";
import { AppError } from "@/infrastructure/security/AppError";
import { captureProductEvent } from "@/infrastructure/analytics/PostHogAdapter";
import { maxAttendedDaysForWeek } from "@/domain/calendar/BusinessDays";
import {
  canTransitionWeeklyLog,
  isTraineeEditableState,
  validateWeeklyLogSubmission,
  type WeeklyLogStateValue,
} from "@/domain/logbook/WeeklyLogRules";
import { defaultWeekWindow, loadTraineeProfileForUser } from "@/application/PlacementService";
import { issueWeeklyBatchLink } from "@/application/MagicLinkService";
import type { weeklyLogSaveSchema } from "@/application/validation/InputSchemas";
import type { z } from "zod";

type WeeklyLogSaveInput = z.infer<typeof weeklyLogSaveSchema>;

export function requiredWeeksForProgram(ojetDurationMonths: number): number {
  return ojetDurationMonths === 6 ? 26 : 52;
}

export function currentWeekNumber(placementStart: Date, now: Date, requiredWeeks: number): number {
  const elapsedDays = Math.floor((now.getTime() - placementStart.getTime()) / 86_400_000);
  return Math.min(requiredWeeks, Math.max(1, Math.floor(Math.max(0, elapsedDays) / 7) + 1));
}

export function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export async function getTraineeLogbookData(userId: string, now = new Date()) {
  const profile = await loadTraineeProfileForUser(userId);
  const requiredWeeks = requiredWeeksForProgram(profile.program.ojetDurationMonths);
  const modules = asStringArray(profile.program.modulesJson);
  const logs = profile.placement
    ? await prisma.weeklyLog.findMany({
        where: { placementId: profile.placement.id },
        orderBy: { weekNumber: "asc" },
      })
    : [];
  const weekNumber = profile.placement
    ? currentWeekNumber(profile.placement.startDate, now, requiredWeeks)
    : 1;
  return { profile, requiredWeeks, modules, logs, currentWeek: weekNumber, now };
}

export interface SaveWeeklyLogResult {
  log: Awaited<ReturnType<typeof prisma.weeklyLog.create>>;
  submitted: boolean;
  magicLinkPreview: string | null;
  linkExpiresAt: Date | null;
  emailDelivered: boolean;
}

export async function saveWeeklyLog(userId: string, input: WeeklyLogSaveInput): Promise<SaveWeeklyLogResult> {
  const now = new Date();
  const profile = await loadTraineeProfileForUser(userId);
  if (!profile.placement) {
    throw new AppError(409, "Start Week 1 and receive supervisor confirmation before logging.", "NO_ACTIVE_PLACEMENT");
  }
  const placement = profile.placement;
  if (placement.status !== "ACTIVE") {
    throw new AppError(409, "Weekly logging unlocks once Week 1 is confirmed.", "PLACEMENT_NOT_ACTIVE");
  }

  const requiredWeeks = requiredWeeksForProgram(profile.program.ojetDurationMonths);
  const maxWeek = currentWeekNumber(placement.startDate, now, requiredWeeks);
  if (input.weekNumber > maxWeek) {
    throw new AppError(400, `You can only log up to Week ${maxWeek} at this point.`, "WEEK_NOT_OPEN");
  }

  const { startDate, endDate } = defaultWeekWindow(placement.startDate, input.weekNumber);
  const maxWorkingDays = maxAttendedDaysForWeek(startDate);
  const isWorked = input.workStatus === "WORKED";
  const normalized = {
    workStatus: input.workStatus,
    daysAttended: isWorked ? input.daysAttended : 0,
    moduleTags: isWorked ? input.moduleTags : [],
    summary: input.summary,
    toolsUsed: isWorked ? input.toolsUsed : "Not Applicable",
    lessonLearned: isWorked ? input.lessonLearned : "",
    evidenceUrls: input.evidenceUrls,
  };
  const validationErrors = validateWeeklyLogSubmission({ ...normalized, maxWorkingDays });
  if (validationErrors.length > 0) {
    throw new AppError(400, validationErrors[0], "LOG_VALIDATION_FAILED", validationErrors);
  }

  const existing = await prisma.weeklyLog.findUnique({
    where: { placementId_weekNumber: { placementId: placement.id, weekNumber: input.weekNumber } },
  });
  const currentState: WeeklyLogStateValue = existing?.state ?? "DRAFT";
  if (!isTraineeEditableState(currentState)) {
    const messages: Record<string, string> = {
      SUBMITTED: "This entry is submitted and locked while awaiting supervisor review.",
      APPROVED: "Approved entries are locked and cannot be edited.",
      MISSED: "Missed weeks can only be reopened by a coordinator.",
    };
    throw new AppError(409, messages[currentState] ?? "This entry can no longer be edited.", "LOG_LOCKED");
  }
  const nextState: WeeklyLogStateValue = input.submit ? "SUBMITTED" : currentState;
  if (input.submit && !canTransitionWeeklyLog(currentState, "SUBMITTED", "TRAINEE")) {
    throw new AppError(409, "This entry cannot be submitted from its current state.", "LOG_STATE_CONFLICT");
  }

  const content = {
    startDate,
    endDate,
    workStatus: normalized.workStatus,
    daysAttended: normalized.daysAttended,
    moduleTagsJson: normalized.moduleTags,
    summary: normalized.summary,
    toolsUsed: normalized.toolsUsed,
    lessonLearned: normalized.lessonLearned,
    evidenceUrlsJson: normalized.evidenceUrls,
  };

  const log = await prisma.$transaction(async (tx) => {
    let saved;
    if (existing) {
      const updated = await tx.weeklyLog.updateMany({
        where: { id: existing.id, state: currentState },
        data: {
          ...content,
          state: nextState,
          supervisorComment: input.submit ? null : existing.supervisorComment,
        },
      });
      if (updated.count !== 1) {
        throw new AppError(409, "This entry changed in another tab. Refresh and try again.", "LOG_STATE_CONFLICT");
      }
      saved = await tx.weeklyLog.findUniqueOrThrow({ where: { id: existing.id } });
    } else {
      saved = await tx.weeklyLog.create({
        data: { placementId: placement.id, weekNumber: input.weekNumber, ...content, state: nextState },
      });
    }
    await tx.auditSnapshot.create({
      data: {
        entityType: "WEEKLY_LOG",
        entityId: saved.id,
        action: input.submit ? "WEEKLY_LOG_SUBMITTED" : "WEEKLY_LOG_SAVED_DRAFT",
        payloadJson: { placementId: placement.id, weekNumber: saved.weekNumber, state: saved.state },
        actorLabel: profile.user.fullName,
        actorUserId: userId,
      },
    });
    return saved;
  });

  let magicLinkPreview: string | null = null;
  let linkExpiresAt: Date | null = null;
  let emailDelivered = false;
  if (input.submit) {
    try {
      const issued = await issueWeeklyBatchLink(placement.id, {
        id: userId,
        fullName: profile.user.fullName,
        role: "TRAINEE",
      });
      magicLinkPreview = issued.linkPreview;
      linkExpiresAt = issued.expiresAt;
      emailDelivered = issued.emailDelivered;
    } catch {
      // Email/link issuance must never roll back an already-committed log submission.
    }
  }
  void captureProductEvent({
    event: input.submit ? "weekly_log_submitted" : "weekly_log_draft_saved",
    distinctId: userId,
    properties: { weekNumber: log.weekNumber },
  });
  return { log, submitted: input.submit, magicLinkPreview, linkExpiresAt, emailDelivered };
}

export interface CoordinatorLogView {
  id: string;
  weekNumber: number;
  state: WeeklyLogStateValue;
  workStatus: string;
  daysAttended: number;
  summary: string;
  supervisorComment: string | null;
  approvedAt: Date | null;
  approvedByName: string | null;
  approvedHash: string | null;
  placementId: string;
  supervisorName: string;
  hostName: string;
  traineeName: string;
  regNumber: string;
  programTitle: string;
  programCode: string;
  updatedAt: Date;
}

export async function getCoordinatorLogs(): Promise<CoordinatorLogView[]> {
  const logs = await prisma.weeklyLog.findMany({
    where: { state: { in: ["SUBMITTED", "CHANGES_REQUESTED", "APPROVED"] } },
    orderBy: [{ state: "asc" }, { updatedAt: "desc" }],
    include: {
      placement: {
        include: {
          hostOrg: true,
          trainee: {
            include: {
              user: { select: { fullName: true } },
              program: { select: { title: true, hexcoCode: true } },
            },
          },
        },
      },
    },
  });
  return logs.map((log) => ({
    id: log.id,
    weekNumber: log.weekNumber,
    state: log.state,
    workStatus: log.workStatus,
    daysAttended: log.daysAttended,
    summary: log.summary,
    supervisorComment: log.supervisorComment,
    approvedAt: log.approvedAt,
    approvedByName: log.approvedByName,
    approvedHash: log.approvedHash,
    placementId: log.placementId,
    supervisorName: log.placement.supervisorName,
    hostName: log.placement.hostOrg.canonicalName,
    traineeName: log.placement.trainee.user.fullName,
    regNumber: log.placement.trainee.regNumber,
    programTitle: log.placement.trainee.program.title,
    programCode: log.placement.trainee.program.hexcoCode,
    updatedAt: log.updatedAt,
  }));
}

export async function reopenApprovedWeek(input: {
  logId: string;
  note: string;
  actor: { id: string; fullName: string; role: UserRole };
}): Promise<{ logId: string; weekNumber: number }> {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const log = await tx.weeklyLog.findUnique({
      where: { id: input.logId },
      include: { placement: { include: { trainee: true } } },
    });
    if (!log) throw new AppError(404, "Weekly log not found.", "NOT_FOUND");
    if (!canTransitionWeeklyLog(log.state, "CHANGES_REQUESTED", input.actor.role)) {
      throw new AppError(409, "Only coordinator or board admin can reopen an approved week.", "REOPEN_NOT_ALLOWED");
    }
    const priorSnapshot = {
      id: log.id,
      placementId: log.placementId,
      weekNumber: log.weekNumber,
      startDate: log.startDate.toISOString(),
      endDate: log.endDate.toISOString(),
      workStatus: log.workStatus,
      daysAttended: log.daysAttended,
      moduleTagsJson: log.moduleTagsJson,
      summary: log.summary,
      toolsUsed: log.toolsUsed,
      lessonLearned: log.lessonLearned,
      evidenceUrlsJson: log.evidenceUrlsJson,
      state: log.state,
      supervisorComment: log.supervisorComment,
      approvedHash: log.approvedHash,
      approvedByName: log.approvedByName,
      approvedByEmail: log.approvedByEmail,
      approvedAt: log.approvedAt?.toISOString() ?? null,
      approvedIp: log.approvedIp,
      approvedUserAgent: log.approvedUserAgent,
    };
    const updated = await tx.weeklyLog.updateMany({
      where: { id: log.id, state: "APPROVED" },
      data: {
        state: "CHANGES_REQUESTED",
        supervisorComment: `Reopened by coordinator: ${input.note}`,
        approvedHash: null,
        approvedByName: null,
        approvedByEmail: null,
        approvedAt: null,
        approvedIp: null,
        approvedUserAgent: null,
      },
    });
    if (updated.count !== 1) {
      throw new AppError(409, "This week changed in another session. Refresh and try again.", "REOPEN_CONFLICT");
    }
    await tx.auditSnapshot.create({
      data: {
        entityType: "WEEKLY_LOG",
        entityId: log.id,
        action: "APPROVED_WEEK_REOPENED",
        payloadJson: {
          reason: input.note,
          reopenedByRole: input.actor.role,
          reopenedAt: now.toISOString(),
          priorApprovedRow: priorSnapshot,
        },
        actorLabel: input.actor.fullName,
        actorUserId: input.actor.id,
      },
    });
    return { logId: log.id, weekNumber: log.weekNumber };
  });
}
