import crypto from "node:crypto";
import { countWords } from "../calendar/BusinessDays";

export type WorkStatusValue = "WORKED" | "APPROVED_LEAVE" | "SICK" | "HOST_DOWNTIME";
export type WeeklyLogStateValue =
  | "DRAFT"
  | "SUBMITTED"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "MISSED";

export const SUMMARY_MIN_WORDS = 80;
export const SUMMARY_MAX_WORDS = 200;
export const MAX_EVIDENCE_IMAGES = 2;
export const MIN_MODULE_TAGS = 1;
export const MAX_MODULE_TAGS = 3;
export const MIN_ASSESSMENTS_FOR_BOOKLET = 2;

const ALLOWED_TRANSITIONS: Record<WeeklyLogStateValue, ReadonlySet<WeeklyLogStateValue>> = {
  DRAFT: new Set(["SUBMITTED", "MISSED"]),
  SUBMITTED: new Set(["CHANGES_REQUESTED", "APPROVED", "MISSED"]),
  CHANGES_REQUESTED: new Set(["SUBMITTED", "MISSED"]),
  APPROVED: new Set(["CHANGES_REQUESTED"]), // Coordinator-only with mandatory audit snapshot
  MISSED: new Set([]),
};

export interface WeeklyLogValidationInput {
  workStatus: WorkStatusValue;
  daysAttended: number;
  maxWorkingDays: number;
  moduleTags: string[];
  summary: string;
  toolsUsed: string;
  evidenceUrls: string[];
}

export interface CanonicalLogPayload {
  placementId: string;
  weekNumber: number;
  startDateIso: string;
  endDateIso: string;
  workStatus: WorkStatusValue;
  daysAttended: number;
  moduleTags: string[];
  summary: string;
  toolsUsed: string;
  lessonLearned: string;
  evidenceUrls: string[];
}

export function canTransitionWeeklyLog(
  from: WeeklyLogStateValue,
  to: WeeklyLogStateValue,
  actorRole: "TRAINEE" | "SUPERVISOR" | "COORDINATOR" | "BOARD_ADMIN"
): boolean {
  if (!ALLOWED_TRANSITIONS[from].has(to)) return false;
  if (from === "APPROVED" && to === "CHANGES_REQUESTED") {
    return actorRole === "COORDINATOR" || actorRole === "BOARD_ADMIN";
  }
  if (to === "APPROVED") return actorRole === "SUPERVISOR";
  if (to === "SUBMITTED") return actorRole === "TRAINEE";
  if (to === "CHANGES_REQUESTED") return actorRole === "SUPERVISOR" || actorRole === "COORDINATOR";
  if (to === "MISSED") return actorRole === "COORDINATOR" || actorRole === "BOARD_ADMIN";
  return false;
}

export function isTraineeEditableState(state: WeeklyLogStateValue): boolean {
  return state === "DRAFT" || state === "CHANGES_REQUESTED";
}

export function validateWeeklyLogSubmission(input: WeeklyLogValidationInput): string[] {
  const errors: string[] = [];
  if (input.daysAttended < 0 || input.daysAttended > Math.min(5, input.maxWorkingDays)) {
    errors.push(`Attended days must be between 0 and ${Math.min(5, input.maxWorkingDays)}.`);
  }
  if (input.evidenceUrls.length > MAX_EVIDENCE_IMAGES) {
    errors.push(`Attach at most ${MAX_EVIDENCE_IMAGES} evidence images.`);
  }
  if (input.workStatus !== "WORKED") {
    if (input.summary.trim().length < 5) {
      errors.push("Provide a brief reason for the non-working week.");
    }
    return errors;
  }

  if (input.moduleTags.length < MIN_MODULE_TAGS || input.moduleTags.length > MAX_MODULE_TAGS) {
    errors.push(`Select ${MIN_MODULE_TAGS}–${MAX_MODULE_TAGS} HEXCO syllabus modules.`);
  }
  const words = countWords(input.summary);
  if (words < SUMMARY_MIN_WORDS || words > SUMMARY_MAX_WORDS) {
    errors.push(`Work summary must be ${SUMMARY_MIN_WORDS}–${SUMMARY_MAX_WORDS} words (currently ${words}).`);
  }
  if (!input.toolsUsed.trim()) {
    errors.push("List the tools or equipment used this week.");
  }
  return errors;
}

export function computeCanonicalLogHash(payload: CanonicalLogPayload): string {
  const canonical = JSON.stringify({
    placementId: payload.placementId,
    weekNumber: payload.weekNumber,
    startDateIso: payload.startDateIso,
    endDateIso: payload.endDateIso,
    workStatus: payload.workStatus,
    daysAttended: payload.daysAttended,
    moduleTags: [...payload.moduleTags].sort(),
    summary: payload.summary.trim(),
    toolsUsed: payload.toolsUsed.trim(),
    lessonLearned: payload.lessonLearned.trim(),
    evidenceUrls: [...payload.evidenceUrls].sort(),
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export interface BookletGateInput {
  ojetDurationMonths: 6 | 12;
  approvedWeeksCount: number;
  elapsedMonths: number;
  assessmentCount: number;
  examFeeCleared: boolean;
}

export interface BookletEligibility {
  eligible: boolean;
  missingGates: string[];
  requiredMonths: number;
  requiredWeeks: number;
}

export function evaluateBookletEligibility(input: BookletGateInput): BookletEligibility {
  const requiredMonths = input.ojetDurationMonths === 12 ? 8 : 6;
  const requiredWeeks = input.ojetDurationMonths === 12 ? 52 : 26;
  const missingGates: string[] = [];

  if (input.ojetDurationMonths === 12 && input.elapsedMonths < 8) {
    missingGates.push("Minimum 8 months completed on the 12-month track");
  }
  if (input.ojetDurationMonths === 6 && input.approvedWeeksCount < 26 && input.elapsedMonths < 6) {
    missingGates.push("Full 6-month (26-week) attachment completion");
  }
  if (input.assessmentCount < MIN_ASSESSMENTS_FOR_BOOKLET) {
    missingGates.push(`At least ${MIN_ASSESSMENTS_FOR_BOOKLET} completed assessments`);
  }
  if (!input.examFeeCleared) {
    missingGates.push("Exam fee clearance confirmed by coordinator");
  }

  return {
    eligible: missingGates.length === 0,
    missingGates,
    requiredMonths,
    requiredWeeks,
  };
}

export function computeBookletVerificationHash(
  regNumber: string,
  approvedHashes: string[]
): string {
  const payload = `${regNumber}|${[...approvedHashes].sort().join("|")}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}
