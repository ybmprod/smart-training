export type BadgeTone = "primary" | "neutral" | "success" | "warning" | "danger" | "info";

export function humanizeEnum(value: string | null | undefined): string {
  if (!value) return "Not Set";
  return value
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "Not Recorded";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Not Recorded";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "Not Recorded";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Not Recorded";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date);
}

export function formatDateInput(value: Date = new Date()): string {
  return value.toISOString().slice(0, 10);
}

export function shortHash(hash: string | null | undefined, length = 16): string {
  if (!hash) return "Not Signed";
  return hash.length <= length ? hash : `${hash.slice(0, length)}…`;
}

export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SO";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function tierLabel(tier: string): string {
  const labels: Record<string, string> = {
    OPEN_SEARCH: "Open Search",
    COHORT_PUSH: "Cohort Push",
    PRIORITY_QUEUE: "Priority Queue",
    DIRECT_CLEARING: "Direct Clearing",
  };
  return labels[tier] ?? humanizeEnum(tier);
}

export function tierTone(tier: string): BadgeTone {
  if (tier === "DIRECT_CLEARING") return "danger";
  if (tier === "PRIORITY_QUEUE") return "info";
  if (tier === "COHORT_PUSH") return "warning";
  return "success";
}

export function tierDescription(tier: string, nudgeHostsToCohort: boolean): string {
  if (tier === "COHORT_PUSH") {
    return nudgeHostsToCohort
      ? "Hosts are nudged to bundle 2–3 seats. With no interview yet, you unlock up to 5 active applications across all channels."
      : "Hosts are nudged to bundle 2–3 seats. Because you already have an interview, your active application cap remains 3.";
  }
  if (tier === "PRIORITY_QUEUE") {
    return "Coordinators rank trainees by longest wait and verified effort score, and surface spillover seats where they exist.";
  }
  if (tier === "DIRECT_CLEARING") {
    return "Apply directly to open verified seats and confirm Week 1 quickly before the intake starts.";
  }
  return "Build a careful shortlist across in-system, external portal, and physical drop-off channels. Up to 3 active applications.";
}

export function channelLabel(channel: string): string {
  const labels: Record<string, string> = {
    IN_SYSTEM: "In-System",
    EXTERNAL_PORTAL: "External Portal",
    PHYSICAL_DROPOFF: "Physical Drop-Off",
  };
  return labels[channel] ?? humanizeEnum(channel);
}

export function applicationStatusTone(status: string): BadgeTone {
  if (status === "ACCEPTED") return "success";
  if (status === "OPEN") return "info";
  if (status === "INTERVIEW" || status === "OFFERED") return "warning";
  if (status === "DECLINED" || status === "EXPIRED") return "danger";
  return "neutral";
}

export function placementStatusTone(status: string): BadgeTone {
  if (status === "PLACED" || status === "SELF_PLACED" || status === "ACTIVE" || status === "COMPLETED") return "success";
  if (status === "PENDING_VERIFICATION" || status === "PENDING_HOST_VERIFICATION") return "warning";
  if (status === "TERMINATED_HOST") return "danger";
  return "neutral";
}

export function countdownStateTone(state: string): BadgeTone {
  if (state === "RUNNING") return "success";
  if (state === "PAUSED") return "warning";
  return "primary";
}

export function weeklyLogStateTone(state: string): BadgeTone {
  if (state === "APPROVED") return "success";
  if (state === "SUBMITTED") return "info";
  if (state === "CHANGES_REQUESTED") return "warning";
  if (state === "MISSED") return "danger";
  return "neutral";
}

export function placementRecordLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING_HOST_VERIFICATION: "Pending Host Verification",
    ACTIVE: "Active",
    TERMINATED_HOST: "Terminated By Host",
    COMPLETED: "Completed",
  };
  return labels[status] ?? humanizeEnum(status);
}

export function postureTone(status: string): BadgeTone {
  if (status === "configured") return "success";
  if (status === "planned") return "info";
  if (status === "gated") return "warning";
  return "neutral";
}

export function postureLabel(status: string): string {
  if (status === "configured") return "Configured";
  if (status === "planned") return "Planned";
  if (status === "gated") return "Gated";
  return "Not Configured";
}

export function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
