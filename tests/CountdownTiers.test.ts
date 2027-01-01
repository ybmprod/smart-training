import { describe, expect, it } from "vitest";
import {
  DEFAULT_ACTIVE_CAP,
  COHORT_PUSH_ACTIVE_CAP,
  canSubmitAnotherApplication,
  evaluateCountdown,
  getMaxActiveApplications,
  isExternalCheckInOverdue,
  isWeekOnePauseExpired,
  resolveCountdownTier,
} from "@/domain/placement/CountdownTiers";

const DAY_MS = 86_400_000;
const NOW = new Date("2026-12-31T10:00:00.000Z");

function daysFromNow(days: number): Date {
  return new Date(NOW.getTime() + days * DAY_MS);
}

describe("REQ-002 countdown tiers", () => {
  it("maps day boundaries to the four tiers", () => {
    expect(resolveCountdownTier(120)).toBe("OPEN_SEARCH");
    expect(resolveCountdownTier(61)).toBe("OPEN_SEARCH");
    expect(resolveCountdownTier(60)).toBe("COHORT_PUSH");
    expect(resolveCountdownTier(31)).toBe("COHORT_PUSH");
    expect(resolveCountdownTier(30)).toBe("PRIORITY_QUEUE");
    expect(resolveCountdownTier(15)).toBe("PRIORITY_QUEUE");
    expect(resolveCountdownTier(14)).toBe("DIRECT_CLEARING");
    expect(resolveCountdownTier(0)).toBe("DIRECT_CLEARING");
  });

  it("unlocks the five-application cap only in Cohort Push with zero interviews", () => {
    expect(getMaxActiveApplications("COHORT_PUSH", 0)).toBe(COHORT_PUSH_ACTIVE_CAP);
    expect(getMaxActiveApplications("COHORT_PUSH", 1)).toBe(DEFAULT_ACTIVE_CAP);
    expect(getMaxActiveApplications("OPEN_SEARCH", 0)).toBe(DEFAULT_ACTIVE_CAP);
    expect(getMaxActiveApplications("PRIORITY_QUEUE", 0)).toBe(DEFAULT_ACTIVE_CAP);
    expect(getMaxActiveApplications("DIRECT_CLEARING", 0)).toBe(DEFAULT_ACTIVE_CAP);
  });

  it("evaluates countdown flags with the expected tier", () => {
    const cohort = evaluateCountdown(daysFromNow(45), NOW, 0);
    expect(cohort).toMatchObject({
      daysUntilStart: 45,
      tier: "COHORT_PUSH",
      maxActiveApplications: 5,
      nudgeHostsToCohort: true,
      priorityQueueActive: false,
      directClearingActive: false,
    });

    const priority = evaluateCountdown(daysFromNow(20), NOW, 2);
    expect(priority).toMatchObject({
      tier: "PRIORITY_QUEUE",
      maxActiveApplications: 3,
      nudgeHostsToCohort: false,
      priorityQueueActive: true,
      directClearingActive: false,
    });

    const direct = evaluateCountdown(daysFromNow(5), NOW, 0);
    expect(direct).toMatchObject({ tier: "DIRECT_CLEARING", directClearingActive: true });
  });

  it("clamps past intake start dates to zero days", () => {
    const past = evaluateCountdown(daysFromNow(-10), NOW, 0);
    expect(past.daysUntilStart).toBe(0);
    expect(past.tier).toBe("DIRECT_CLEARING");
  });

  it("enforces the active application cap", () => {
    expect(canSubmitAnotherApplication(2, 3)).toBe(true);
    expect(canSubmitAnotherApplication(3, 3)).toBe(false);
    expect(canSubmitAnotherApplication(4, 5)).toBe(true);
    expect(canSubmitAnotherApplication(5, 5)).toBe(false);
  });

  it("expires the Week 1 pause after 7 calendar days", () => {
    const pausedAt = new Date("2026-12-24T10:00:00.000Z");
    expect(isWeekOnePauseExpired("RUNNING", pausedAt, NOW)).toBe(false);
    expect(isWeekOnePauseExpired("PAUSED", null, NOW)).toBe(false);
    expect(isWeekOnePauseExpired("PAUSED", new Date("2026-12-24T10:00:01.000Z"), NOW)).toBe(false);
    expect(isWeekOnePauseExpired("PAUSED", pausedAt, NOW)).toBe(true);
    expect(isWeekOnePauseExpired("PAUSED", new Date("2026-12-20T10:00:00.000Z"), NOW)).toBe(true);
  });

  it("flags external portal check-ins overdue after 14 business days", () => {
    expect(isExternalCheckInOverdue(null, NOW)).toBe(true);
    expect(isExternalCheckInOverdue(new Date("2026-12-30T10:00:00.000Z"), NOW)).toBe(false);
    // Exactly 14 business days (Dec 9 -> Dec 31, excluding Dec 22 and Dec 25 holidays) is still not overdue.
    expect(isExternalCheckInOverdue(new Date("2026-12-09T10:00:00.000Z"), NOW)).toBe(false);
    // 15 business days (Dec 8 -> Dec 31) is overdue.
    expect(isExternalCheckInOverdue(new Date("2026-12-08T10:00:00.000Z"), NOW)).toBe(true);
  });
});
