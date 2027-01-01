import { prisma } from "@/infrastructure/db/PrismaClient";
import { AppError } from "@/infrastructure/security/AppError";
import { captureProductEvent } from "@/infrastructure/analytics/PostHogAdapter";
import { evaluateMagicTokenAccess, hashMagicToken } from "@/domain/tokens/MagicTokenCrypto";

const GENERIC_MAGIC_ERROR = "This link is invalid, expired, revoked, or has already been used.";
const ACTIVE_APPLICATION_STATUSES = ["OPEN", "INTERVIEW", "OFFERED"] as const;

export interface ConfirmWeekOneResult {
  placementId: string;
  placementStatus: "PLACED" | "SELF_PLACED";
  hostName: string;
  branchCity: string;
  confirmedAt: Date;
  quotaUpdated: boolean;
  cohortBadgeAwarded: boolean;
  withdrawnApplications: number;
}

export async function confirmWeekOneViaMagicLink(input: {
  rawToken: string;
  indemnityConfirmed: true;
  indemnityReference: string;
  actorIp: string;
  actorUserAgent: string;
}): Promise<ConfirmWeekOneResult> {
  const now = new Date();
  const tokenHash = hashMagicToken(input.rawToken);

  const result = await prisma.$transaction(async (tx) => {
    const token = await tx.magicToken.findUnique({ where: { tokenHash } });
    const access = evaluateMagicTokenAccess(token, "WEEK1_CONFIRM", now);
    if (!token || !access.usable) throw new AppError(410, GENERIC_MAGIC_ERROR, "MAGIC_LINK_INVALID");

    const consumed = await tx.magicToken.updateMany({
      where: {
        id: token.id,
        scope: "WEEK1_CONFIRM",
        usedAt: null,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });
    if (consumed.count !== 1) throw new AppError(410, GENERIC_MAGIC_ERROR, "MAGIC_LINK_INVALID");

    const placement = await tx.placement.findUnique({
      where: { id: token.targetRefId },
      include: { hostOrg: true, quota: true, trainee: true },
    });
    if (!placement || placement.status !== "PENDING_HOST_VERIFICATION") {
      throw new AppError(409, "This placement is no longer awaiting Week 1 confirmation.", "PLACEMENT_NOT_PENDING");
    }

    await tx.placement.update({
      where: { id: placement.id },
      data: {
        status: "ACTIVE",
        confirmedAt: now,
        zimdefIndemnityUrl: input.indemnityReference,
        zimdefIndemnityConfirmedAt: now,
      },
    });

    const placementStatus: "PLACED" | "SELF_PLACED" =
      placement.sourceChannel === "IN_SYSTEM" ? "PLACED" : "SELF_PLACED";
    await tx.traineeProfile.update({
      where: { userId: placement.traineeId },
      data: { countdownState: "STOPPED", placementStatus, countdownPausedAt: null },
    });

    const activeApplications = await tx.application.findMany({
      where: { traineeId: placement.traineeId, status: { in: [...ACTIVE_APPLICATION_STATUSES] } },
      orderBy: { submittedAt: "asc" },
      select: { id: true, hostOrgId: true },
    });
    const matchedApplication = activeApplications.find(
      (application) => application.hostOrgId === placement.hostOrgId
    );
    if (activeApplications.length > 0) {
      await tx.application.updateMany({
        where: { id: { in: activeApplications.map((application) => application.id) } },
        data: { status: "WITHDRAWN" },
      });
      if (matchedApplication) {
        await tx.application.update({ where: { id: matchedApplication.id }, data: { status: "ACCEPTED" } });
      }
    }

    let quotaUpdated = false;
    if (placement.quota) {
      const quota = placement.quota;
      const nextConfirmed = Math.min(quota.totalSeats, quota.confirmedSeats + 1);
      const nextStatus = nextConfirmed >= quota.totalSeats ? "FULL" : "OPEN";
      await tx.cohortQuota.update({
        where: { id: quota.id },
        data: { confirmedSeats: nextConfirmed, status: nextStatus },
      });
      quotaUpdated = true;
    }

    const confirmedPlacementCount = await tx.placement.count({
      where: {
        hostOrgId: placement.hostOrgId,
        status: { in: ["ACTIVE", "COMPLETED"] },
        trainee: { programId: placement.trainee.programId },
      },
    });
    const cohortBadgeAwarded = confirmedPlacementCount >= 2;
    if (cohortBadgeAwarded && !placement.hostOrg.cohortHostBadge) {
      await tx.hostOrg.update({ where: { id: placement.hostOrgId }, data: { cohortHostBadge: true } });
    }

    await tx.auditSnapshot.create({
      data: {
        entityType: "PLACEMENT",
        entityId: placement.id,
        action: "WEEK1_CONFIRMED",
        payloadJson: {
          sourceChannel: placement.sourceChannel,
          hostOrgId: placement.hostOrgId,
          quotaId: placement.quotaId,
          resultingPlacementStatus: placementStatus,
          quotaUpdated,
          confirmedPlacementCount,
          cohortBadgeAwarded,
          withdrawnApplications: activeApplications.length - (matchedApplication ? 1 : 0),
        },
        actorLabel: placement.supervisorName,
        actorUserId: null,
      },
    });

    return {
      placementId: placement.id,
      traineeId: placement.traineeId,
      placementStatus,
      hostName: placement.hostOrg.canonicalName,
      branchCity: placement.hostOrg.branchCity,
      quotaUpdated,
      cohortBadgeAwarded,
      withdrawnApplications: activeApplications.length - (matchedApplication ? 1 : 0),
    };
  });

  void captureProductEvent({
    event: "week1_confirmed",
    distinctId: result.traineeId,
    properties: { placementStatus: result.placementStatus, cohortBadgeAwarded: result.cohortBadgeAwarded },
  });

  return {
    placementId: result.placementId,
    placementStatus: result.placementStatus,
    hostName: result.hostName,
    branchCity: result.branchCity,
    confirmedAt: now,
    quotaUpdated: result.quotaUpdated,
    cohortBadgeAwarded: result.cohortBadgeAwarded,
    withdrawnApplications: result.withdrawnApplications,
  };
}
