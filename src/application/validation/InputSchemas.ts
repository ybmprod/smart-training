import { z } from "zod";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emailField = z
  .string()
  .trim()
  .min(5, "Enter a valid email address.")
  .max(160, "Email address is too long.")
  .regex(EMAIL_PATTERN, "Enter a valid email address.")
  .transform((value) => value.toLowerCase());

const passwordField = z
  .string()
  .min(10, "Password must be at least 10 characters.")
  .max(128, "Password is too long.");

const isoDateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD format.");

export const registerSchema = z
  .strictObject({
    fullName: z.string().trim().min(2, "Full name is required.").max(140),
    email: emailField,
    password: passwordField,
    regNumber: z
      .string()
      .trim()
      .min(3, "Candidate No. is required.")
      .max(60)
      .transform((value) => value.toUpperCase()),
    programId: z.string().trim().min(1, "Select a programme."),
    intakeId: z.string().trim().min(1, "Select an intake."),
    studyMode: z.enum(["FULL_TIME", "PART_TIME", "BLOCK_RELEASE"]),
    preferredCity: z.string().trim().min(2, "Preferred city is required.").max(80),
    province: z.string().trim().min(2, "Province is required.").max(80),
    relocationScope: z.enum(["SAME_CITY", "PROVINCE", "ANYWHERE"]),
    termsAccepted: z.literal(true, { message: "You must accept the legal terms to register." }),
  })
  .strict();

export const loginSchema = z
  .strictObject({
    email: emailField,
    password: z.string().min(1, "Password is required.").max(128),
  })
  .strict();

export const consentSchema = z
  .strictObject({
    termsAccepted: z.literal(true, { message: "You must accept the current legal terms to continue." }),
  })
  .strict();

export const applicationCreateSchema = z.discriminatedUnion("channel", [
  z.strictObject({
    channel: z.literal("IN_SYSTEM"),
    quotaId: z.string().trim().min(1, "Select an open verified quota."),
    coverNote: z.string().trim().max(6000, "Cover note is too long."),
    evidenceUrl: z.string().trim().min(3, "Provide a CV reference or upload link.").max(255),
  }),
  z.strictObject({
    channel: z.literal("EXTERNAL_PORTAL"),
    orgNameRaw: z.string().trim().min(2, "Organisation name is required.").max(160),
    branchCityRaw: z.string().trim().min(2, "Branch city is required.").max(80),
    externalRef: z.string().trim().min(2, "Portal reference is required.").max(120),
    submittedDate: isoDateField.optional(),
    coverNote: z.string().trim().max(1000).optional(),
    evidenceUrl: z.string().trim().max(255).optional(),
  }),
  z.strictObject({
    channel: z.literal("PHYSICAL_DROPOFF"),
    orgNameRaw: z.string().trim().min(2, "Organisation name is required.").max(160),
    branchCityRaw: z.string().trim().min(2, "Branch city is required.").max(80),
    submittedDate: isoDateField,
    recipientName: z.string().trim().max(140).optional(),
    evidenceUrl: z.string().trim().max(255).optional(),
  }),
]);

const weekOneBase = {
  supervisorName: z.string().trim().min(2, "Supervisor name is required.").max(140),
  supervisorEmail: emailField,
};

export const startWeekOneSchema = z.union([
  z.strictObject({
    applicationId: z.string().trim().min(1),
    ...weekOneBase,
  }),
  z.strictObject({
    hostName: z.string().trim().min(2, "Host organisation is required.").max(160),
    branchCity: z.string().trim().min(2, "Branch city is required.").max(80),
    province: z.string().trim().min(2, "Province is required.").max(80),
    sourceChannel: z.enum(["EXTERNAL_PORTAL", "PHYSICAL_DROPOFF"]),
    ...weekOneBase,
  }),
]);

export const weeklyLogSaveSchema = z
  .strictObject({
    weekNumber: z.number().int().min(1, "Week number must be at least 1.").max(52),
    workStatus: z.enum(["WORKED", "APPROVED_LEAVE", "SICK", "HOST_DOWNTIME"]),
    daysAttended: z.number().int().min(0).max(5),
    moduleTags: z.array(z.string().trim().min(1).max(120)).max(3),
    summary: z.string().trim().max(5000, "Summary is too long."),
    toolsUsed: z.string().trim().max(1000, "Tools field is too long."),
    lessonLearned: z.string().trim().max(1000, "Lesson field is too long."),
    evidenceUrls: z.array(z.string().trim().min(3).max(255)).max(5),
    submit: z.boolean(),
  })
  .strict();

export const importCsvSchema = z
  .strictObject({
    csvText: z.string().min(1, "Paste or upload CSV content first.").max(500_000),
  })
  .strict();

export const reassignSupervisorSchema = z
  .strictObject({
    supervisorName: z.string().trim().min(2, "Supervisor name is required.").max(140),
    supervisorEmail: emailField,
  })
  .strict();

export const reopenWeekSchema = z
  .strictObject({
    note: z.string().trim().min(5, "Explain why the approved week is being reopened.").max(1000),
  })
  .strict();

export const complianceSchema = z
  .strictObject({
    assessmentCount: z.number().int().min(0).max(20).optional(),
    examFeeCleared: z.boolean().optional(),
  })
  .strict()
  .refine((value) => value.assessmentCount !== undefined || value.examFeeCleared !== undefined, {
    message: "Provide at least one compliance field to update.",
  });

export const magicLinkRequestSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("WEEKLY_BATCH"), placementId: z.string().trim().min(1) }),
  z.strictObject({ kind: z.literal("QUOTA_RECONFIRM"), quotaId: z.string().trim().min(1) }),
]);

export const confirmWeekOneSchema = z
  .strictObject({
    indemnityConfirmed: z.literal(true, { message: "Confirm the ZIMDEF indemnity form is in place." }),
    indemnityReference: z.string().trim().min(3, "Provide an indemnity reference or document link.").max(255),
  })
  .strict();

export const weeklyBatchActionSchema = z
  .strictObject({
    action: z.enum(["APPROVE", "REQUEST_CHANGES"]),
    comment: z.string().trim().max(1000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.action === "REQUEST_CHANGES" && (!value.comment || value.comment.length < 3)) {
      context.addIssue({
        code: "custom",
        path: ["comment"],
        message: "Explain the requested changes in at least 3 characters.",
      });
    }
  });

export const quotaReconfirmSchema = z
  .strictObject({
    confirmed: z.literal(true, { message: "Confirm that the seat counts are still accurate." }),
    note: z.string().trim().max(500).optional(),
  })
  .strict();
