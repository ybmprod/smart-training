import { countWords } from "../calendar/BusinessDays";
import { QUOTA_STALE_DAYS, type CountdownTier } from "./CountdownTiers";

export type RelocationScopeValue = "SAME_CITY" | "PROVINCE" | "ANYWHERE";
export type QuotaStatusValue = "OPEN" | "FULL" | "PAUSED";
export type ApplicationChannelValue = "IN_SYSTEM" | "EXTERNAL_PORTAL" | "PHYSICAL_DROPOFF";
export type DeclineReasonValue =
  | "SKILL_GAP"
  | "ROLE_FILLED"
  | "LOCATION_MISMATCH"
  | "INTERVIEW_PERFORMANCE";

export interface QuotaCandidate {
  id: string;
  programId: string;
  hexcoLevel: string;
  status: QuotaStatusValue;
  totalSeats: number;
  confirmedSeats: number;
  lastConfirmedAt: Date;
  branchCity: string;
  province: string;
  handsOnQualityScore: number; // 0..100 derived from signed past logbooks
  avgResponseBusinessDays: number | null;
}

export interface TraineeMatchContext {
  programId: string;
  hexcoLevel: string;
  preferredCity: string;
  province: string;
  relocationScope: RelocationScopeValue;
  tier: CountdownTier;
}

export interface RankedQuota {
  quota: QuotaCandidate;
  score: number;
  openSeats: number;
  isCohort: boolean;
}

export const COVER_NOTE_MIN_WORDS = 100;
export const COVER_NOTE_MAX_WORDS = 150;
export const ALLOWED_DECLINE_REASONS: ReadonlySet<DeclineReasonValue> = new Set([
  "SKILL_GAP",
  "ROLE_FILLED",
  "LOCATION_MISMATCH",
  "INTERVIEW_PERFORMANCE",
]);

export function calculateShortage(unplacedTrainees: number, openVerifiedSeats: number): number {
  return Math.max(0, Math.max(0, unplacedTrainees) - Math.max(0, openVerifiedSeats));
}

export function calculateSpilloverSeats(unplacedTrainees: number, openVerifiedSeats: number): number {
  return Math.max(0, Math.max(0, openVerifiedSeats) - Math.max(0, unplacedTrainees));
}

export function isQuotaStale(lastConfirmedAt: Date, now: Date): boolean {
  const ageDays = (now.getTime() - lastConfirmedAt.getTime()) / 86_400_000;
  return ageDays > QUOTA_STALE_DAYS;
}

export function matchesRelocationScope(
  quota: Pick<QuotaCandidate, "branchCity" | "province">,
  trainee: Pick<TraineeMatchContext, "preferredCity" | "province" | "relocationScope">
): boolean {
  if (trainee.relocationScope === "ANYWHERE") return true;
  if (trainee.relocationScope === "PROVINCE") {
    return quota.province.toLowerCase() === trainee.province.toLowerCase();
  }
  return quota.branchCity.toLowerCase() === trainee.preferredCity.toLowerCase();
}

export function isQuotaEligible(
  quota: QuotaCandidate,
  trainee: TraineeMatchContext,
  now: Date
): boolean {
  if (quota.status !== "OPEN") return false;
  if (quota.confirmedSeats >= quota.totalSeats) return false;
  if (quota.programId !== trainee.programId) return false;
  if (quota.hexcoLevel !== trainee.hexcoLevel) return false;
  if (isQuotaStale(quota.lastConfirmedAt, now)) return false;
  return matchesRelocationScope(quota, trainee);
}

export function rankEligibleQuotas(
  quotas: QuotaCandidate[],
  trainee: TraineeMatchContext,
  now: Date
): RankedQuota[] {
  return quotas
    .filter((quota) => isQuotaEligible(quota, trainee, now))
    .map((quota) => {
      const openSeats = quota.totalSeats - quota.confirmedSeats;
      const isCohort = quota.totalSeats >= 2;
      const cohortBonus = isCohort ? 40 : 0;
      const qualityBonus = Math.min(100, Math.max(0, quota.handsOnQualityScore)) * 0.3;
      const fastResponseBonus =
        quota.avgResponseBusinessDays !== null && quota.avgResponseBusinessDays < 7 ? 20 : 0;
      const urgencyBoost = trainee.tier === "PRIORITY_QUEUE" ? 15 : 0;
      return {
        quota,
        openSeats,
        isCohort,
        score: Number((cohortBonus + qualityBonus + fastResponseBonus + urgencyBoost).toFixed(2)),
      };
    })
    .sort((a, b) => b.score - a.score || b.openSeats - a.openSeats);
}

export function validateCoverNoteWordCount(note: string): {
  valid: boolean;
  wordCount: number;
  message?: string;
} {
  const wordCount = countWords(note);
  if (wordCount < COVER_NOTE_MIN_WORDS || wordCount > COVER_NOTE_MAX_WORDS) {
    return {
      valid: false,
      wordCount,
      message: `Cover note must be ${COVER_NOTE_MIN_WORDS}–${COVER_NOTE_MAX_WORDS} words (currently ${wordCount}).`,
    };
  }
  return { valid: true, wordCount };
}

export function shouldAwardCohortHostBadge(confirmedCountForProgramBranch: number): boolean {
  return confirmedCountForProgramBranch >= 2;
}
