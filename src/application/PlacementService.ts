import { prisma } from "@/infrastructure/db/PrismaClient";
import { AppError } from "@/infrastructure/security/AppError";
import { getAppUrl, isLocalPilotMode } from "@/infrastructure/config/RuntimeConfig";
import { sendMagicLinkEmail } from "@/infrastructure/email/ResendAdapter";
import { captureProductEvent } from "@/infrastructure/analytics/PostHogAdapter";
import {
  addBusinessDays,
  maxAttendedDaysForWeek,
} from "@/domain/calendar/BusinessDays";
import {
  EXTERNAL_CHECKIN_BUSINESS_DAYS,
  IN_SYSTEM_EXPIRY_BUSINESS_DAYS,
  WEEK1_PAUSE_LIMIT_DAYS,
  canSubmitAnotherApplication,
  evaluateCountdown,
  isExternalCheckInOverdue,
  isWeekOnePauseExpired,
  type CountdownEvaluation,
} from "@/domain/placement/CountdownTiers";
import {
  COVER_NOTE_MAX_WORDS,
  COVER_NOTE_MIN_WORDS,
  isQuotaEligible,
  rankEligibleQuotas,
  validateCoverNoteWordCount,
  type QuotaCandidate,
  type RankedQuota,
  type TraineeMatchContext,
} from "@/domain/placement/QuotaMatcher";
import {
  computeMagicTokenExpiry,
  generateRawMagicToken,
  hashMagicToken,
} from "@/domain/tokens/MagicTokenCrypto";
import type { applicationCreateSchema, startWeekOneSchema } from "@/application/validation/InputSchemas";
import type { z } from "zod";

type ApplicationCreateInput = z.infer<typeof applicationCreateSchema>;
type StartWeekOneInput = z.infer<typeof startWeekOneSchema>;

const ACTIVE_APPLICATION_STATUSES = ["OPEN", "INTERVIEW", "OFFERED"] as const;
const INTERVIEW_STATUSES = ["INTERVIEW", "OFFERED", "ACCEPTED"] as const;

export function parseIsoDateOnly(value: string): Date {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new AppError(400, "Enter a valid calendar date.", "INVALID_DATE");
  }
  return parsed;
}

export async function sweepExpiredApplications(now = new Date()): Promise<number> {
  const expiring = await prisma.application.findMany({
    where: {
      channel: "IN_SYSTEM",
      status: "OPEN",
      expiresAt: { lte: now },
    },
    select: { id: true, traineeId: true },
  });
  if (expiring.length === 0) return 0;
  let expiredCount = 0;
  for (const application of expiring) {
    const updated = await prisma.application.updateMany({
      where: { id: application.id, status: "OPEN" },
      data: { status: "EXPIRED" },
    });
    if (updated.count === 1) {
      expiredCount += 1;
      await prisma.auditSnapshot.create({
        data: {
          entityType: "APPLICATION",
          entityId: application.id,
          action: "APPLICATION_EXPIRED",
          payloadJson: { channel: "IN_SYSTEM", traineeId: application.traineeId },
          actorLabel: "System Expiry Sweep",
          actorUserId: null,
        },
      });
    }
  }
  return expiredCount;
}

export async function sweepExpiredPauses(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - WEEK1_PAUSE_LIMIT_DAYS * 86_400_000);
  const profiles = await prisma.traineeProfile.findMany({
    where: { countdownState: "PAUSED", countdownPausedAt: { lte: cutoff } },
    select: { userId: true, countdownPausedAt: true, placement: { select: { id: true } } },
  });
  if (profiles.length === 0) return 0;
  let resumed = 0;
  for (const profile of profiles) {
    if (!isWeekOnePauseExpired("PAUSED", profile.countdownPausedAt, now)) continue;
    const updated = await prisma.traineeProfile.updateMany({
      where: { userId: profile.userId, countdownState: "PAUSED" },
      data: { countdownState: "RUNNING", countdownPausedAt: null },
    });
    if (updated.count === 1) {
      resumed += 1;
      await prisma.auditSnapshot.create({
        data: {
          entityType: "PLACEMENT",
          entityId: profile.placement?.id ?? profile.userId,
          action: "WEEK1_PAUSE_EXPIRED",
          payloadJson: { traineeId: profile.userId, pauseLimitDays: WEEK1_PAUSE_LIMIT_DAYS },
          actorLabel: "System Expiry Sweep",
          actorUserId: null,
        },
      });
    }
  }
  return resumed;
}

export async function loadTraineeProfileForUser(userId: string) {
  const profile = await prisma.traineeProfile.findUnique({
    where: { userId },
    include: {
      user: true,
      program: true,
      intake: true,
      placement: { include: { hostOrg: true, quota: true } },
    },
  });
  if (!profile) throw new AppError(403, "Your trainee profile is not set up yet.", "PROFILE_MISSING");
  return profile;
}

function buildTraineeMatchContext(
  profile: Awaited<ReturnType<typeof loadTraineeProfileForUser>>,
  tier: CountdownEvaluation["tier"]
): TraineeMatchContext {
  return {
    programId: profile.programId,
    hexcoLevel: profile.program.level,
    preferredCity: profile.preferredCity,
    province: profile.province,
    relocationScope: profile.relocationScope,
    tier,
  };
}

function quotaToCandidate(quota: {
  id: string;
  programId: string;
  status: "OPEN" | "FULL" | "PAUSED";
  totalSeats: number;
  confirmedSeats: number;
  lastConfirmedAt: Date;
  hostOrg: {
    branchCity: string;
    province: string;
    avgResponseBusinessDays: number | null;
    cohortHostBadge: boolean;
  };
  program: { level: "NF" | "NC" | "ND" | "HND" };
}): QuotaCandidate {
  const responseDays = quota.hostOrg.avgResponseBusinessDays ?? 14;
  const qualityScore = Math.min(
    100,
    60 + (responseDays <= 5 ? 20 : 5) + (quota.hostOrg.cohortHostBadge ? 15 : 0)
  );
  return {
    id: quota.id,
    programId: quota.programId,
    hexcoLevel: quota.program.level,
    status: quota.status,
    totalSeats: quota.totalSeats,
    confirmedSeats: quota.confirmedSeats,
    lastConfirmedAt: quota.lastConfirmedAt,
    branchCity: quota.hostOrg.branchCity,
    province: quota.hostOrg.province,
    handsOnQualityScore: qualityScore,
    avgResponseBusinessDays: quota.hostOrg.avgResponseBusinessDays,
  };
}

export interface RankedQuotaView extends RankedQuota {
  hostOrgId: string;
  hostName: string;
  programCode: string;
  programTitle: string;
  intakeLabel: string;
  supervisorName: string;
  averageResponseDays: number | null;
}

export async function listEligibleQuotaViews(
  profile: Awaited<ReturnType<typeof loadTraineeProfileForUser>>,
  tier: CountdownEvaluation["tier"],
  now = new Date()
): Promise<RankedQuotaView[]> {
  const quotas = await prisma.cohortQuota.findMany({
    where: {
      programId: profile.programId,
      intakeId: profile.intakeId,
      status: "OPEN",
      hostOrg: { verified: true },
    },
    include: { hostOrg: true, program: true, intake: true },
  });
  const candidateById = new Map<string, QuotaCandidate>();
  for (const quota of quotas) candidateById.set(quota.id, quotaToCandidate(quota));
  const ranked = rankEligibleQuotas([...candidateById.values()], buildTraineeMatchContext(profile, tier), now);
  const quotaById = new Map(quotas.map((quota) => [quota.id, quota]));
  return ranked.map((entry) => {
    const row = quotaById.get(entry.quota.id)!;
    return {
      ...entry,
      hostOrgId: row.hostOrgId,
      hostName: row.hostOrg.canonicalName,
      programCode: row.program.hexcoCode,
      programTitle: row.program.title,
      intakeLabel: row.intake.label,
      supervisorName: row.supervisorName,
      averageResponseDays: row.hostOrg.avgResponseBusinessDays,
    };
  });
}

export interface TraineeApplicationView {
  id: string;
  channel: "IN_SYSTEM" | "EXTERNAL_PORTAL" | "PHYSICAL_DROPOFF";
  orgNameRaw: string;
  branchCityRaw: string | null;
  externalRef: string | null;
  recipientName: string | null;
  coverNote: string | null;
  evidenceUrl: string | null;
  status: string;
  submittedAt: Date;
  submittedDate: Date | null;
  expiresAt: Date | null;
  lastCheckedInAt: Date | null;
  declineReason: string | null;
  needsCheckIn: boolean;
}

export async function getTraineeApplications(userId: string, now = new Date()): Promise<TraineeApplicationView[]> {
  const applications = await prisma.application.findMany({
    where: { traineeId: userId },
    orderBy: { submittedAt: "desc" },
  });
  return applications.map((application) => ({
    id: application.id,
    channel: application.channel,
    orgNameRaw: application.orgNameRaw,
    branchCityRaw: application.branchCityRaw,
    externalRef: application.externalRef,
    recipientName: application.recipientName,
    coverNote: application.coverNote,
    evidenceUrl: application.evidenceUrl,
    status: application.status,
    submittedAt: application.submittedAt,
    submittedDate: application.submittedDate,
    expiresAt: application.expiresAt,
    lastCheckedInAt: application.lastCheckedInAt,
    declineReason: application.declineReason,
    needsCheckIn:
      application.channel === "EXTERNAL_PORTAL" &&
      (ACTIVE_APPLICATION_STATUSES as readonly string[]).includes(application.status) &&
      isExternalCheckInOverdue(application.lastCheckedInAt, now),
  }));
}

export interface TraineeDashboardData {
  profile: Awaited<ReturnType<typeof loadTraineeProfileForUser>>;
  evaluation: CountdownEvaluation;
  activeApplicationsCount: number;
  interviewCount: number;
  applications: TraineeApplicationView[];
  eligibleQuotas: RankedQuotaView[];
  now: Date;
}

export async function getTraineeDashboardData(userId: string, now = new Date()): Promise<TraineeDashboardData> {
  await sweepExpiredApplications(now);
  const profile = await loadTraineeProfileForUser(userId);
  const [activeApplicationsCount, interviewCount, applications] = await Promise.all([
    prisma.application.count({
      where: { traineeId: userId, status: { in: [...ACTIVE_APPLICATION_STATUSES] } },
    }),
    prisma.application.count({ where: { traineeId: userId, status: { in: [...INTERVIEW_STATUSES] } } }),
    getTraineeApplications(userId, now),
  ]);
  const evaluation = evaluateCountdown(profile.intake.startDate, now, interviewCount);
  const eligibleQuotas = await listEligibleQuotaViews(profile, evaluation.tier, now);
  return { profile, evaluation, activeApplicationsCount, interviewCount, applications, eligibleQuotas, now };
}

export async function createApplication(userId: string, input: ApplicationCreateInput) {
  const now = new Date();
  await sweepExpiredApplications(now);
  const profile = await loadTraineeProfileForUser(userId);
  if (profile.countdownState === "STOPPED") {
    throw new AppError(409, "Your countdown is stopped because you are already placed.", "COUNTDOWN_STOPPED");
  }
  const [activeCount, interviewCount] = await Promise.all([
    prisma.application.count({ where: { traineeId: userId, status: { in: [...ACTIVE_APPLICATION_STATUSES] } } }),
    prisma.application.count({ where: { traineeId: userId, status: { in: [...INTERVIEW_STATUSES] } } }),
  ]);
  const evaluation = evaluateCountdown(profile.intake.startDate, now, interviewCount);
  if (!canSubmitAnotherApplication(activeCount, evaluation.maxActiveApplications)) {
    throw new AppError(
      409,
      `Active application limit reached (${evaluation.maxActiveApplications} for ${evaluation.tier.replaceAll("_", " ")}). Withdraw or wait for an outcome before applying again.`,
      "APPLICATION_CAP_REACHED"
    );
  }

  let data: Parameters<typeof prisma.application.create>[0]["data"];
  if (input.channel === "IN_SYSTEM") {
    const wordCheck = validateCoverNoteWordCount(input.coverNote);
    if (!wordCheck.valid) {
      throw new AppError(400, `Cover note must be ${COVER_NOTE_MIN_WORDS}–${COVER_NOTE_MAX_WORDS} words (currently ${wordCheck.wordCount}).`, "INVALID_COVER_NOTE");
    }
    const quota = await prisma.cohortQuota.findUnique({
      where: { id: input.quotaId },
      include: { hostOrg: true, program: true },
    });
    if (!quota || quota.intakeId !== profile.intakeId) {
      throw new AppError(404, "Selected quota is not available.", "QUOTA_NOT_FOUND");
    }
    const candidate = quotaToCandidate(quota);
    if (!quota.hostOrg.verified || !isQuotaEligible(candidate, buildTraineeMatchContext(profile, evaluation.tier), now)) {
      throw new AppError(409, "That quota is no longer open, current, or matched to your programme and relocation scope.", "QUOTA_NOT_ELIGIBLE");
    }
    data = {
      traineeId: userId,
      hostOrgId: quota.hostOrgId,
      quotaId: quota.id,
      channel: input.channel,
      orgNameRaw: quota.hostOrg.canonicalName,
      branchCityRaw: quota.hostOrg.branchCity,
      coverNote: input.coverNote,
      evidenceUrl: input.evidenceUrl,
      status: "OPEN",
      submittedAt: now,
      expiresAt: addBusinessDays(now, IN_SYSTEM_EXPIRY_BUSINESS_DAYS),
    };
  } else if (input.channel === "EXTERNAL_PORTAL") {
    data = {
      traineeId: userId,
      channel: input.channel,
      orgNameRaw: input.orgNameRaw,
      branchCityRaw: input.branchCityRaw,
      externalRef: input.externalRef,
      submittedDate: input.submittedDate ? parseIsoDateOnly(input.submittedDate) : now,
      coverNote: input.coverNote || null,
      evidenceUrl: input.evidenceUrl || null,
      status: "OPEN",
      submittedAt: now,
      lastCheckedInAt: now,
      expiresAt: addBusinessDays(now, EXTERNAL_CHECKIN_BUSINESS_DAYS),
    };
  } else {
    if (!input.recipientName && !input.evidenceUrl) {
      throw new AppError(400, "Provide the recipient name or a letter photo reference.", "VALIDATION_FAILED");
    }
    const submittedDate = parseIsoDateOnly(input.submittedDate);
    if (submittedDate.getTime() > now.getTime() + 86_400_000) {
      throw new AppError(400, "Submission date cannot be in the future.", "INVALID_DATE");
    }
    data = {
      traineeId: userId,
      channel: input.channel,
      orgNameRaw: input.orgNameRaw,
      branchCityRaw: input.branchCityRaw,
      submittedDate,
      recipientName: input.recipientName || null,
      evidenceUrl: input.evidenceUrl || null,
      status: "OPEN",
      submittedAt: now,
    };
  }
  const application = await prisma.application.create({ data });
  await prisma.auditSnapshot.create({
    data: {
      entityType: "APPLICATION",
      entityId: application.id,
      action: "APPLICATION_SUBMITTED",
      payloadJson: { channel: application.channel, quotaId: application.quotaId },
      actorLabel: profile.user.fullName,
      actorUserId: userId,
    },
  });
  void captureProductEvent({ event: "application_submitted", distinctId: userId, properties: { channel: application.channel } });
  return application;
}

async function findOwnedApplication(userId: string, applicationId: string) {
  const application = await prisma.application.findFirst({ where: { id: applicationId, traineeId: userId } });
  if (!application) throw new AppError(404, "Application not found.", "NOT_FOUND");
  return application;
}

export async function checkInApplication(userId: string, applicationId: string) {
  const application = await findOwnedApplication(userId, applicationId);
  if (application.channel !== "EXTERNAL_PORTAL") {
    throw new AppError(400, "Only external portal applications use check-ins.", "WRONG_CHANNEL");
  }
  if (!(ACTIVE_APPLICATION_STATUSES as readonly string[]).includes(application.status)) {
    throw new AppError(409, "Only active applications can be checked in.", "APPLICATION_CLOSED");
  }
  const now = new Date();
  const updated = await prisma.application.update({
    where: { id: application.id },
    data: { lastCheckedInAt: now, expiresAt: addBusinessDays(now, EXTERNAL_CHECKIN_BUSINESS_DAYS) },
  });
  await prisma.auditSnapshot.create({
    data: {
      entityType: "APPLICATION",
      entityId: application.id,
      action: "APPLICATION_CHECKED_IN",
      payloadJson: { channel: application.channel },
      actorLabel: "Trainee",
      actorUserId: userId,
    },
  });
  return updated;
}

export async function withdrawApplication(userId: string, applicationId: string) {
  const application = await findOwnedApplication(userId, applicationId);
  if (!(ACTIVE_APPLICATION_STATUSES as readonly string[]).includes(application.status)) {
    throw new AppError(409, "Only active applications can be withdrawn.", "APPLICATION_CLOSED");
  }
  const updated = await prisma.application.update({ where: { id: application.id }, data: { status: "WITHDRAWN" } });
  await prisma.auditSnapshot.create({
    data: {
      entityType: "APPLICATION",
      entityId: application.id,
      action: "APPLICATION_WITHDRAWN",
      payloadJson: { channel: application.channel },
      actorLabel: "Trainee",
      actorUserId: userId,
    },
  });
  return updated;
}

export interface StartWeekOneResult {
  placementId: string;
  magicLinkPreview: string | null;
  expiresAt: Date;
  emailDelivered: boolean;
}

export async function startWeekOne(userId: string, input: StartWeekOneInput): Promise<StartWeekOneResult> {
  const now = new Date();
  const profile = await loadTraineeProfileForUser(userId);
  const existingPlacement = profile.placement;
  if (existingPlacement) {
    if (existingPlacement.status !== "PENDING_HOST_VERIFICATION") {
      throw new AppError(409, "You already have an active, completed, or terminated placement.", "PLACEMENT_EXISTS");
    }
    const pauseActive =
      profile.countdownState === "PAUSED" &&
      !isWeekOnePauseExpired(profile.countdownState, profile.countdownPausedAt, now);
    if (pauseActive) {
      throw new AppError(409, "Week 1 is already awaiting supervisor verification.", "WEEK1_PENDING");
    }
  }

  let hostOrgId: string;
  let quotaId: string | null = null;
  let sourceChannel: "IN_SYSTEM" | "EXTERNAL_PORTAL" | "PHYSICAL_DROPOFF";
  let matchedApplicationId: string | null = null;

  if ("applicationId" in input) {
    const application = await prisma.application.findFirst({
      where: { id: input.applicationId, traineeId: userId },
    });
    if (!application) throw new AppError(404, "Application not found.", "NOT_FOUND");
    if (!(ACTIVE_APPLICATION_STATUSES as readonly string[]).includes(application.status)) {
      throw new AppError(409, "Only active applications can start Week 1.", "APPLICATION_CLOSED");
    }
    sourceChannel = application.channel;
    quotaId = application.quotaId;
    matchedApplicationId = application.id;
    if (application.hostOrgId) {
      hostOrgId = application.hostOrgId;
    } else {
      const host = await prisma.hostOrg.upsert({
        where: {
          canonicalName_branchCity: {
            canonicalName: application.orgNameRaw,
            branchCity: application.branchCityRaw || profile.preferredCity,
          },
        },
        update: {},
        create: {
          canonicalName: application.orgNameRaw,
          branchCity: application.branchCityRaw || profile.preferredCity,
          province: profile.province,
          verified: false,
        },
      });
      hostOrgId = host.id;
    }
  } else {
    sourceChannel = input.sourceChannel;
    const host = await prisma.hostOrg.upsert({
      where: { canonicalName_branchCity: { canonicalName: input.hostName, branchCity: input.branchCity } },
      update: {},
      create: {
        canonicalName: input.hostName,
        branchCity: input.branchCity,
        province: input.province,
        verified: false,
      },
    });
    hostOrgId = host.id;
  }

  const rawToken = generateRawMagicToken();
  const tokenHash = hashMagicToken(rawToken);
  const expiresAt = computeMagicTokenExpiry(now, WEEK1_PAUSE_LIMIT_DAYS);
  const placementData = {
    hostOrgId,
    quotaId,
    sourceChannel,
    supervisorName: input.supervisorName,
    supervisorEmail: input.supervisorEmail,
    startDate: now,
    status: "PENDING_HOST_VERIFICATION" as const,
    confirmedAt: null,
    zimdefIndemnityUrl: null,
    zimdefIndemnityConfirmedAt: null,
  };

  const placementId = await prisma.$transaction(async (tx) => {
    const placement = existingPlacement
      ? await tx.placement.update({ where: { id: existingPlacement.id }, data: placementData })
      : await tx.placement.create({ data: { traineeId: userId, ...placementData } });
    await tx.traineeProfile.update({
      where: { userId },
      data: { placementStatus: "PENDING_VERIFICATION", countdownState: "PAUSED", countdownPausedAt: now },
    });
    await tx.magicToken.updateMany({
      where: { scope: "WEEK1_CONFIRM", targetRefId: placement.id, usedAt: null, revokedAt: null },
      data: { revokedAt: now },
    });
    await tx.magicToken.create({
      data: {
        tokenHash,
        scope: "WEEK1_CONFIRM",
        targetRefId: placement.id,
        supervisorEmail: input.supervisorEmail,
        expiresAt,
      },
    });
    await tx.auditSnapshot.create({
      data: {
        entityType: "PLACEMENT",
        entityId: placement.id,
        action: "WEEK1_INITIATED",
        payloadJson: {
          sourceChannel,
          hostOrgId,
          quotaId,
          matchedApplicationId,
          pauseExpiresAt: expiresAt.toISOString(),
        },
        actorLabel: profile.user.fullName,
        actorUserId: userId,
      },
    });
    return placement.id;
  });

  const link = `${getAppUrl()}/magic/${rawToken}`;
  const delivery = await sendMagicLinkEmail({
    to: input.supervisorEmail,
    supervisorName: input.supervisorName,
    link,
    purposeLabel: "confirm Week 1 and the ZIMDEF indemnity",
  });
  void captureProductEvent({ event: "week1_initiated", distinctId: userId, properties: { channel: sourceChannel } });
  return {
    placementId,
    magicLinkPreview: isLocalPilotMode() ? link : null,
    expiresAt,
    emailDelivered: delivery.delivered,
  };
}

export function weekOneMagicLinkTtlLabel(): string {
  return `${WEEK1_PAUSE_LIMIT_DAYS} days`;
}

// Exported for tests and UI helpers that need the next weekly cutoff window.
export function defaultWeekWindow(startDate: Date, weekNumber: number): { startDate: Date; endDate: Date } {
  const start = new Date(startDate.getTime() + (weekNumber - 1) * 7 * 86_400_000);
  const end = new Date(start.getTime() + 6 * 86_400_000);
  return { startDate: start, endDate: end };
}

export function maxWeekDaysFor(startDate: Date): number {
  return maxAttendedDaysForWeek(startDate);
}
