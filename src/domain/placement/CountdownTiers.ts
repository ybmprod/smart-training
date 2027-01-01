import { businessDaysBetween, calendarDaysUntil } from "../calendar/BusinessDays";

export type CountdownTier =
  | "OPEN_SEARCH"
  | "COHORT_PUSH"
  | "PRIORITY_QUEUE"
  | "DIRECT_CLEARING";

export type CountdownStateValue = "RUNNING" | "PAUSED" | "STOPPED";

export const WEEK1_PAUSE_LIMIT_DAYS = 7;
export const DEFAULT_ACTIVE_CAP = 3;
export const COHORT_PUSH_ACTIVE_CAP = 5;
export const IN_SYSTEM_EXPIRY_BUSINESS_DAYS = 10;
export const EXTERNAL_CHECKIN_BUSINESS_DAYS = 14;
export const QUOTA_STALE_DAYS = 21;

export interface CountdownEvaluation {
  daysUntilStart: number;
  tier: CountdownTier;
  maxActiveApplications: number;
  nudgeHostsToCohort: boolean;
  priorityQueueActive: boolean;
  directClearingActive: boolean;
}

export function resolveCountdownTier(daysUntilStart: number): CountdownTier {
  if (daysUntilStart >= 61) return "OPEN_SEARCH";
  if (daysUntilStart >= 31) return "COHORT_PUSH";
  if (daysUntilStart >= 15) return "PRIORITY_QUEUE";
  return "DIRECT_CLEARING";
}

export function getMaxActiveApplications(
  tier: CountdownTier,
  interviewCount: number
): number {
  // Only Cohort Push unlocks the 5-application cap, and only while no interview exists yet.
  if (tier === "COHORT_PUSH" && interviewCount === 0) return COHORT_PUSH_ACTIVE_CAP;
  return DEFAULT_ACTIVE_CAP;
}

export function evaluateCountdown(
  intakeStartDate: Date,
  now: Date,
  interviewCount: number
): CountdownEvaluation {
  const daysUntilStart = Math.max(0, calendarDaysUntil(intakeStartDate, now));
  const tier = resolveCountdownTier(daysUntilStart);
  return {
    daysUntilStart,
    tier,
    maxActiveApplications: getMaxActiveApplications(tier, interviewCount),
    nudgeHostsToCohort: tier === "COHORT_PUSH",
    priorityQueueActive: tier === "PRIORITY_QUEUE",
    directClearingActive: tier === "DIRECT_CLEARING",
  };
}

export function isWeekOnePauseExpired(
  countdownState: CountdownStateValue,
  pausedAt: Date | null,
  now: Date
): boolean {
  if (countdownState !== "PAUSED" || !pausedAt) return false;
  const elapsedMs = now.getTime() - pausedAt.getTime();
  return elapsedMs >= WEEK1_PAUSE_LIMIT_DAYS * 86_400_000;
}

export function isExternalCheckInOverdue(
  lastCheckedInAt: Date | null,
  now: Date,
  holidays?: ReadonlySet<string>
): boolean {
  if (!lastCheckedInAt) return true;
  const elapsed = businessDaysBetween(lastCheckedInAt, now, holidays);
  return elapsed > EXTERNAL_CHECKIN_BUSINESS_DAYS;
}

export function canSubmitAnotherApplication(
  activeApplicationsCount: number,
  maxAllowed: number
): boolean {
  return activeApplicationsCount < maxAllowed;
}
