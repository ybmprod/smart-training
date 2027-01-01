import { describe, expect, it } from "vitest";
import {
  canTransitionWeeklyLog,
  computeBookletVerificationHash,
  computeCanonicalLogHash,
  evaluateBookletEligibility,
  isTraineeEditableState,
  validateWeeklyLogSubmission,
  type CanonicalLogPayload,
  type WeeklyLogStateValue,
} from "@/domain/logbook/WeeklyLogRules";

const words = (count: number) => Array.from({ length: count }, (_, index) => `word${index}`).join(" ");

function validWorkedInput(overrides: Partial<Parameters<typeof validateWeeklyLogSubmission>[0]> = {}) {
  return {
    workStatus: "WORKED" as const,
    daysAttended: 5,
    maxWorkingDays: 5,
    moduleTags: ["Electrical Principles"],
    summary: words(100),
    toolsUsed: "Multimeter",
    evidenceUrls: [],
    ...overrides,
  };
}

function logPayload(overrides: Partial<CanonicalLogPayload> = {}): CanonicalLogPayload {
  return {
    placementId: "placement-1",
    weekNumber: 3,
    startDateIso: "2027-01-11",
    endDateIso: "2027-01-17",
    workStatus: "WORKED",
    daysAttended: 5,
    moduleTags: ["Electrical Principles", "Workshop Practice"],
    summary: "Wired a three-phase distribution board and tested it.",
    toolsUsed: "Multimeter, screwdriver",
    lessonLearned: "Label every conductor before termination.",
    evidenceUrls: ["/api/files/a.pdf", "/api/files/b.pdf"],
    ...overrides,
  };
}

describe("REQ-006 weekly log state machine", () => {
  const states: WeeklyLogStateValue[] = ["DRAFT", "SUBMITTED", "CHANGES_REQUESTED", "APPROVED", "MISSED"];

  it("allows the documented happy path transitions for the right actors", () => {
    expect(canTransitionWeeklyLog("DRAFT", "SUBMITTED", "TRAINEE")).toBe(true);
    expect(canTransitionWeeklyLog("SUBMITTED", "APPROVED", "SUPERVISOR")).toBe(true);
    expect(canTransitionWeeklyLog("APPROVED", "CHANGES_REQUESTED", "COORDINATOR")).toBe(true);
    expect(canTransitionWeeklyLog("APPROVED", "CHANGES_REQUESTED", "BOARD_ADMIN")).toBe(true);
    expect(canTransitionWeeklyLog("CHANGES_REQUESTED", "SUBMITTED", "TRAINEE")).toBe(true);
  });

  it("blocks actors from approving, submitting, or reopening on their own", () => {
    expect(canTransitionWeeklyLog("SUBMITTED", "APPROVED", "TRAINEE")).toBe(false);
    expect(canTransitionWeeklyLog("SUBMITTED", "APPROVED", "COORDINATOR")).toBe(false);
    expect(canTransitionWeeklyLog("SUBMITTED", "APPROVED", "BOARD_ADMIN")).toBe(false);
    expect(canTransitionWeeklyLog("APPROVED", "CHANGES_REQUESTED", "SUPERVISOR")).toBe(false);
    expect(canTransitionWeeklyLog("APPROVED", "CHANGES_REQUESTED", "TRAINEE")).toBe(false);
    expect(canTransitionWeeklyLog("DRAFT", "SUBMITTED", "SUPERVISOR")).toBe(false);
    expect(canTransitionWeeklyLog("SUBMITTED", "SUBMITTED", "TRAINEE")).toBe(false);
  });

  it("marks approved and missed entries as final for trainees", () => {
    for (const from of states) {
      for (const to of states) {
        const allowed = canTransitionWeeklyLog(from, to, "TRAINEE");
        if (from === "APPROVED" || from === "MISSED") expect(allowed).toBe(false);
      }
    }
    expect(canTransitionWeeklyLog("MISSED", "SUBMITTED", "COORDINATOR")).toBe(false);
    expect(canTransitionWeeklyLog("SUBMITTED", "MISSED", "COORDINATOR")).toBe(true);
    expect(canTransitionWeeklyLog("SUBMITTED", "MISSED", "BOARD_ADMIN")).toBe(true);
    expect(canTransitionWeeklyLog("SUBMITTED", "MISSED", "TRAINEE")).toBe(false);
  });

  it("only allows trainees to edit drafts and returned weeks", () => {
    expect(isTraineeEditableState("DRAFT")).toBe(true);
    expect(isTraineeEditableState("CHANGES_REQUESTED")).toBe(true);
    expect(isTraineeEditableState("SUBMITTED")).toBe(false);
    expect(isTraineeEditableState("APPROVED")).toBe(false);
    expect(isTraineeEditableState("MISSED")).toBe(false);
  });
});

describe("REQ-006 weekly log validation", () => {
  it("accepts a worked week within every limit", () => {
    expect(validateWeeklyLogSubmission(validWorkedInput())).toEqual([]);
    expect(validateWeeklyLogSubmission(validWorkedInput({ summary: words(80) }))).toEqual([]);
    expect(validateWeeklyLogSubmission(validWorkedInput({ summary: words(200) }))).toEqual([]);
  });

  it("rejects summaries outside 80-200 words", () => {
    expect(validateWeeklyLogSubmission(validWorkedInput({ summary: words(79) }))).toEqual([
      "Work summary must be 80–200 words (currently 79).",
    ]);
    expect(validateWeeklyLogSubmission(validWorkedInput({ summary: words(201) }))).toEqual([
      "Work summary must be 80–200 words (currently 201).",
    ]);
  });

  it("requires 1-3 module tags, tools, and at most two evidence files", () => {
    const errors = validateWeeklyLogSubmission(
      validWorkedInput({
        moduleTags: [],
        toolsUsed: "  ",
        evidenceUrls: ["/api/files/1.png", "/api/files/2.png", "/api/files/3.png"],
      })
    );
    expect(errors).toContain("Select 1–3 HEXCO syllabus modules.");
    expect(errors).toContain("List the tools or equipment used this week.");
    expect(errors).toContain("Attach at most 2 evidence images.");
  });

  it("caps attended days by the working days available in the week", () => {
    expect(validateWeeklyLogSubmission(validWorkedInput({ daysAttended: 6 })).join(" ")).toContain("between 0 and 5");
    expect(validateWeeklyLogSubmission(validWorkedInput({ daysAttended: -1 })).join(" ")).toContain("between 0 and 5");
    expect(validateWeeklyLogSubmission(validWorkedInput({ daysAttended: 4, maxWorkingDays: 3 })).join(" ")).toContain(
      "between 0 and 3"
    );
  });

  it("collapses non-working weeks to a short reason only", () => {
    for (const workStatus of ["APPROVED_LEAVE", "SICK", "HOST_DOWNTIME"] as const) {
      expect(
        validateWeeklyLogSubmission(
          validWorkedInput({ workStatus, moduleTags: [], summary: "Approved medical leave.", toolsUsed: "" })
        )
      ).toEqual([]);
      expect(validateWeeklyLogSubmission(validWorkedInput({ workStatus, summary: "abc" }))).toEqual([
        "Provide a brief reason for the non-working week.",
      ]);
    }
  });
});

describe("REQ-006 canonical log hashing", () => {
  it("produces a deterministic sha256 hash independent of tag and evidence order", () => {
    const base = computeCanonicalLogHash(logPayload());
    expect(base).toMatch(/^[0-9a-f]{64}$/);
    const reordered = computeCanonicalLogHash(
      logPayload({
        moduleTags: ["Workshop Practice", "Electrical Principles"],
        evidenceUrls: ["/api/files/b.pdf", "/api/files/a.pdf"],
        summary: "  Wired a three-phase distribution board and tested it.  ",
        toolsUsed: "Multimeter, screwdriver ",
      })
    );
    expect(reordered).toBe(base);
  });

  it("changes the hash when any protected field changes", () => {
    const base = computeCanonicalLogHash(logPayload());
    expect(computeCanonicalLogHash(logPayload({ summary: "Different summary." }))).not.toBe(base);
    expect(computeCanonicalLogHash(logPayload({ daysAttended: 4 }))).not.toBe(base);
    expect(computeCanonicalLogHash(logPayload({ weekNumber: 4 }))).not.toBe(base);
    expect(computeCanonicalLogHash(logPayload({ workStatus: "SICK" }))).not.toBe(base);
    expect(computeCanonicalLogHash(logPayload({ startDateIso: "2027-01-12" }))).not.toBe(base);
  });
});

describe("REQ-007 booklet eligibility gates", () => {
  it("requires 8 elapsed months on the 12-month track", () => {
    const eligible = evaluateBookletEligibility({
      ojetDurationMonths: 12,
      approvedWeeksCount: 20,
      elapsedMonths: 8,
      assessmentCount: 2,
      examFeeCleared: true,
    });
    expect(eligible).toEqual({ eligible: true, missingGates: [], requiredMonths: 8, requiredWeeks: 52 });

    const early = evaluateBookletEligibility({
      ojetDurationMonths: 12,
      approvedWeeksCount: 40,
      elapsedMonths: 7,
      assessmentCount: 2,
      examFeeCleared: true,
    });
    expect(early.eligible).toBe(false);
    expect(early.missingGates).toEqual(["Minimum 8 months completed on the 12-month track"]);
  });

  it("requires 26 approved weeks or 6 elapsed months on the 6-month track", () => {
    const byWeeks = evaluateBookletEligibility({
      ojetDurationMonths: 6,
      approvedWeeksCount: 26,
      elapsedMonths: 5,
      assessmentCount: 2,
      examFeeCleared: true,
    });
    expect(byWeeks.eligible).toBe(true);
    expect(byWeeks.requiredMonths).toBe(6);
    expect(byWeeks.requiredWeeks).toBe(26);

    const byTime = evaluateBookletEligibility({
      ojetDurationMonths: 6,
      approvedWeeksCount: 12,
      elapsedMonths: 6,
      assessmentCount: 2,
      examFeeCleared: true,
    });
    expect(byTime.eligible).toBe(true);

    const incomplete = evaluateBookletEligibility({
      ojetDurationMonths: 6,
      approvedWeeksCount: 25,
      elapsedMonths: 5,
      assessmentCount: 1,
      examFeeCleared: false,
    });
    expect(incomplete.eligible).toBe(false);
    expect(incomplete.missingGates).toEqual([
      "Full 6-month (26-week) attachment completion",
      "At least 2 completed assessments",
      "Exam fee clearance confirmed by coordinator",
    ]);
  });

  it("computes an order-independent booklet verification hash", () => {
    const a = computeBookletVerificationHash("HEX/2027/001", ["hash-b", "hash-a", "hash-c"]);
    const b = computeBookletVerificationHash("HEX/2027/001", ["hash-a", "hash-c", "hash-b"]);
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(computeBookletVerificationHash("HEX/2027/002", ["hash-b", "hash-a", "hash-c"])).not.toBe(a);
    expect(computeBookletVerificationHash("HEX/2027/001", ["hash-a"])).not.toBe(a);
  });
});
