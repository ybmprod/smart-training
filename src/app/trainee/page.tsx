import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  CircleDashed,
  FilePlus2,
  MapPin,
  PauseCircle,
  Send,
  Trophy,
} from "lucide-react";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import { getTraineeDashboardData } from "@/application/PlacementService";
import { prisma } from "@/infrastructure/db/PrismaClient";
import {
  applicationStatusTone,
  channelLabel,
  countdownStateTone,
  formatDate,
  humanizeEnum,
  tierDescription,
  tierLabel,
  tierTone,
} from "@/components/Format";

export const metadata: Metadata = { title: "Trainee Home" };
export const dynamic = "force-dynamic";

export default async function TraineeHomePage() {
  const user = await requirePageUser(["TRAINEE"]);
  const data = await getTraineeDashboardData(user.id);
  const { profile, evaluation, activeApplicationsCount, interviewCount, applications, eligibleQuotas } = data;
  const capFull = activeApplicationsCount >= evaluation.maxActiveApplications;
  const capPercent = Math.min(100, Math.round((activeApplicationsCount / evaluation.maxActiveApplications) * 100));
  const placement = profile.placement;
  const placementLogCount = placement
    ? await prisma.weeklyLog.count({ where: { placementId: placement.id, state: "APPROVED" } })
    : 0;
  const activeApplications = applications.filter((application) =>
    ["OPEN", "INTERVIEW", "OFFERED"].includes(application.status)
  );

  return (
    <div className="oj-stack-xl">
      <header className="oj-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="oj-eyebrow">{profile.program.title}</span>
          <h1 className="oj-page-title" style={{ marginTop: 6 }}>Hello, {user.fullName.split(" ")[0]}</h1>
          <p className="oj-page-subtitle">
            Candidate No. <span className="oj-mono">{profile.regNumber}</span> · {humanizeEnum(profile.studyMode)} · {profile.preferredCity}, {profile.province}
          </p>
        </div>
        <div className="oj-row">
          <span className={`oj-badge oj-badge-${countdownStateTone(profile.countdownState)}`}>
            Countdown {humanizeEnum(profile.countdownState)}
          </span>
          <span className="oj-badge oj-badge-neutral">{profile.intake.label}</span>
        </div>
      </header>

      {profile.countdownState === "STOPPED" && placement ? (
        <div className="oj-alert oj-alert-success" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div className="oj-alert-body oj-row-between">
            <div>
              <div className="oj-alert-title">Your Countdown Has Stopped — You Are {humanizeEnum(placement.status === "ACTIVE" ? "PLACED" : placement.status)}</div>
              <p>
                {placement.hostOrg.canonicalName} · {placement.hostOrg.branchCity} · Supervisor {placement.supervisorName}. Weekly logbook is open; {placementLogCount} week{placementLogCount === 1 ? "" : "s"} approved so far.
              </p>
            </div>
            <div className="oj-row">
              <Link href="/trainee/logbook" className="oj-btn oj-btn-primary oj-btn-sm">
                <BookOpenCheck size={15} aria-hidden="true" /> Open Logbook
              </Link>
              <Link href="/trainee/placement" className="oj-btn oj-btn-secondary oj-btn-sm">Placement Details</Link>
            </div>
          </div>
        </div>
      ) : null}

      {profile.countdownState === "PAUSED" && placement ? (
        <div className="oj-alert oj-alert-warning" role="status">
          <PauseCircle size={20} aria-hidden="true" />
          <div className="oj-alert-body oj-row-between">
            <div>
              <div className="oj-alert-title">Countdown Paused — Awaiting Supervisor Confirmation Of Week 1</div>
              <p>
                {placement.hostOrg.canonicalName} · Supervisor {placement.supervisorName} ({placement.supervisorEmail}). The pause lasts up to 7 calendar days from {formatDate(profile.countdownPausedAt)}; after that your countdown resumes automatically.
              </p>
            </div>
            <div className="oj-row">
              <Link href="/trainee/placement" className="oj-btn oj-btn-secondary oj-btn-sm">View Week 1 Status</Link>
            </div>
          </div>
        </div>
      ) : null}

      {placement && placement.status === "PENDING_HOST_VERIFICATION" && profile.countdownState !== "PAUSED" ? (
        <div className="oj-alert oj-alert-warning" role="status">
          <AlertTriangle size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Week 1 Pause Expired — Confirm Or Restart Week 1</div>
            <p>The previous supervisor link expired. Your countdown resumed; you can restart Week 1 from the Placement page to send a fresh magic link.</p>
          </div>
        </div>
      ) : null}

      <section className="oj-card oj-card-pad" aria-labelledby="countdown-heading">
        <div className="oj-countdown">
          <div>
            <div className="oj-row" style={{ marginBottom: 10 }}>
              <span className="oj-eyebrow">Placement Countdown</span>
              <span className={`oj-badge oj-badge-${tierTone(evaluation.tier)}`}>{tierLabel(evaluation.tier)}</span>
              {profile.countdownState === "PAUSED" ? <span className="oj-badge oj-badge-warning">Paused</span> : null}
              {profile.countdownState === "STOPPED" ? <span className="oj-badge oj-badge-success">Stopped — Placed</span> : null}
            </div>
            <div className="oj-row" style={{ alignItems: "flex-end", gap: 14 }}>
              <span className="oj-countdown-number" aria-hidden="true">{evaluation.daysUntilStart}</span>
              <span className="oj-countdown-unit" style={{ paddingBottom: 6 }}>
                Day{evaluation.daysUntilStart === 1 ? "" : "s"} To Intake Start<br />
                <span className="oj-secondary-ink">{profile.intake.label} · {formatDate(profile.intake.startDate)}</span>
              </span>
            </div>
            <p className="oj-secondary-ink" style={{ marginTop: 14, maxWidth: "58ch" }} id="countdown-heading">
              {tierDescription(evaluation.tier, evaluation.nudgeHostsToCohort)}
            </p>
          </div>

          <div className="oj-countdown-side">
            <div>
              <div className="oj-row-between oj-small" style={{ marginBottom: 6 }}>
                <span className="oj-strong">Active Applications</span>
                <span className="oj-mono"><strong>{activeApplicationsCount}</strong> / {evaluation.maxActiveApplications}</span>
              </div>
              <div className="oj-progress" role="progressbar" aria-valuemin={0} aria-valuemax={evaluation.maxActiveApplications} aria-valuenow={activeApplicationsCount} aria-label="Active Applications Against Cap">
                <div className={`oj-progress-bar${capFull ? " oj-progress-bar-danger" : ""}`} style={{ width: `${capPercent}%` }} />
              </div>
              <p className="oj-xs oj-muted" style={{ marginTop: 6 }}>
                {capFull
                  ? "Cap reached. Withdraw or wait for an outcome before applying again."
                  : `${evaluation.maxActiveApplications - activeApplicationsCount} more active application${evaluation.maxActiveApplications - activeApplicationsCount === 1 ? "" : "s"} allowed at this tier.`}
              </p>
            </div>
            <hr className="oj-divider" style={{ margin: 0 }} />
            <div className="oj-row-between">
              <div>
                <div className="oj-strong oj-small">Interview St{interviewCount === 1 ? "age" : "ages"}</div>
                <div className="oj-xs oj-muted">Counting Interview, Offered, And Accepted</div>
              </div>
              <span className="oj-badge oj-badge-neutral">{interviewCount}</span>
            </div>
            <div className="oj-row-between">
              <div>
                <div className="oj-strong oj-small">Eligible Verified Quotas</div>
                <div className="oj-xs oj-muted">Matching Programme, Intake, Scope, And Freshness</div>
              </div>
              <span className="oj-badge oj-badge-primary">{eligibleQuotas.length}</span>
            </div>
            <Link href="/trainee/applications" className="oj-btn oj-btn-primary oj-btn-block">
              <FilePlus2 size={16} aria-hidden="true" /> Manage Applications
            </Link>
          </div>
        </div>
      </section>

      {evaluation.tier === "COHORT_PUSH" && interviewCount === 0 ? (
        <div className="oj-alert oj-alert-info" role="note">
          <Trophy size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Cohort Push Bonus Active</div>
            <p>You have no interviews yet, so you can hold up to 5 active applications while hosts are nudged to bundle 2–3 seats. Once any application reaches Interview, Offered, or Accepted, your cap returns to 3.</p>
          </div>
        </div>
      ) : null}

      {evaluation.tier === "PRIORITY_QUEUE" ? (
        <div className="oj-alert oj-alert-info" role="note">
          <Send size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Priority Queue Active</div>
            <p>Coordinators now rank waiting trainees by longest wait and verified effort score. Keep external portal applications checked in every 14 business days so your effort stays verified.</p>
          </div>
        </div>
      ) : null}

      <div className="oj-grid-2">
        <section className="oj-card" aria-labelledby="quotas-heading">
          <div className="oj-card-header">
            <div>
              <h2 className="oj-section-title" id="quotas-heading">Top Verified Quotas</h2>
              <p className="oj-section-subtitle">Ranked By Match, Freshness, Quality, And Seat Fit</p>
            </div>
            <Link href="/trainee/applications" className="oj-btn oj-btn-secondary oj-btn-sm">See All</Link>
          </div>
          <div className="oj-card-body">
            {eligibleQuotas.length === 0 ? (
              <div className="oj-empty">
                <span className="oj-empty-icon" aria-hidden="true"><Building2 size={22} /></span>
                <h3>No Eligible Quotas Right Now</h3>
                <p>No verified host has fresh open seats matching your programme, intake, and relocation scope. You can still record external portal and physical drop-off applications.</p>
                <Link href="/trainee/applications" className="oj-btn oj-btn-secondary oj-btn-sm">Add An External Application</Link>
              </div>
            ) : (
              <div className="oj-stack-sm">
                {eligibleQuotas.slice(0, 3).map((quota) => (
                  <div key={quota.quota.id} className="oj-row-between" style={{ padding: "10px 0", borderBottom: "1px solid var(--color-border)" }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="oj-strong">{quota.hostName}</div>
                      <div className="oj-xs oj-muted oj-row" style={{ gap: 10, marginTop: 3 }}>
                        <span className="oj-row" style={{ gap: 3 }}><MapPin size={12} aria-hidden="true" /> {quota.quota.branchCity}, {quota.quota.province}</span>
                        <span>{quota.quota.totalSeats - quota.quota.confirmedSeats} Seat{quota.quota.totalSeats - quota.quota.confirmedSeats === 1 ? "" : "s"} Open</span>
                      </div>
                    </div>
                    <span className="oj-badge oj-badge-success">Score {quota.score}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="oj-card" aria-labelledby="applications-heading">
          <div className="oj-card-header">
            <div>
              <h2 className="oj-section-title" id="applications-heading">Active Applications</h2>
              <p className="oj-section-subtitle">All Channels Count Toward Your Cap</p>
            </div>
            <Link href="/trainee/applications" className="oj-btn oj-btn-secondary oj-btn-sm">Open Applications</Link>
          </div>
          <div className="oj-card-body">
            {activeApplications.length === 0 ? (
              <div className="oj-empty">
                <span className="oj-empty-icon" aria-hidden="true"><CircleDashed size={22} /></span>
                <h3>No Active Applications</h3>
                <p>Apply to a verified quota with a 100–150 word cover note, or record an external portal or physical drop-off application.</p>
                <Link href="/trainee/applications" className="oj-btn oj-btn-primary oj-btn-sm">Start An Application</Link>
              </div>
            ) : (
              <div className="oj-stack-sm">
                {activeApplications.slice(0, 4).map((application) => (
                  <div key={application.id} className="oj-row-between" style={{ padding: "10px 0", borderBottom: "1px solid var(--color-border)" }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="oj-strong">{application.orgNameRaw}</div>
                      <div className="oj-xs oj-muted" style={{ marginTop: 3 }}>
                        {channelLabel(application.channel)}
                        {application.expiresAt ? ` · Timer ${formatDate(application.expiresAt)}` : ""}
                        {application.channel === "EXTERNAL_PORTAL" && application.lastCheckedInAt ? ` · Checked In ${formatDate(application.lastCheckedInAt)}` : ""}
                      </div>
                    </div>
                    <div className="oj-stack-sm" style={{ alignItems: "flex-end", gap: 4 }}>
                      <span className={`oj-badge oj-badge-${applicationStatusTone(application.status)}`}>{humanizeEnum(application.status)}</span>
                      {application.needsCheckIn ? <span className="oj-badge oj-badge-danger">Check-In Overdue</span> : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
