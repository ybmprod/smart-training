import crypto from "node:crypto";
import type { UserRole } from "@/generated/prisma";
import { prisma } from "@/infrastructure/db/PrismaClient";
import { AppError, isPrismaUniqueError } from "@/infrastructure/security/AppError";
import { hashPassword } from "@/infrastructure/auth/PasswordHasher";
import {
  getCurrentTermsVersion,
  isLocalPilotMode,
} from "@/infrastructure/config/RuntimeConfig";
import { captureProductEvent } from "@/infrastructure/analytics/PostHogAdapter";
import { calendarDaysUntil } from "@/domain/calendar/BusinessDays";
import {
  QUOTA_STALE_DAYS,
  WEEK1_PAUSE_LIMIT_DAYS,
  resolveCountdownTier,
} from "@/domain/placement/CountdownTiers";
import {
  calculateShortage,
  calculateSpilloverSeats,
  isQuotaStale,
} from "@/domain/placement/QuotaMatcher";
import {
  computeVerifiedEffortScore,
  daysWaitingSince,
  rankPriorityQueue,
} from "@/domain/placement/PriorityQueue";
import { parseIntakeRosterCsv } from "@/domain/roster/IntakeRoster";
import { sweepExpiredApplications, sweepExpiredPauses } from "@/application/PlacementService";
import type { complianceSchema, reassignSupervisorSchema } from "@/application/validation/InputSchemas";
import type { z } from "zod";

type ComplianceInput = z.infer<typeof complianceSchema>;
type ReassignSupervisorInput = z.infer<typeof reassignSupervisorSchema>;

export interface Actor {
  id: string;
  fullName: string;
  role: UserRole;
  polytechnicId: string | null;
}

export interface ShortageRow {
  key: string;
  programId: string;
  programCode: string;
  programTitle: string;
  level: string;
  intakeId: string;
  intakeLabel: string;
  intakeStartDate: Date;
  tier: string;
  province: string;
  unplacedTrainees: number;
  openVerifiedSeats: number;
  shortage: number;
  spilloverSeats: number;
}

export async function getShortageRows(
  scopePolytechnicId: string | null = null,
  now = new Date()
): Promise<ShortageRow[]> {
  const staleCutoff = new Date(now.getTime() - QUOTA_STALE_DAYS * 86_400_000);
  const [programs, intakes, profiles, quotas] = await Promise.all([
    prisma.program.findMany(),
    prisma.intake.findMany({ orderBy: { startDate: "asc" } }),
    prisma.traineeProfile.findMany({
      where: {
        placementStatus: "UNPLACED",
        ...(scopePolytechnicId ? { user: { polytechnicId: scopePolytechnicId } } : {}),
      },
      select: { programId: true, intakeId: true, province: true },
    }),
    prisma.cohortQuota.findMany({
      where: {
        status: "OPEN",
        lastConfirmedAt: { gte: staleCutoff },
        hostOrg: { verified: true },
      },
      include: { hostOrg: { select: { province: true } } },
    }),
  ]);

  const programMap = new Map(programs.map((program) => [program.id, program]));
  const intakeMap = new Map(intakes.map((intake) => [intake.id, intake]));
  const grouped = new Map<string, { programId: string; intakeId: string; province: string; unplaced: number; seats: number }>();
  const bucket = (programId: string, intakeId: string, province: string) => {
    const key = `${programId}|${intakeId}|${province}`;
    let entry = grouped.get(key);
    if (!entry) {
      entry = { programId, intakeId, province, unplaced: 0, seats: 0 };
      grouped.set(key, entry);
    }
    return entry;
  };

  for (const profile of profiles) {
    if (!programMap.has(profile.programId) || !intakeMap.has(profile.intakeId)) continue;
    bucket(profile.programId, profile.intakeId, profile.province).unplaced += 1;
  }
  for (const quota of quotas) {
    if (quota.confirmedSeats >= quota.totalSeats) continue;
    if (!programMap.has(quota.programId) || !intakeMap.has(quota.intakeId)) continue;
    bucket(quota.programId, quota.intakeId, quota.hostOrg.province).seats +=
      quota.totalSeats - quota.confirmedSeats;
  }

  const rows: ShortageRow[] = [];
  for (const [key, entry] of grouped) {
    const program = programMap.get(entry.programId)!;
    const intake = intakeMap.get(entry.intakeId)!;
    const daysUntil = Math.max(0, calendarDaysUntil(intake.startDate, now));
    rows.push({
      key,
      programId: program.id,
      programCode: program.hexcoCode,
      programTitle: program.title,
      level: program.level,
      intakeId: intake.id,
      intakeLabel: intake.label,
      intakeStartDate: intake.startDate,
      tier: resolveCountdownTier(daysUntil),
      province: entry.province,
      unplacedTrainees: entry.unplaced,
      openVerifiedSeats: entry.seats,
      shortage: calculateShortage(entry.unplaced, entry.seats),
      spilloverSeats: calculateSpilloverSeats(entry.unplaced, entry.seats),
    });
  }
  return rows.sort(
    (a, b) =>
      b.shortage - a.shortage ||
      a.programCode.localeCompare(b.programCode) ||
      a.intakeLabel.localeCompare(b.intakeLabel) ||
      a.province.localeCompare(b.province)
  );
}

export async function getCoordinatorDashboard(now = new Date(), scopePolytechnicId: string | null = null) {
  await Promise.all([sweepExpiredApplications(now), sweepExpiredPauses(now)]);
  const pauseCutoff = new Date(now.getTime() - WEEK1_PAUSE_LIMIT_DAYS * 86_400_000);

  const [shortageRows, placements, quotas, queueProfiles, submittedLogCount] = await Promise.all([
    getShortageRows(scopePolytechnicId, now),
    prisma.placement.findMany({
      orderBy: { startDate: "desc" },
      include: {
        hostOrg: true,
        trainee: {
          include: {
            user: { select: { fullName: true, email: true } },
            program: { select: { title: true, hexcoCode: true } },
          },
        },
      },
    }),
    prisma.cohortQuota.findMany({
      orderBy: { lastConfirmedAt: "asc" },
      include: { hostOrg: true, program: true, intake: true },
    }),
    prisma.traineeProfile.findMany({
      where: { placementStatus: "UNPLACED" },
      include: {
        user: { select: { fullName: true } },
        program: { select: { title: true, hexcoCode: true } },
        intake: true,
        applications: { select: { channel: true, status: true, submittedAt: true } },
      },
    }),
    prisma.weeklyLog.count({ where: { state: "SUBMITTED" } }),
  ]);

  const placementViews = placements.map((placement) => ({
    id: placement.id,
    traineeId: placement.traineeId,
    traineeName: placement.trainee.user.fullName,
    traineeEmail: placement.trainee.user.email,
    regNumber: placement.trainee.regNumber,
    programTitle: placement.trainee.program.title,
    programCode: placement.trainee.program.hexcoCode,
    hostName: placement.hostOrg.canonicalName,
    branchCity: placement.hostOrg.branchCity,
    supervisorName: placement.supervisorName,
    supervisorEmail: placement.supervisorEmail,
    status: placement.status,
    startDate: placement.startDate,
    confirmedAt: placement.confirmedAt,
    assessmentCount: placement.assessmentCount,
    examFeeCleared: placement.trainee.examFeeCleared,
    zimdefConfirmed: Boolean(placement.zimdefIndemnityConfirmedAt),
    pauseOverdue:
      placement.status === "PENDING_HOST_VERIFICATION" && placement.startDate.getTime() <= pauseCutoff.getTime(),
  }));
  const pendingPlacements = placementViews.filter((placement) => placement.status === "PENDING_HOST_VERIFICATION");

  const quotaViews = quotas.map((quota) => ({
    id: quota.id,
    hostName: quota.hostOrg.canonicalName,
    branchCity: quota.hostOrg.branchCity,
    province: quota.hostOrg.province,
    programTitle: quota.program.title,
    programCode: quota.program.hexcoCode,
    intakeLabel: quota.intake.label,
    totalSeats: quota.totalSeats,
    confirmedSeats: quota.confirmedSeats,
    openSeats: Math.max(0, quota.totalSeats - quota.confirmedSeats),
    supervisorName: quota.supervisorName,
    status: quota.status,
    lastConfirmedAt: quota.lastConfirmedAt,
    stale: isQuotaStale(quota.lastConfirmedAt, now),
  }));

  const priorityCandidates = queueProfiles
    .filter((profile) => profile.intake.status !== "CLOSED")
    .map((profile) => {
      const daysUntil = Math.max(0, calendarDaysUntil(profile.intake.startDate, now));
      const tier = resolveCountdownTier(daysUntil);
      if (tier !== "PRIORITY_QUEUE") return null;
      const applications = profile.applications.map((application) => ({
        channel: application.channel,
        status: application.status,
        submittedAt: application.submittedAt,
      }));
      const earliest = applications.reduce<Date | null>(
        (current, application) =>
          !current || application.submittedAt < current ? application.submittedAt : current,
        null
      );
      const effortScore = computeVerifiedEffortScore(applications);
      return {
        traineeId: profile.userId,
        traineeName: profile.user.fullName,
        regNumber: profile.regNumber,
        programCode: profile.program.hexcoCode,
        programTitle: profile.program.title,
        intakeLabel: profile.intake.label,
        daysWaiting: daysWaitingSince(earliest, now),
        effortScore,
        applicationCount: applications.filter((application) => application.status !== "WITHDRAWN").length,
        daysUntilStart: daysUntil,
      };
    })
    .filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== null);
  const priorityQueue = rankPriorityQueue(priorityCandidates);

  return {
    now,
    shortageRows,
    totalShortage: shortageRows.reduce((total, row) => total + row.shortage, 0),
    totalSpillover: shortageRows.reduce((total, row) => total + row.spilloverSeats, 0),
    placementViews,
    pendingPlacements,
    overduePendingCount: pendingPlacements.filter((placement) => placement.pauseOverdue).length,
    quotaViews,
    staleQuotaCount: quotaViews.filter((quota) => quota.stale).length,
    priorityQueue,
    submittedLogCount,
  };
}

function generateTemporaryPassword(): string {
  return `Ojet-${crypto.randomBytes(6).toString("base64url")}`;
}

export interface ImportedCredential {
  fullName: string;
  email: string;
  regNumber: string;
  temporaryPassword: string;
}

export async function importTraineeCsv(csvText: string, actor: Actor) {
  const [programs, intakes, existingUsers, existingProfiles, polytechnic] = await Promise.all([
    prisma.program.findMany({ select: { id: true, hexcoCode: true }, orderBy: { hexcoCode: "asc" } }),
    prisma.intake.findMany({ select: { id: true, label: true, status: true } }),
    prisma.user.findMany({ select: { email: true } }),
    prisma.traineeProfile.findMany({ select: { regNumber: true } }),
    actor.polytechnicId
      ? prisma.polytechnic.findUnique({ where: { id: actor.polytechnicId } })
      : prisma.polytechnic.findFirst({ orderBy: { createdAt: "asc" } }),
  ]);
  if (!polytechnic) throw new AppError(503, "No polytechnic is configured for this import.", "NOT_CONFIGURED");

  const parsed = parseIntakeRosterCsv({
    csvText,
    programs,
    intakes,
    existingEmails: existingUsers.map((user) => user.email),
    existingRegNumbers: existingProfiles.map((profile) => profile.regNumber),
  });
  if (parsed.errors.length > 0) {
    throw new AppError(
      400,
      "CSV contains validation errors. No trainees were imported.",
      "CSV_INVALID",
      parsed.errors
    );
  }

  const prepared = await Promise.all(
    parsed.rows.map(async (row) => {
      const temporaryPassword = generateTemporaryPassword();
      return { row, temporaryPassword, passwordHash: await hashPassword(temporaryPassword) };
    })
  );

  try {
    await prisma.$transaction(async (tx) => {
      for (const entry of prepared) {
        const { row } = entry;
        await tx.user.create({
          data: {
            email: row.email,
            fullName: row.fullName,
            passwordHash: entry.passwordHash,
            role: "TRAINEE",
            polytechnicId: polytechnic.id,
            termsAcceptedAt: null,
            termsVersion: null,
            traineeProfile: {
              create: {
                regNumber: row.regNumber,
                programId: row.programId,
                intakeId: row.intakeId,
                studyMode: row.studyMode,
                preferredCity: row.preferredCity,
                province: row.province,
                relocationScope: row.relocationScope,
              },
            },
          },
        });
      }
      await tx.auditSnapshot.create({
        data: {
          entityType: "ROSTER",
          entityId: polytechnic.id,
          action: "INTAKE_CSV_IMPORTED",
          payloadJson: {
            importedCount: prepared.length,
            intakeLabels: [...new Set(parsed.rows.map((row) => row.intakeLabel))],
            programCodes: [...new Set(parsed.rows.map((row) => row.programCode))],
          },
          actorLabel: actor.fullName,
          actorUserId: actor.id,
        },
      });
    });
  } catch (error) {
    if (isPrismaUniqueError(error)) {
      throw new AppError(409, "Roster changed during import. Review duplicates and try again.", "IMPORT_CONFLICT");
    }
    throw error;
  }

  void captureProductEvent({
    event: "intake_csv_imported",
    distinctId: actor.id,
    properties: { importedCount: prepared.length, termsVersion: getCurrentTermsVersion() },
  });
  const credentials: ImportedCredential[] = isLocalPilotMode()
    ? prepared.map((entry) => ({
        fullName: entry.row.fullName,
        email: entry.row.email,
        regNumber: entry.row.regNumber,
        temporaryPassword: entry.temporaryPassword,
      }))
    : [];
  return { importedCount: prepared.length, credentials };
}

export async function reassignSupervisor(
  placementId: string,
  input: ReassignSupervisorInput,
  actor: Actor
) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const placement = await tx.placement.findUnique({ where: { id: placementId } });
    if (!placement) throw new AppError(404, "Placement not found.", "NOT_FOUND");
    if (placement.status === "COMPLETED" || placement.status === "TERMINATED_HOST") {
      throw new AppError(409, "Completed or terminated placements cannot be reassigned.", "PLACEMENT_CLOSED");
    }
    const revoked = await tx.magicToken.updateMany({
      where: {
        supervisorEmail: placement.supervisorEmail,
        usedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: now },
    });
    const updated = await tx.placement.update({
      where: { id: placement.id },
      data: { supervisorName: input.supervisorName, supervisorEmail: input.supervisorEmail },
    });
    await tx.auditSnapshot.create({
      data: {
        entityType: "PLACEMENT",
        entityId: placement.id,
        action: "SUPERVISOR_REASSIGNED",
        payloadJson: {
          revokedTokenCount: revoked.count,
          supervisorChanged: true,
        },
        actorLabel: actor.fullName,
        actorUserId: actor.id,
      },
    });
    return updated;
  });
}

export async function updateTraineeCompliance(
  traineeId: string,
  input: ComplianceInput,
  actor: Actor
) {
  return prisma.$transaction(async (tx) => {
    const profile = await tx.traineeProfile.findUnique({
      where: { userId: traineeId },
      include: { placement: true, user: { select: { fullName: true } } },
    });
    if (!profile) throw new AppError(404, "Trainee not found.", "NOT_FOUND");
    if (input.assessmentCount !== undefined) {
      if (!profile.placement) {
        throw new AppError(409, "Trainee has no placement record to attach assessments to.", "NO_PLACEMENT");
      }
      await tx.placement.update({
        where: { id: profile.placement.id },
        data: { assessmentCount: input.assessmentCount },
      });
    }
    if (input.examFeeCleared !== undefined) {
      await tx.traineeProfile.update({
        where: { userId: traineeId },
        data: { examFeeCleared: input.examFeeCleared },
      });
    }
    await tx.auditSnapshot.create({
      data: {
        entityType: "TRAINEE_PROFILE",
        entityId: traineeId,
        action: "TRAINEE_COMPLIANCE_UPDATED",
        payloadJson: {
          ...(input.assessmentCount !== undefined ? { assessmentCount: input.assessmentCount } : {}),
          ...(input.examFeeCleared !== undefined ? { examFeeCleared: input.examFeeCleared } : {}),
        },
        actorLabel: actor.fullName,
        actorUserId: actor.id,
      },
    });
    return { traineeId, traineeName: profile.user.fullName };
  });
}

export async function getZimdefRoster() {
  const placements = await prisma.placement.findMany({
    where: {
      status: { in: ["ACTIVE", "COMPLETED"] },
      zimdefIndemnityConfirmedAt: { not: null },
      trainee: { studyMode: "FULL_TIME" },
    },
    include: {
      hostOrg: { select: { canonicalName: true, branchCity: true, province: true } },
      trainee: {
        include: {
          user: { select: { fullName: true } },
          program: { select: { title: true, hexcoCode: true, level: true } },
        },
      },
    },
    orderBy: { confirmedAt: "asc" },
  });
  return placements.map((placement) => ({
    traineeId: placement.traineeId,
    traineeName: placement.trainee.user.fullName,
    regNumber: placement.trainee.regNumber,
    programCode: placement.trainee.program.hexcoCode,
    programTitle: placement.trainee.program.title,
    level: placement.trainee.program.level,
    studyMode: placement.trainee.studyMode,
    hostName: placement.hostOrg.canonicalName,
    branchCity: placement.hostOrg.branchCity,
    province: placement.hostOrg.province,
    placementStatus: placement.status,
    startDate: placement.startDate,
    confirmedAt: placement.confirmedAt,
    zimdefConfirmedAt: placement.zimdefIndemnityConfirmedAt,
    assessmentCount: placement.assessmentCount,
    examFeeCleared: placement.trainee.examFeeCleared,
  }));
}

function csvCell(value: string | number | Date | null | undefined): string {
  let text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export async function buildZimdefRosterCsv() {
  const rows = await getZimdefRoster();
  const header = [
    "Candidate No.",
    "Trainee Name",
    "Programme Code",
    "Programme",
    "Level",
    "Study Mode",
    "Host Organisation",
    "Branch City",
    "Province",
    "Placement Status",
    "Start Date",
    "ZIMDEF Indemnity Confirmed",
    "Assessments",
    "Exam Fee Cleared",
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.regNumber,
        row.traineeName,
        row.programCode,
        row.programTitle,
        row.level,
        row.studyMode,
        row.hostName,
        row.branchCity,
        row.province,
        row.placementStatus,
        row.startDate,
        row.zimdefConfirmedAt,
        row.assessmentCount,
        row.examFeeCleared ? "Yes" : "No",
      ]
        .map(csvCell)
        .join(",")
    );
  }
  return { csv: `\uFEFF${lines.join("\r\n")}\r\n`, rowCount: rows.length };
}

export async function recordZimdefRosterExport(actor: Actor, rowCount: number) {
  await prisma.auditSnapshot.create({
    data: {
      entityType: "ZIMDEF_ROSTER",
      entityId: actor.polytechnicId ?? "national",
      action: "ZIMDEF_ROSTER_EXPORTED",
      payloadJson: { rowCount },
      actorLabel: actor.fullName,
      actorUserId: actor.id,
    },
  });
}

export interface PostureItem {
  key: string;
  label: string;
  status: "configured" | "not_configured" | "planned" | "gated";
  detail: string;
}

export function buildSecurityPosture(): PostureItem[] {
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim());
  const hasPostHog = Boolean(process.env.POSTHOG_API_KEY?.trim());
  const hstsEnabled = process.env.ENABLE_HSTS === "true";
  const localPilot = isLocalPilotMode();
  return [
    {
      key: "sessions",
      label: "Session Cookies",
      status: "configured",
      detail: "HTTP-only, SameSite=Lax, jose HS256, role-based TTL, token-version revocation on logout.",
    },
    {
      key: "passwords",
      label: "Password Hashing",
      status: "configured",
      detail: "bcrypt cost 12; generic login errors; dummy-hash timing equalisation for unknown emails.",
    },
    {
      key: "headers",
      label: "Security Headers",
      status: "configured",
      detail: "Content-Security-Policy, frame-ancestors none, nosniff, Referrer-Policy, Permissions-Policy.",
    },
    {
      key: "hsts",
      label: "Strict Transport Security",
      status: hstsEnabled ? "configured" : "gated",
      detail: hstsEnabled ? "HSTS enabled via ENABLE_HSTS." : "Gated behind ENABLE_HSTS until served over HTTPS.",
    },
    {
      key: "rate-limit",
      label: "Rate Limiter",
      status: "configured",
      detail: "In-memory sliding window on login, registration, magic-link actions, imports, uploads, and exports.",
    },
    {
      key: "consent",
      label: "Versioned Legal Consent",
      status: "configured",
      detail: `Current version ${getCurrentTermsVersion()} enforced server-side; consent timestamp persisted.`,
    },
    {
      key: "resend",
      label: "Resend Email",
      status: hasResend ? "configured" : "not_configured",
      detail: hasResend
        ? "Configured; transactional magic links delivered with a 5s timeout."
        : "Safe skip; no network calls. Local Pilot Mode shows a one-time copy link when a token is created.",
    },
    {
      key: "posthog",
      label: "PostHog Analytics",
      status: hasPostHog ? "configured" : "not_configured",
      detail: hasPostHog
        ? "Server-side sanitized capture enabled; PII-like properties stripped."
        : "Disabled; zero network calls.",
    },
    {
      key: "two-factor",
      label: "Two-Factor Authentication",
      status: "planned",
      detail: "TOTP/WebAuthn plan documented for P1; intentionally shown as Planned with no fake toggle.",
    },
    {
      key: "pdf",
      label: "Binary PDF Export",
      status: "planned",
      detail: "Print-ready A4 booklet route available now; server-side binary PDF waits on package approval.",
    },
    {
      key: "uploads",
      label: "Private File Storage",
      status: "configured",
      detail: "Magic-byte + MIME + 5 MB validation; files stored outside public/ and served via guarded handler.",
    },
    {
      key: "mode",
      label: "Runtime Mode",
      status: localPilot ? "gated" : "configured",
      detail: localPilot
        ? "Local Pilot Mode is on; raw magic-link previews appear only in creation responses and are never logged."
        : "Local Pilot Mode is off; magic links are delivered only through the configured email adapter.",
    },
  ];
}

export async function getBoardAdminOverview(now = new Date()) {
  const [polytechnics, shortageRows, audits, totals] = await Promise.all([
    prisma.polytechnic.findMany({
      include: {
        _count: { select: { users: true } },
        users: { where: { role: "TRAINEE" }, select: { id: true } },
      },
      orderBy: { name: "asc" },
    }),
    getShortageRows(null, now),
    prisma.auditSnapshot.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { actor: { select: { fullName: true, role: true } } },
    }),
    Promise.all([
      prisma.user.count(),
      prisma.traineeProfile.count(),
      prisma.traineeProfile.count({ where: { placementStatus: { in: ["PLACED", "SELF_PLACED"] } } }),
      prisma.traineeProfile.count({ where: { placementStatus: "UNPLACED" } }),
      prisma.placement.count({ where: { status: "PENDING_HOST_VERIFICATION" } }),
      prisma.weeklyLog.count({ where: { state: "APPROVED" } }),
      prisma.hostOrg.count({ where: { verified: true } }),
      prisma.cohortQuota.count({ where: { status: "OPEN" } }),
    ]),
  ]);
  const [
    userCount,
    traineeCount,
    placedOrSelfPlacedCount,
    unplacedCount,
    pendingVerificationCount,
    approvedLogCount,
    verifiedHostCount,
    openQuotaCount,
  ] = totals;

  const programmeMap = new Map<
    string,
    { programCode: string; programTitle: string; level: string; province: string; unplaced: number; seats: number; shortage: number }
  >();
  for (const row of shortageRows) {
    const key = `${row.programCode}|${row.level}|${row.province}`;
    const entry = programmeMap.get(key) ?? {
      programCode: row.programCode,
      programTitle: row.programTitle,
      level: row.level,
      province: row.province,
      unplaced: 0,
      seats: 0,
      shortage: 0,
    };
    entry.unplaced += row.unplacedTrainees;
    entry.seats += row.openVerifiedSeats;
    entry.shortage += row.shortage;
    programmeMap.set(key, entry);
  }

  return {
    now,
    polytechnics: polytechnics.map((polytechnic) => ({
      id: polytechnic.id,
      name: polytechnic.name,
      city: polytechnic.city,
      province: polytechnic.province,
      userCount: polytechnic._count.users,
      traineeCount: polytechnic.users.length,
    })),
    totals: {
      userCount,
      traineeCount,
      placedOrSelfPlacedCount,
      unplacedCount,
      pendingVerificationCount,
      approvedLogCount,
      verifiedHostCount,
      openQuotaCount,
      totalShortage: shortageRows.reduce((sum, row) => sum + row.shortage, 0),
    },
    shortageRows: shortageRows.sort((a, b) => b.shortage - a.shortage),
    programmeShortages: [...programmeMap.values()].sort((a, b) => b.shortage - a.shortage),
    audits: audits.map((audit) => ({
      id: audit.id,
      entityType: audit.entityType,
      entityId: audit.entityId,
      action: audit.action,
      outcome: audit.outcome,
      actorLabel: audit.actor?.fullName ?? audit.actorLabel,
      actorRole: audit.actor?.role ?? null,
      createdAt: audit.createdAt,
      summary: JSON.stringify(audit.payloadJson).slice(0, 180),
    })),
    posture: buildSecurityPosture(),
  };
}
