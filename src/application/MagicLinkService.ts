import type { UserRole } from "@/generated/prisma";
import { prisma } from "@/infrastructure/db/PrismaClient";
import { AppError } from "@/infrastructure/security/AppError";
import { getAppUrl, isLocalPilotMode } from "@/infrastructure/config/RuntimeConfig";
import { sendMagicLinkEmail } from "@/infrastructure/email/ResendAdapter";
import {
  DEFAULT_MAGIC_TOKEN_TTL_DAYS,
  computeMagicTokenExpiry,
  evaluateMagicTokenAccess,
  generateRawMagicToken,
  hashMagicToken,
  type MagicTokenScopeValue,
} from "@/domain/tokens/MagicTokenCrypto";
import { computeCanonicalLogHash } from "@/domain/logbook/WeeklyLogRules";
import type { quotaReconfirmSchema, weeklyBatchActionSchema } from "@/application/validation/InputSchemas";
import type { z } from "zod";

type WeeklyBatchActionInput = z.infer<typeof weeklyBatchActionSchema>;
type QuotaReconfirmInput = z.infer<typeof quotaReconfirmSchema>;

const GENERIC_MAGIC_ERROR = "This link is invalid, expired, revoked, or has already been used.";

interface ActorContext {
  id: string;
  fullName: string;
  role: UserRole;
}

async function createMagicToken(input: {
  scope: MagicTokenScopeValue;
  targetRefId: string;
  supervisorEmail: string;
  now: Date;
}) {
  const rawToken = generateRawMagicToken();
  const tokenHash = hashMagicToken(rawToken);
  const expiresAt = computeMagicTokenExpiry(input.now, DEFAULT_MAGIC_TOKEN_TTL_DAYS);
  const record = await prisma.magicToken.create({
    data: {
      tokenHash,
      scope: input.scope,
      targetRefId: input.targetRefId,
      supervisorEmail: input.supervisorEmail,
      expiresAt,
    },
  });
  return { rawToken, record, expiresAt };
}

export interface IssuedMagicLink {
  linkPreview: string | null;
  expiresAt: Date;
  emailDelivered: boolean;
}

export async function issueWeeklyBatchLink(placementId: string, actor: ActorContext | null): Promise<IssuedMagicLink> {
  const placement = await prisma.placement.findUnique({
    where: { id: placementId },
    include: { hostOrg: true },
  });
  if (!placement) throw new AppError(404, "Placement not found.", "NOT_FOUND");
  if (placement.status === "PENDING_HOST_VERIFICATION" || placement.status === "TERMINATED_HOST") {
    throw new AppError(409, "Weekly batch links are only available for active or completed placements.", "PLACEMENT_NOT_ACTIVE");
  }
  const now = new Date();
  const { rawToken, expiresAt } = await createMagicToken({
    scope: "WEEKLY_BATCH",
    targetRefId: placement.hostOrgId,
    supervisorEmail: placement.supervisorEmail,
    now,
  });
  await prisma.auditSnapshot.create({
    data: {
      entityType: "MAGIC_TOKEN",
      entityId: placement.hostOrgId,
      action: "WEEKLY_BATCH_LINK_ISSUED",
      payloadJson: { scope: "WEEKLY_BATCH", placementId: placement.id, expiresAt: expiresAt.toISOString() },
      actorLabel: actor?.fullName ?? "System",
      actorUserId: actor?.id ?? null,
    },
  });
  const link = `${getAppUrl()}/magic/${rawToken}`;
  const delivery = await sendMagicLinkEmail({
    to: placement.supervisorEmail,
    supervisorName: placement.supervisorName,
    link,
    purposeLabel: "review and approve weekly logbook entries",
  });
  return {
    linkPreview: isLocalPilotMode() ? link : null,
    expiresAt,
    emailDelivered: delivery.delivered,
  };
}

export async function issueQuotaReconfirmLink(quotaId: string, actor: ActorContext): Promise<IssuedMagicLink> {
  const quota = await prisma.cohortQuota.findUnique({
    where: { id: quotaId },
    include: { hostOrg: true, program: true },
  });
  if (!quota) throw new AppError(404, "Quota not found.", "NOT_FOUND");
  if (quota.status === "FULL") {
    throw new AppError(409, "This quota is already full; open a new quota instead of reconfirming.", "QUOTA_FULL");
  }
  const now = new Date();
  const { rawToken, expiresAt } = await createMagicToken({
    scope: "QUOTA_RECONFIRM",
    targetRefId: quota.id,
    supervisorEmail: quota.supervisorEmail,
    now,
  });
  await prisma.auditSnapshot.create({
    data: {
      entityType: "COHORT_QUOTA",
      entityId: quota.id,
      action: "QUOTA_RECONFIRM_LINK_ISSUED",
      payloadJson: { scope: "QUOTA_RECONFIRM", expiresAt: expiresAt.toISOString() },
      actorLabel: actor.fullName,
      actorUserId: actor.id,
    },
  });
  const link = `${getAppUrl()}/magic/${rawToken}`;
  const delivery = await sendMagicLinkEmail({
    to: quota.supervisorEmail,
    supervisorName: quota.supervisorName,
    link,
    purposeLabel: "reconfirm your cohort quota seats",
  });
  return {
    linkPreview: isLocalPilotMode() ? link : null,
    expiresAt,
    emailDelivered: delivery.delivered,
  };
}

export interface MagicWeekOneView {
  valid: true;
  scope: "WEEK1_CONFIRM";
  expiresAt: Date;
  placementId: string;
  supervisorName: string;
  traineeName: string;
  regNumber: string;
  programTitle: string;
  programCode: string;
  hostName: string;
  branchCity: string;
  sourceChannel: "IN_SYSTEM" | "EXTERNAL_PORTAL" | "PHYSICAL_DROPOFF";
  startedAt: Date;
}

export interface MagicBatchLogView {
  id: string;
  placementId: string;
  traineeName: string;
  regNumber: string;
  programTitle: string;
  weekNumber: number;
  startDate: Date;
  endDate: Date;
  workStatus: "WORKED" | "APPROVED_LEAVE" | "SICK" | "HOST_DOWNTIME";
  daysAttended: number;
  moduleTags: string[];
  summary: string;
  toolsUsed: string;
  lessonLearned: string;
  evidenceUrls: string[];
  state: "DRAFT" | "SUBMITTED" | "CHANGES_REQUESTED" | "APPROVED" | "MISSED";
  supervisorComment: string | null;
  approvedAt: Date | null;
  approvedByName: string | null;
  approvedHash: string | null;
}

export interface MagicBatchView {
  valid: true;
  scope: "WEEKLY_BATCH";
  expiresAt: Date;
  supervisorName: string;
  hostName: string;
  branchCity: string;
  pendingLogs: MagicBatchLogView[];
  recentApproved: MagicBatchLogView[];
}

export interface MagicQuotaView {
  valid: true;
  scope: "QUOTA_RECONFIRM";
  expiresAt: Date;
  quotaId: string;
  supervisorName: string;
  hostName: string;
  branchCity: string;
  programTitle: string;
  programCode: string;
  totalSeats: number;
  confirmedSeats: number;
  openSeats: number;
  lastConfirmedAt: Date;
  status: "OPEN" | "FULL" | "PAUSED";
}

export type MagicLinkView =
  | MagicWeekOneView
  | MagicBatchView
  | MagicQuotaView
  | { valid: false };

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function mapBatchLog(log: {
  id: string;
  placementId: string;
  weekNumber: number;
  startDate: Date;
  endDate: Date;
  workStatus: "WORKED" | "APPROVED_LEAVE" | "SICK" | "HOST_DOWNTIME";
  daysAttended: number;
  moduleTagsJson: unknown;
  summary: string;
  toolsUsed: string;
  lessonLearned: string;
  evidenceUrlsJson: unknown;
  state: "DRAFT" | "SUBMITTED" | "CHANGES_REQUESTED" | "APPROVED" | "MISSED";
  supervisorComment: string | null;
  approvedAt: Date | null;
  approvedByName: string | null;
  approvedHash: string | null;
}): MagicBatchLogView {
  return {
    id: log.id,
    placementId: log.placementId,
    traineeName: "",
    regNumber: "",
    programTitle: "",
    weekNumber: log.weekNumber,
    startDate: log.startDate,
    endDate: log.endDate,
    workStatus: log.workStatus,
    daysAttended: log.daysAttended,
    moduleTags: asStringArray(log.moduleTagsJson),
    summary: log.summary,
    toolsUsed: log.toolsUsed,
    lessonLearned: log.lessonLearned,
    evidenceUrls: asStringArray(log.evidenceUrlsJson),
    state: log.state,
    supervisorComment: log.supervisorComment,
    approvedAt: log.approvedAt,
    approvedByName: log.approvedByName,
    approvedHash: log.approvedHash,
  };
}

export async function loadMagicLinkView(rawToken: string, now = new Date()): Promise<MagicLinkView> {
  if (!rawToken || rawToken.length < 20 || rawToken.length > 200) return { valid: false };
  const token = await prisma.magicToken.findUnique({ where: { tokenHash: hashMagicToken(rawToken) } });
  const access = evaluateMagicTokenAccess(token, token?.scope ?? null, now);
  if (!token || !access.usable) return { valid: false };

  if (token.scope === "WEEK1_CONFIRM") {
    const placement = await prisma.placement.findUnique({
      where: { id: token.targetRefId },
      include: {
        hostOrg: true,
        trainee: {
          include: {
            user: { select: { fullName: true } },
            program: { select: { title: true, hexcoCode: true } },
          },
        },
      },
    });
    if (!placement || placement.status !== "PENDING_HOST_VERIFICATION") return { valid: false };
    return {
      valid: true,
      scope: "WEEK1_CONFIRM",
      expiresAt: token.expiresAt,
      placementId: placement.id,
      supervisorName: placement.supervisorName,
      traineeName: placement.trainee.user.fullName,
      regNumber: placement.trainee.regNumber,
      programTitle: placement.trainee.program.title,
      programCode: placement.trainee.program.hexcoCode,
      hostName: placement.hostOrg.canonicalName,
      branchCity: placement.hostOrg.branchCity,
      sourceChannel: placement.sourceChannel,
      startedAt: placement.startDate,
    };
  }

  if (token.scope === "WEEKLY_BATCH") {
    const hostOrg = await prisma.hostOrg.findUnique({ where: { id: token.targetRefId } });
    if (!hostOrg) return { valid: false };
    const placements = await prisma.placement.findMany({
      where: { hostOrgId: hostOrg.id, supervisorEmail: token.supervisorEmail },
      include: {
        trainee: {
          include: {
            user: { select: { fullName: true } },
            program: { select: { title: true } },
          },
        },
        weeklyLogs: { orderBy: { weekNumber: "desc" } },
      },
    });
    const logs: MagicBatchLogView[] = [];
    for (const placement of placements) {
      for (const log of placement.weeklyLogs) {
        logs.push({
          ...mapBatchLog(log),
          traineeName: placement.trainee.user.fullName,
          regNumber: placement.trainee.regNumber,
          programTitle: placement.trainee.program.title,
        });
      }
    }
    const pendingLogs = logs
      .filter((log) => log.state === "SUBMITTED")
      .sort((a, b) => a.weekNumber - b.weekNumber || a.traineeName.localeCompare(b.traineeName));
    const recentApproved = logs
      .filter((log) => log.state === "APPROVED")
      .sort((a, b) => (b.approvedAt?.getTime() ?? 0) - (a.approvedAt?.getTime() ?? 0))
      .slice(0, 6);
    const supervisorName = placements[0]?.supervisorName ?? "Supervisor";
    return {
      valid: true,
      scope: "WEEKLY_BATCH",
      expiresAt: token.expiresAt,
      supervisorName,
      hostName: hostOrg.canonicalName,
      branchCity: hostOrg.branchCity,
      pendingLogs,
      recentApproved,
    };
  }

  const quota = await prisma.cohortQuota.findUnique({
    where: { id: token.targetRefId },
    include: { hostOrg: true, program: true },
  });
  if (!quota) return { valid: false };
  return {
    valid: true,
    scope: "QUOTA_RECONFIRM",
    expiresAt: token.expiresAt,
    quotaId: quota.id,
    supervisorName: quota.supervisorName,
    hostName: quota.hostOrg.canonicalName,
    branchCity: quota.hostOrg.branchCity,
    programTitle: quota.program.title,
    programCode: quota.program.hexcoCode,
    totalSeats: quota.totalSeats,
    confirmedSeats: quota.confirmedSeats,
    openSeats: Math.max(0, quota.totalSeats - quota.confirmedSeats),
    lastConfirmedAt: quota.lastConfirmedAt,
    status: quota.status,
  };
}

export async function reviewWeeklyLogViaMagicLink(input: {
  rawToken: string;
  logId: string;
  action: WeeklyBatchActionInput;
  actorIp: string;
  actorUserAgent: string;
}): Promise<{ logId: string; weekNumber: number; state: "APPROVED" | "CHANGES_REQUESTED" }> {
  const now = new Date();
  const tokenHash = hashMagicToken(input.rawToken);
  return prisma.$transaction(async (tx) => {
    const token = await tx.magicToken.findUnique({ where: { tokenHash } });
    const access = evaluateMagicTokenAccess(token, "WEEKLY_BATCH", now);
    if (!token || !access.usable) throw new AppError(410, GENERIC_MAGIC_ERROR, "MAGIC_LINK_INVALID");

    const log = await tx.weeklyLog.findUnique({
      where: { id: input.logId },
      include: { placement: true },
    });
    if (
      !log ||
      log.placement.hostOrgId !== token.targetRefId ||
      log.placement.supervisorEmail !== token.supervisorEmail
    ) {
      throw new AppError(404, "Log entry not found for this supervisor link.", "NOT_FOUND");
    }
    if (log.state !== "SUBMITTED") {
      throw new AppError(409, "Only submitted entries awaiting review can be actioned.", "LOG_NOT_SUBMITTED");
    }

    let nextState: "APPROVED" | "CHANGES_REQUESTED";
    if (input.action.action === "APPROVE") {
      nextState = "APPROVED";
      const approvedHash = computeCanonicalLogHash({
        placementId: log.placementId,
        weekNumber: log.weekNumber,
        startDateIso: log.startDate.toISOString().slice(0, 10),
        endDateIso: log.endDate.toISOString().slice(0, 10),
        workStatus: log.workStatus,
        daysAttended: log.daysAttended,
        moduleTags: asStringArray(log.moduleTagsJson),
        summary: log.summary,
        toolsUsed: log.toolsUsed,
        lessonLearned: log.lessonLearned,
        evidenceUrls: asStringArray(log.evidenceUrlsJson),
      });
      const updated = await tx.weeklyLog.updateMany({
        where: { id: log.id, state: "SUBMITTED" },
        data: {
          state: "APPROVED",
          approvedHash,
          approvedByName: log.placement.supervisorName,
          approvedByEmail: token.supervisorEmail,
          approvedAt: now,
          approvedIp: input.actorIp.slice(0, 64),
          approvedUserAgent: input.actorUserAgent.slice(0, 255),
          supervisorComment: input.action.comment || null,
        },
      });
      if (updated.count !== 1) {
        throw new AppError(409, "This entry was already reviewed. Refresh the page.", "LOG_ALREADY_REVIEWED");
      }
      await tx.auditSnapshot.create({
        data: {
          entityType: "WEEKLY_LOG",
          entityId: log.id,
          action: "WEEKLY_LOG_APPROVED",
          payloadJson: { placementId: log.placementId, weekNumber: log.weekNumber, approvedHash },
          actorLabel: log.placement.supervisorName,
          actorUserId: null,
        },
      });
    } else {
      nextState = "CHANGES_REQUESTED";
      const updated = await tx.weeklyLog.updateMany({
        where: { id: log.id, state: "SUBMITTED" },
        data: {
          state: "CHANGES_REQUESTED",
          supervisorComment: input.action.comment ?? null,
          approvedHash: null,
          approvedByName: null,
          approvedByEmail: null,
          approvedAt: null,
          approvedIp: null,
          approvedUserAgent: null,
        },
      });
      if (updated.count !== 1) {
        throw new AppError(409, "This entry was already reviewed. Refresh the page.", "LOG_ALREADY_REVIEWED");
      }
      await tx.auditSnapshot.create({
        data: {
          entityType: "WEEKLY_LOG",
          entityId: log.id,
          action: "WEEKLY_LOG_CHANGES_REQUESTED",
          payloadJson: { placementId: log.placementId, weekNumber: log.weekNumber },
          actorLabel: log.placement.supervisorName,
          actorUserId: null,
        },
      });
    }
    return { logId: log.id, weekNumber: log.weekNumber, state: nextState };
  });
}

export async function confirmQuotaViaMagicLink(input: {
  rawToken: string;
  confirmation: QuotaReconfirmInput;
  actorIp: string;
}): Promise<{ quotaId: string; hostName: string; totalSeats: number; confirmedSeats: number }> {
  const now = new Date();
  const tokenHash = hashMagicToken(input.rawToken);
  return prisma.$transaction(async (tx) => {
    const token = await tx.magicToken.findUnique({ where: { tokenHash } });
    const access = evaluateMagicTokenAccess(token, "QUOTA_RECONFIRM", now);
    if (!token || !access.usable) throw new AppError(410, GENERIC_MAGIC_ERROR, "MAGIC_LINK_INVALID");
    const consumed = await tx.magicToken.updateMany({
      where: {
        id: token.id,
        scope: "QUOTA_RECONFIRM",
        usedAt: null,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });
    if (consumed.count !== 1) throw new AppError(410, GENERIC_MAGIC_ERROR, "MAGIC_LINK_INVALID");
    const quota = await tx.cohortQuota.findUnique({
      where: { id: token.targetRefId },
      include: { hostOrg: true },
    });
    if (!quota) throw new AppError(404, "Quota not found.", "NOT_FOUND");
    const nextStatus = quota.confirmedSeats >= quota.totalSeats ? "FULL" : "OPEN";
    await tx.cohortQuota.update({
      where: { id: quota.id },
      data: { lastConfirmedAt: now, status: nextStatus },
    });
    await tx.auditSnapshot.create({
      data: {
        entityType: "COHORT_QUOTA",
        entityId: quota.id,
        action: "QUOTA_RECONFIRMED",
        payloadJson: {
          totalSeats: quota.totalSeats,
          confirmedSeats: quota.confirmedSeats,
          status: nextStatus,
          note: input.confirmation.note ?? null,
        },
        actorLabel: quota.supervisorName,
        actorUserId: null,
      },
    });
    return {
      quotaId: quota.id,
      hostName: quota.hostOrg.canonicalName,
      totalSeats: quota.totalSeats,
      confirmedSeats: quota.confirmedSeats,
    };
  });
}
