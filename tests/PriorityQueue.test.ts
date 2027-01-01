import { describe, expect, it } from "vitest";
import {
  computeVerifiedEffortScore,
  daysWaitingSince,
  rankPriorityQueue,
  type EffortApplication,
} from "@/domain/placement/PriorityQueue";

const NOW = new Date("2026-12-31T00:00:00.000Z");
const DAY_MS = 86_400_000;

function application(overrides: Partial<EffortApplication> = {}): EffortApplication {
  return {
    channel: "IN_SYSTEM",
    status: "OPEN",
    submittedAt: new Date(NOW.getTime() - 5 * DAY_MS),
    ...overrides,
  };
}

describe("REQ-003 verified effort score", () => {
  it("returns zero for a trainee with no applications", () => {
    expect(computeVerifiedEffortScore([])).toBe(0);
  });

  it("weights active applications, channel variety, and interview progress", () => {
    expect(computeVerifiedEffortScore([application()])).toBe(30);
    expect(
      computeVerifiedEffortScore([
        application({ channel: "IN_SYSTEM" }),
        application({ channel: "EXTERNAL_PORTAL" }),
      ])
    ).toBe(60);
    expect(
      computeVerifiedEffortScore([
        application({ channel: "IN_SYSTEM", status: "INTERVIEW" }),
        application({ channel: "PHYSICAL_DROPOFF", status: "OFFERED" }),
      ])
    ).toBe(80);
  });

  it("ignores withdrawn, declined, and expired applications", () => {
    const active = [application({ channel: "IN_SYSTEM", status: "OPEN" })];
    const stale = [
      application({ channel: "IN_SYSTEM", status: "WITHDRAWN" }),
      application({ channel: "EXTERNAL_PORTAL", status: "DECLINED" }),
      application({ channel: "PHYSICAL_DROPOFF", status: "EXPIRED" }),
    ];
    expect(computeVerifiedEffortScore([...active, ...stale])).toBe(computeVerifiedEffortScore(active));
    expect(computeVerifiedEffortScore(stale)).toBe(0);
  });

  it("caps the effort score at 100", () => {
    const many = Array.from({ length: 6 }, (_, index) =>
      application({
        channel: index % 2 === 0 ? "IN_SYSTEM" : "EXTERNAL_PORTAL",
        status: "ACCEPTED",
      })
    );
    const score = computeVerifiedEffortScore(many);
    expect(score).toBe(100);
    expect(score).toBeLessThanOrEqual(100);
  });

  it("treats offered and accepted as progress alongside interview", () => {
    const openOnly = computeVerifiedEffortScore([application({ status: "OPEN" })]);
    const offered = computeVerifiedEffortScore([application({ status: "OFFERED" })]);
    const accepted = computeVerifiedEffortScore([application({ status: "ACCEPTED" })]);
    expect(offered).toBe(openOnly + 10);
    expect(accepted).toBe(openOnly + 10);
  });
});

describe("REQ-003 priority queue ordering", () => {
  it("computes whole days waiting and clamps future dates and missing dates", () => {
    expect(daysWaitingSince(new Date(NOW.getTime() - 10 * DAY_MS - 5000), NOW)).toBe(10);
    expect(daysWaitingSince(new Date(NOW.getTime() + DAY_MS), NOW)).toBe(0);
    expect(daysWaitingSince(null, NOW)).toBe(0);
  });

  it("ranks by combined wait weight and verified effort, with deterministic tie-breakers", () => {
    const candidates = [
      { traineeId: "low-effort-long-wait", daysWaiting: 30, effortScore: 10 }, // 70
      { traineeId: "high-effort-short-wait", daysWaiting: 10, effortScore: 80 }, // 100
      { traineeId: "balanced", daysWaiting: 20, effortScore: 60 }, // 100
      { traineeId: "lowest", daysWaiting: 5, effortScore: 20 }, // 30
    ];
    const ranked = rankPriorityQueue(candidates);
    expect(ranked.map((candidate) => candidate.traineeId)).toEqual([
      "high-effort-short-wait", // weight 100, effort 80 breaks the tie ahead of 60
      "balanced", // weight 100
      "low-effort-long-wait", // weight 70
      "lowest", // weight 30
    ]);
  });

  it("does not mutate the input array", () => {
    const candidates = [
      { traineeId: "a", daysWaiting: 1, effortScore: 10 },
      { traineeId: "b", daysWaiting: 5, effortScore: 10 },
    ];
    const snapshot = candidates.map((candidate) => candidate.traineeId);
    const ranked = rankPriorityQueue(candidates);
    expect(candidates.map((candidate) => candidate.traineeId)).toEqual(snapshot);
    expect(ranked[0].traineeId).toBe("b");
    expect(ranked).not.toBe(candidates);
  });
});
