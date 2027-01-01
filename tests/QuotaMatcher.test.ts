import { describe, expect, it } from "vitest";
import {
  calculateShortage,
  calculateSpilloverSeats,
  isQuotaEligible,
  isQuotaStale,
  matchesRelocationScope,
  rankEligibleQuotas,
  shouldAwardCohortHostBadge,
  validateCoverNoteWordCount,
  type QuotaCandidate,
  type TraineeMatchContext,
} from "@/domain/placement/QuotaMatcher";

const NOW = new Date("2026-12-31T00:00:00.000Z");
const DAY_MS = 86_400_000;

function quota(overrides: Partial<QuotaCandidate> = {}): QuotaCandidate {
  return {
    id: "quota-1",
    programId: "program-1",
    hexcoLevel: "ND",
    status: "OPEN",
    totalSeats: 3,
    confirmedSeats: 1,
    lastConfirmedAt: new Date(NOW.getTime() - 3 * DAY_MS),
    branchCity: "Bulawayo",
    province: "Bulawayo",
    handsOnQualityScore: 80,
    avgResponseBusinessDays: 4,
    ...overrides,
  };
}

function trainee(overrides: Partial<TraineeMatchContext> = {}): TraineeMatchContext {
  return {
    programId: "program-1",
    hexcoLevel: "ND",
    preferredCity: "Bulawayo",
    province: "Bulawayo",
    relocationScope: "SAME_CITY",
    tier: "OPEN_SEARCH",
    ...overrides,
  };
}

describe("REQ-001 shortage and spillover computation", () => {
  it("computes shortage as unplaced minus open verified seats, clamped at zero", () => {
    expect(calculateShortage(10, 4)).toBe(6);
    expect(calculateShortage(4, 4)).toBe(0);
    expect(calculateShortage(2, 9)).toBe(0);
    expect(calculateShortage(-3, 2)).toBe(0);
    expect(calculateShortage(5, -2)).toBe(5);
  });

  it("computes spillover seats as surplus open seats, clamped at zero", () => {
    expect(calculateSpilloverSeats(2, 9)).toBe(7);
    expect(calculateSpilloverSeats(4, 4)).toBe(0);
    expect(calculateSpilloverSeats(10, 4)).toBe(0);
    expect(calculateSpilloverSeats(-1, 3)).toBe(3);
    expect(calculateSpilloverSeats(3, -4)).toBe(0);
  });

  it("marks quotas stale strictly after 21 days", () => {
    expect(isQuotaStale(new Date(NOW.getTime() - 21 * DAY_MS), NOW)).toBe(false);
    expect(isQuotaStale(new Date(NOW.getTime() - 21 * DAY_MS - 1), NOW)).toBe(true);
    expect(isQuotaStale(new Date(NOW.getTime() - 2 * DAY_MS), NOW)).toBe(false);
  });
});

describe("REQ-003 quota matching and ranking", () => {
  it("matches relocation scope by city, province, or anywhere", () => {
    const bulawayo = { branchCity: "Bulawayo", province: "Bulawayo" };
    const harare = { branchCity: "Harare", province: "Harare" };
    expect(matchesRelocationScope(bulawayo, trainee({ relocationScope: "SAME_CITY" }))).toBe(true);
    expect(matchesRelocationScope(harare, trainee({ relocationScope: "SAME_CITY" }))).toBe(false);
    expect(
      matchesRelocationScope(harare, trainee({ preferredCity: "Bulawayo", province: "Harare", relocationScope: "PROVINCE" }))
    ).toBe(true);
    expect(matchesRelocationScope(harare, trainee({ relocationScope: "ANYWHERE" }))).toBe(true);
  });

  it("rejects quotas that are paused, full, stale, mismatched, or out of scope", () => {
    expect(isQuotaEligible(quota(), trainee(), NOW)).toBe(true);
    expect(isQuotaEligible(quota({ status: "PAUSED" }), trainee(), NOW)).toBe(false);
    expect(isQuotaEligible(quota({ status: "FULL" }), trainee(), NOW)).toBe(false);
    expect(isQuotaEligible(quota({ totalSeats: 2, confirmedSeats: 2 }), trainee(), NOW)).toBe(false);
    expect(isQuotaEligible(quota({ programId: "program-2" }), trainee(), NOW)).toBe(false);
    expect(isQuotaEligible(quota({ hexcoLevel: "HND" }), trainee(), NOW)).toBe(false);
    expect(isQuotaEligible(quota({ lastConfirmedAt: new Date(NOW.getTime() - 22 * DAY_MS) }), trainee(), NOW)).toBe(false);
    expect(isQuotaEligible(quota({ branchCity: "Gweru", province: "Midlands" }), trainee(), NOW)).toBe(false);
  });

  it("ranks eligible quotas by cohort bonus, quality, response speed, and urgency", () => {
    const strongCohort = quota({ id: "strong-cohort", totalSeats: 3, handsOnQualityScore: 90, avgResponseBusinessDays: 3 });
    const singleStaleResponse = quota({
      id: "single-slow",
      totalSeats: 1,
      confirmedSeats: 0,
      handsOnQualityScore: 50,
      avgResponseBusinessDays: 9,
      branchCity: "Bulawayo",
    });
    const eligible = [singleStaleResponse, strongCohort];
    const ranked = rankEligibleQuotas(eligible, trainee(), NOW);
    expect(ranked.map((entry) => entry.quota.id)).toEqual(["strong-cohort", "single-slow"]);
    expect(ranked[0].isCohort).toBe(true);
    expect(ranked[0].openSeats).toBe(2);
    // 40 cohort + 27 quality + 20 fast response = 87
    expect(ranked[0].score).toBe(87);
    // 0 cohort + 15 quality + 0 slow response = 15
    expect(ranked[1].score).toBe(15);
  });

  it("adds the urgency boost only during the priority queue tier", () => {
    const base = quota({ totalSeats: 1, confirmedSeats: 0, handsOnQualityScore: 0, avgResponseBusinessDays: null });
    const normal = rankEligibleQuotas([base], trainee(), NOW)[0];
    const urgent = rankEligibleQuotas([base], trainee({ tier: "PRIORITY_QUEUE" }), NOW)[0];
    expect(normal.score).toBe(0);
    expect(urgent.score).toBe(15);
  });

  it("filters ineligible quotas out of ranking", () => {
    const eligible = quota({ id: "eligible" });
    const stale = quota({ id: "stale", lastConfirmedAt: new Date(NOW.getTime() - 30 * DAY_MS) });
    const ranked = rankEligibleQuotas([eligible, stale], trainee(), NOW);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].quota.id).toBe("eligible");
  });

  it("validates the 100-150 word cover note", () => {
    const hundred = Array.from({ length: 100 }, () => "word").join(" ");
    const hundredFifty = Array.from({ length: 150 }, () => "word").join(" ");
    const ninetyNine = Array.from({ length: 99 }, () => "word").join(" ");
    const over = Array.from({ length: 151 }, () => "word").join(" ");
    expect(validateCoverNoteWordCount(hundred)).toEqual({ valid: true, wordCount: 100 });
    expect(validateCoverNoteWordCount(hundredFifty)).toEqual({ valid: true, wordCount: 150 });
    expect(validateCoverNoteWordCount(ninetyNine).valid).toBe(false);
    expect(validateCoverNoteWordCount(ninetyNine).wordCount).toBe(99);
    expect(validateCoverNoteWordCount(over).valid).toBe(false);
    expect(validateCoverNoteWordCount("   ").valid).toBe(false);
  });

  it("awards the cohort host badge from two confirmed trainees", () => {
    expect(shouldAwardCohortHostBadge(0)).toBe(false);
    expect(shouldAwardCohortHostBadge(1)).toBe(false);
    expect(shouldAwardCohortHostBadge(2)).toBe(true);
    expect(shouldAwardCohortHostBadge(3)).toBe(true);
  });
});
