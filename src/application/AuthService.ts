import { prisma } from "@/infrastructure/db/PrismaClient";
import { hashPassword, verifyPassword, PASSWORD_MIN_LENGTH } from "@/infrastructure/auth/PasswordHasher";
import { AppError, isPrismaUniqueError } from "@/infrastructure/security/AppError";
import { getCurrentTermsVersion } from "@/infrastructure/config/RuntimeConfig";
import { captureProductEvent } from "@/infrastructure/analytics/PostHogAdapter";
import type { registerSchema } from "@/application/validation/InputSchemas";
import type { z } from "zod";

type RegisterInput = z.infer<typeof registerSchema>;

let dummyHashPromise: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hashPassword("NotARealAccount#2026");
  return dummyHashPromise;
}

export async function registerTrainee(input: RegisterInput) {
  if (input.password.length < PASSWORD_MIN_LENGTH) {
    throw new AppError(400, "Password is too short.", "VALIDATION_FAILED");
  }
  const [program, intake, polytechnic] = await Promise.all([
    prisma.program.findUnique({ where: { id: input.programId } }),
    prisma.intake.findUnique({ where: { id: input.intakeId } }),
    prisma.polytechnic.findFirst({ orderBy: { createdAt: "asc" } }),
  ]);
  if (!program) throw new AppError(400, "Select a valid programme.", "INVALID_PROGRAMME");
  if (!intake || intake.status === "CLOSED" || intake.status === "DRAFT") {
    throw new AppError(400, "Select an open intake.", "INVALID_INTAKE");
  }
  if (!polytechnic) {
    throw new AppError(503, "No polytechnic is configured yet. Contact the coordinator.", "NOT_CONFIGURED");
  }
  const [existingEmail, existingReg] = await Promise.all([
    prisma.user.findUnique({ where: { email: input.email }, select: { id: true } }),
    prisma.traineeProfile.findUnique({ where: { regNumber: input.regNumber }, select: { userId: true } }),
  ]);
  if (existingEmail) throw new AppError(409, "An account with this email already exists.", "EMAIL_TAKEN");
  if (existingReg) throw new AppError(409, "That Candidate No. is already registered.", "REG_TAKEN");

  const passwordHash = await hashPassword(input.password);
  const now = new Date();
  try {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.email,
          fullName: input.fullName,
          passwordHash,
          role: "TRAINEE",
          polytechnicId: polytechnic.id,
          termsAcceptedAt: now,
          termsVersion: getCurrentTermsVersion(),
          traineeProfile: {
            create: {
              regNumber: input.regNumber,
              programId: program.id,
              intakeId: intake.id,
              studyMode: input.studyMode,
              preferredCity: input.preferredCity,
              province: input.province,
              relocationScope: input.relocationScope,
            },
          },
        },
      });
      await tx.auditSnapshot.create({
        data: {
          entityType: "USER",
          entityId: created.id,
          action: "TRAINEE_REGISTERED",
          payloadJson: { programId: program.id, intakeId: intake.id, termsVersion: getCurrentTermsVersion() },
          actorLabel: created.fullName,
          actorUserId: created.id,
        },
      });
      return created;
    });
    void captureProductEvent({ event: "trainee_registered", distinctId: user.id });
    return user;
  } catch (error) {
    if (isPrismaUniqueError(error)) {
      throw new AppError(409, "An account with those details already exists.", "DUPLICATE_ACCOUNT");
    }
    throw error;
  }
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    await verifyPassword(input.password, await getDummyHash());
    throw new AppError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }
  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) throw new AppError(401, "Invalid email or password.", "INVALID_CREDENTIALS");

  await prisma.auditSnapshot.create({
    data: {
      entityType: "AUTH",
      entityId: user.id,
      action: "LOGIN_SUCCEEDED",
      payloadJson: { role: user.role },
      actorLabel: user.fullName,
      actorUserId: user.id,
    },
  });
  void captureProductEvent({ event: "login_succeeded", distinctId: user.id, properties: { role: user.role } });
  const consentCurrent = Boolean(
    user.termsAcceptedAt && user.termsVersion === getCurrentTermsVersion()
  );
  return { user, consentCurrent };
}

export async function acceptCurrentTerms(userId: string, actorName: string) {
  const now = new Date();
  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: userId },
      data: { termsAcceptedAt: now, termsVersion: getCurrentTermsVersion() },
    });
    await tx.auditSnapshot.create({
      data: {
        entityType: "USER",
        entityId: userId,
        action: "LEGAL_TERMS_ACCEPTED",
        payloadJson: { termsVersion: getCurrentTermsVersion() },
        actorLabel: actorName,
        actorUserId: userId,
      },
    });
    return updated;
  });
  return user;
}

export async function revokeUserSessions(userId: string, actorName: string) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  });
  await prisma.auditSnapshot.create({
    data: {
      entityType: "AUTH",
      entityId: userId,
      action: "LOGOUT_SESSIONS_REVOKED",
      payloadJson: { tokenVersion: user.tokenVersion },
      actorLabel: actorName,
      actorUserId: userId,
    },
  });
  return user;
}
