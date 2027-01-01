// Pure priority queue and job-hunt effort scoring (no I/O, no framework imports).

export type EffortApplicationStatus =
  | "OPEN"
  | "INTERVIEW"
  | "OFFERED"
  | "ACCEPTED"
  | "DECLINED"
  | "EXPIRED"
  | "WITHDRAWN";

export interface EffortApplication {
  channel: "IN_SYSTEM" | "EXTERNAL_PORTAL" | "PHYSICAL_DROPOFF";
  status: EffortApplicationStatus;
  submittedAt: Date;
}

export interface PriorityCandidate {
  traineeId: string;
  daysWaiting: number;
  effortScore: number;
}

const ACTIVE_EFFORT_STATUSES: ReadonlySet<EffortApplicationStatus> = new Set([
  "OPEN",
  "INTERVIEW",
  "OFFERED",
  "ACCEPTED",
]);

const PROGRESS_STATUSES: ReadonlySet<EffortApplicationStatus> = new Set([
  "INTERVIEW",
  "OFFERED",
  "ACCEPTED",
]);

export function computeVerifiedEffortScore(applications: EffortApplication[]): number {
  const active = applications.filter((app) => ACTIVE_EFFORT_STATUSES.has(app.status));
  const channels = new Set(active.map((app) => app.channel));
  const progressCount = active.filter((app) => PROGRESS_STATUSES.has(app.status)).length;
  return Math.min(100, active.length * 20 + channels.size * 10 + progressCount * 10);
}

export function daysWaitingSince(submittedAt: Date | null, now: Date): number {
  if (!submittedAt) return 0;
  return Math.max(0, Math.floor((now.getTime() - submittedAt.getTime()) / 86_400_000));
}

export function rankPriorityQueue<T extends PriorityCandidate>(candidates: T[]): T[] {
  return [...candidates].sort((a, b) => {
    const weightA = a.daysWaiting * 2 + a.effortScore;
    const weightB = b.daysWaiting * 2 + b.effortScore;
    return weightB - weightA || b.effortScore - a.effortScore || b.daysWaiting - a.daysWaiting;
  });
}
