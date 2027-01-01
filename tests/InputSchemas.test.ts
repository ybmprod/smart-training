import { describe, expect, it } from "vitest";
import {
  applicationCreateSchema,
  complianceSchema,
  confirmWeekOneSchema,
  consentSchema,
  importCsvSchema,
  loginSchema,
  magicLinkRequestSchema,
  quotaReconfirmSchema,
  reassignSupervisorSchema,
  registerSchema,
  reopenWeekSchema,
  startWeekOneSchema,
  weeklyBatchActionSchema,
  weeklyLogSaveSchema,
} from "@/application/validation/InputSchemas";

const validRegistration = {
  fullName: "  Nolwazi Ndlovu  ",
  email: "  Nolwazi.Ndlovu@Example.Test ",
  password: "CorrectHorse#2026",
  regNumber: " hex/2027/001 ",
  programId: "program-1",
  intakeId: "intake-1",
  studyMode: "FULL_TIME" as const,
  preferredCity: "Bulawayo",
  province: "Bulawayo",
  relocationScope: "PROVINCE" as const,
  termsAccepted: true as const,
};

describe("Authentication and consent validation", () => {
  it("normalises registration fields and rejects mass-assignment extras", () => {
    const parsed = registerSchema.parse(validRegistration);
    expect(parsed).toMatchObject({
      fullName: "Nolwazi Ndlovu",
      email: "nolwazi.ndlovu@example.test",
      regNumber: "HEX/2027/001",
    });
    expect(
      registerSchema.safeParse({ ...validRegistration, role: "BOARD_ADMIN" }).success
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...validRegistration, termsAccepted: false }).success
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...validRegistration, password: "Short#1" }).success
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...validRegistration, studyMode: "REMOTE" }).success
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...validRegistration, relocationScope: "GLOBAL" }).success
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...validRegistration, email: "not-an-email" }).success
    ).toBe(false);
  });

  it("normalises login emails and requires a password", () => {
    expect(loginSchema.parse({ email: " Lucia.Paredes@Example.Test ", password: "x" })).toEqual({
      email: "lucia.paredes@example.test",
      password: "x",
    });
    expect(loginSchema.safeParse({ email: "lucia.paredes@example.test", password: "" }).success).toBe(false);
    expect(
      loginSchema.safeParse({ email: "lucia.paredes@example.test", password: "x", rememberMe: true }).success
    ).toBe(false);
  });

  it("requires explicit legal consent", () => {
    expect(consentSchema.safeParse({ termsAccepted: true }).success).toBe(true);
    expect(consentSchema.safeParse({ termsAccepted: false }).success).toBe(false);
    expect(consentSchema.safeParse({}).success).toBe(false);
  });
});

describe("Trainee application validation", () => {
  it("requires channel-specific payloads and forbids cross-channel fields", () => {
    expect(
      applicationCreateSchema.safeParse({
        channel: "IN_SYSTEM",
        quotaId: "quota-1",
        coverNote: "A".repeat(100),
        evidenceUrl: "/api/files/cv.pdf",
      }).success
    ).toBe(true);
    expect(
      applicationCreateSchema.safeParse({
        channel: "IN_SYSTEM",
        quotaId: "quota-1",
        coverNote: "A".repeat(100),
        evidenceUrl: "/api/files/cv.pdf",
        orgNameRaw: "Smuggled Host",
      }).success
    ).toBe(false);

    expect(
      applicationCreateSchema.safeParse({
        channel: "EXTERNAL_PORTAL",
        orgNameRaw: "Indaba Ledger Systems",
        branchCityRaw: "Bulawayo",
        externalRef: "PORTAL-42",
      }).success
    ).toBe(true);
    expect(
      applicationCreateSchema.safeParse({
        channel: "PHYSICAL_DROPOFF",
        orgNameRaw: "Indaba Ledger Systems",
        branchCityRaw: "Bulawayo",
        submittedDate: "2026-12-30",
      }).success
    ).toBe(true);
    expect(
      applicationCreateSchema.safeParse({
        channel: "PHYSICAL_DROPOFF",
        orgNameRaw: "Indaba Ledger Systems",
        branchCityRaw: "Bulawayo",
        submittedDate: "30/12/2026",
      }).success
    ).toBe(false);
    expect(
      applicationCreateSchema.safeParse({
        channel: "PHYSICAL_DROPOFF",
        orgNameRaw: "Indaba Ledger Systems",
        branchCityRaw: "Bulawayo",
        submittedDate: "2026-12-30",
        quotaId: "quota-1",
      }).success
    ).toBe(false);
  });

  it("accepts either in-system or external Week 1 start payloads only", () => {
    const supervisor = { supervisorName: "Gareth Holloway", supervisorEmail: "Gareth.Holloway@Example.Test" };
    expect(startWeekOneSchema.parse({ applicationId: "app-1", ...supervisor })).toEqual({
      applicationId: "app-1",
      supervisorName: "Gareth Holloway",
      supervisorEmail: "gareth.holloway@example.test",
    });
    expect(
      startWeekOneSchema.safeParse({
        hostName: "Qhawe Foundry & Switchgear",
        branchCity: "Bulawayo",
        province: "Bulawayo",
        sourceChannel: "PHYSICAL_DROPOFF",
        ...supervisor,
      }).success
    ).toBe(true);
    expect(
      startWeekOneSchema.safeParse({
        hostName: "Qhawe Foundry & Switchgear",
        branchCity: "Bulawayo",
        province: "Bulawayo",
        sourceChannel: "IN_SYSTEM",
        ...supervisor,
      }).success
    ).toBe(false);
    expect(
      startWeekOneSchema.safeParse({
        applicationId: "app-1",
        hostName: "Qhawe Foundry & Switchgear",
        ...supervisor,
      }).success
    ).toBe(false);
  });
});

describe("Weekly log and magic-link validation", () => {
  it("bounds weekly log values and rejects unknown fields", () => {
    const valid = {
      weekNumber: 3,
      workStatus: "WORKED",
      daysAttended: 5,
      moduleTags: ["Electrical Principles"],
      summary: "Summary text",
      toolsUsed: "Multimeter",
      lessonLearned: "Label conductors",
      evidenceUrls: ["/api/files/a.png"],
      submit: true,
    };
    expect(weeklyLogSaveSchema.safeParse(valid).success).toBe(true);
    expect(weeklyLogSaveSchema.safeParse({ ...valid, weekNumber: 0 }).success).toBe(false);
    expect(weeklyLogSaveSchema.safeParse({ ...valid, weekNumber: 53 }).success).toBe(false);
    expect(weeklyLogSaveSchema.safeParse({ ...valid, daysAttended: 6 }).success).toBe(false);
    expect(weeklyLogSaveSchema.safeParse({ ...valid, daysAttended: 2.5 }).success).toBe(false);
    expect(weeklyLogSaveSchema.safeParse({ ...valid, moduleTags: ["A", "B", "C", "D"] }).success).toBe(false);
    expect(weeklyLogSaveSchema.safeParse({ ...valid, approvedByEmail: "x@example.test" }).success).toBe(false);
  });

  it("forbids trainee-supplied approval, supervisor, or ownership fields on magic-link bodies", () => {
    expect(
      weeklyBatchActionSchema.safeParse({ action: "APPROVE" }).success
    ).toBe(true);
    expect(
      weeklyBatchActionSchema.safeParse({ action: "REQUEST_CHANGES", comment: "Add evidence" }).success
    ).toBe(true);
    expect(
      weeklyBatchActionSchema.safeParse({ action: "REQUEST_CHANGES", comment: "" }).success
    ).toBe(false);
    expect(
      weeklyBatchActionSchema.safeParse({ action: "REQUEST_CHANGES", comment: "ab" }).success
    ).toBe(false);
    expect(
      weeklyBatchActionSchema.safeParse({ action: "APPROVE", approvedByEmail: "spoof@example.test" }).success
    ).toBe(false);

    expect(confirmWeekOneSchema.safeParse({ indemnityConfirmed: true, indemnityReference: "ZIM-001" }).success).toBe(true);
    expect(confirmWeekOneSchema.safeParse({ indemnityConfirmed: false, indemnityReference: "ZIM-001" }).success).toBe(false);
    expect(confirmWeekOneSchema.safeParse({ indemnityConfirmed: true, indemnityReference: "x" }).success).toBe(false);
    expect(
      confirmWeekOneSchema.safeParse({ indemnityConfirmed: true, indemnityReference: "ZIM-001", status: "ACTIVE" }).success
    ).toBe(false);

    expect(quotaReconfirmSchema.safeParse({ confirmed: true }).success).toBe(true);
    expect(quotaReconfirmSchema.safeParse({ confirmed: false }).success).toBe(false);
    expect(quotaReconfirmSchema.safeParse({ confirmed: true, totalSeats: 99 }).success).toBe(false);
  });
});

describe("Coordinator administration validation", () => {
  it("validates roster import payload size and content", () => {
    expect(importCsvSchema.safeParse({ csvText: "reg_number,full_name\n" }).success).toBe(true);
    expect(importCsvSchema.safeParse({ csvText: "" }).success).toBe(false);
    expect(importCsvSchema.safeParse({ csvText: "x".repeat(500_001) }).success).toBe(false);
    expect(importCsvSchema.safeParse({ csvText: "a", skipValidation: true }).success).toBe(false);
  });

  it("enforces the five-character reopen note and strict payloads", () => {
    expect(reopenWeekSchema.parse({ note: "  wrong evidence attached  " })).toEqual({ note: "wrong evidence attached" });
    expect(reopenWeekSchema.safeParse({ note: "abcd" }).success).toBe(false);
    expect(reopenWeekSchema.safeParse({ note: "     " }).success).toBe(false);
    expect(reopenWeekSchema.safeParse({ note: "valid note", state: "APPROVED" }).success).toBe(false);
  });

  it("requires at least one compliance field within range", () => {
    expect(complianceSchema.safeParse({ assessmentCount: 2 }).success).toBe(true);
    expect(complianceSchema.safeParse({ examFeeCleared: true }).success).toBe(true);
    expect(complianceSchema.safeParse({ assessmentCount: 2, examFeeCleared: false }).success).toBe(true);
    expect(complianceSchema.safeParse({}).success).toBe(false);
    expect(complianceSchema.safeParse({ assessmentCount: 21 }).success).toBe(false);
    expect(complianceSchema.safeParse({ assessmentCount: -1 }).success).toBe(false);
    expect(complianceSchema.safeParse({ assessmentCount: 1.5 }).success).toBe(false);
    expect(complianceSchema.safeParse({ assessmentCount: 2, traineeId: "someone-else" }).success).toBe(false);
  });

  it("normalises supervisor reassignment emails", () => {
    expect(
      reassignSupervisorSchema.parse({
        supervisorName: "  Thandiwe Ncube ",
        supervisorEmail: " Thandiwe.Ncube@Example.Test ",
      })
    ).toEqual({ supervisorName: "Thandiwe Ncube", supervisorEmail: "thandiwe.ncube@example.test" });
    expect(
      reassignSupervisorSchema.safeParse({ supervisorName: "T", supervisorEmail: "thandiwe@example.test" }).success
    ).toBe(false);
    expect(
      reassignSupervisorSchema.safeParse({
        supervisorName: "Thandiwe Ncube",
        supervisorEmail: "thandiwe@example.test",
        revokeOldLinks: false,
      }).success
    ).toBe(false);
  });

  it("discriminates magic-link request kinds and rejects mismatched targets", () => {
    expect(magicLinkRequestSchema.safeParse({ kind: "WEEKLY_BATCH", placementId: "placement-1" }).success).toBe(true);
    expect(magicLinkRequestSchema.safeParse({ kind: "QUOTA_RECONFIRM", quotaId: "quota-1" }).success).toBe(true);
    expect(magicLinkRequestSchema.safeParse({ kind: "WEEKLY_BATCH", quotaId: "quota-1" }).success).toBe(false);
    expect(magicLinkRequestSchema.safeParse({ kind: "WEEK1_CONFIRM", placementId: "placement-1" }).success).toBe(false);
    expect(
      magicLinkRequestSchema.safeParse({ kind: "WEEKLY_BATCH", placementId: "placement-1", scope: "ADMIN" }).success
    ).toBe(false);
    expect(
      magicLinkRequestSchema.safeParse({ kind: "QUOTA_RECONFIRM", quotaId: "quota-1", supervisorEmail: "x@example.test" })
        .success
    ).toBe(false);
  });
});
