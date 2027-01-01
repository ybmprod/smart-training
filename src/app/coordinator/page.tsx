import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  ClipboardCheck,
  Clock,
  ListOrdered,
  MapPinned,
  ShieldAlert,
} from "lucide-react";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import { getCoordinatorDashboard } from "@/application/CoordinatorService";
import { formatDate, tierLabel, tierTone } from "@/components/Format";
import { LinkPreviewHost } from "@/components/coordinator/MagicLinkIssueButton";
import { SweepButton } from "@/components/coordinator/SweepButton";
import { PlacementAdminTable, type PlacementRow } from "@/components/coordinator/PlacementAdminTable";
import { QuotaAdminTable, type QuotaRow } from "@/components/coordinator/QuotaAdminTable";

export const metadata: Metadata = { title: "Coordinator Ledger" };
export const dynamic = "force-dynamic";

export default async function CoordinatorOverviewPage() {
  const user = await requirePageUser(["COORDINATOR"]);
  const dashboard = await getCoordinatorDashboard(new Date(), user.polytechnicId);
  const {
    shortageRows,
    totalShortage,
    totalSpillover,
    pendingPlacements,
    overduePendingCount,
    quotaViews,
    priorityQueue,
    submittedLogCount,
    placementViews,
  } = dashboard;

  const staleQuotas = quotaViews.filter((quota) => quota.stale).length;
  const placementRows: PlacementRow[] = placementViews.map((placement) => ({
    id: placement.id,
    traineeId: placement.traineeId,
    traineeName: placement.traineeName,
    traineeEmail: placement.traineeEmail,
    regNumber: placement.regNumber,
    programTitle: placement.programTitle,
    programCode: placement.programCode,
    hostName: placement.hostName,
    branchCity: placement.branchCity,
    supervisorName: placement.supervisorName,
    supervisorEmail: placement.supervisorEmail,
    status: placement.status,
    startDate: placement.startDate.toISOString(),
    confirmedAt: placement.confirmedAt?.toISOString() ?? null,
    assessmentCount: placement.assessmentCount,
    examFeeCleared: placement.examFeeCleared,
    zimdefConfirmed: placement.zimdefConfirmed,
    pauseOverdue: placement.pauseOverdue,
  }));
  const quotaRows: QuotaRow[] = [...quotaViews]
    .sort((a, b) => Number(b.stale) - Number(a.stale) || a.lastConfirmedAt.getTime() - b.lastConfirmedAt.getTime())
    .map((quota) => ({
      id: quota.id,
      hostName: quota.hostName,
      branchCity: quota.branchCity,
      province: quota.province,
      programTitle: quota.programTitle,
      programCode: quota.programCode,
      intakeLabel: quota.intakeLabel,
      totalSeats: quota.totalSeats,
      confirmedSeats: quota.confirmedSeats,
      openSeats: quota.openSeats,
      supervisorName: quota.supervisorName,
      status: quota.status,
      lastConfirmedAt: quota.lastConfirmedAt.toISOString(),
      stale: quota.stale,
    }));

  return (
    <div className="oj-stack-xl">
      <header className="oj-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="oj-eyebrow">Placement Ledger · {formatDate(dashboard.now)}</span>
          <h1 className="oj-page-title" style={{ marginTop: 6 }}>
            Coordinator Overview
          </h1>
          <p className="oj-page-subtitle">
            Watch shortages by programme, intake, and province. Nudge stale host quotas, verify pending placements, and
            keep weekly logbook reviews moving.
          </p>
        </div>
        <div className="oj-row" style={{ alignItems: "flex-start" }}>
          <SweepButton />
        </div>
      </header>

      <LinkPreviewHost />

      <section className="oj-grid oj-grid-4" aria-label="Ledger Summary">
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Total Verified Shortage</span>
          <span className={`oj-stat-value ${totalShortage > 0 ? "oj-stat-danger" : "oj-stat-success"}`}>{totalShortage}</span>
          <span className="oj-stat-hint">Unplaced Trainees Minus Open Verified Seats</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Spillover Seats</span>
          <span className="oj-stat-value">{totalSpillover}</span>
          <span className="oj-stat-hint">Surplus Seats To Route From Nearby Provinces</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Stale Quotas</span>
          <span className={`oj-stat-value ${staleQuotas > 0 ? "oj-stat-warning" : "oj-stat-success"}`}>{staleQuotas}</span>
          <span className="oj-stat-hint">Unconfirmed Past 21 Days · Hidden From Matching</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Pending Host Verification</span>
          <span className={`oj-stat-value ${pendingPlacements.length > 0 ? "oj-stat-warning" : "oj-stat-success"}`}>
            {pendingPlacements.length}
          </span>
          <span className="oj-stat-hint">
            {overduePendingCount > 0
              ? `${overduePendingCount} past the 7-day pause window`
              : "Awaiting supervisor magic-link confirmation"}
          </span>
        </div>
      </section>

      <section className="oj-card" aria-labelledby="shortage-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="shortage-heading">
              Shortage Heatmap By Programme, Intake &amp; Province
            </h2>
            <p className="oj-section-subtitle">
              Unplaced count from trainee profiles; open seats only from verified hosts confirmed within 21 days.
            </p>
          </div>
          <span className="oj-badge oj-badge-neutral">
            <BarChart3 size={13} aria-hidden="true" /> {shortageRows.length} Group{shortageRows.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="oj-card-body">
          {shortageRows.length === 0 ? (
            <div className="oj-empty">
              <span className="oj-empty-icon" aria-hidden="true">
                <MapPinned size={22} />
              </span>
              <h3>No Shortage Data Yet</h3>
              <p>Once trainees and verified quotas exist, shortages group automatically by programme, intake, and province.</p>
            </div>
          ) : (
            <div className="oj-table-wrap">
              <table className="oj-table">
                <thead>
                  <tr>
                    <th scope="col">Programme &amp; Intake</th>
                    <th scope="col">Province</th>
                    <th scope="col">Countdown Tier</th>
                    <th scope="col" className="oj-num">Unplaced</th>
                    <th scope="col" className="oj-num">Open Verified Seats</th>
                    <th scope="col" className="oj-num">Shortage</th>
                    <th scope="col" className="oj-num">Spillover</th>
                  </tr>
                </thead>
                <tbody>
                  {shortageRows.map((row) => (
                    <tr key={row.key}>
                      <td data-label="Programme & Intake">
                        <div className="oj-strong">{row.programTitle}</div>
                        <div className="oj-xs oj-muted">
                          {row.intakeLabel} · Starts {formatDate(row.intakeStartDate)}
                        </div>
                      </td>
                      <td data-label="Province">{row.province}</td>
                      <td data-label="Countdown Tier">
                        <span className={`oj-badge oj-badge-${tierTone(row.tier)}`}>{tierLabel(row.tier)}</span>
                      </td>
                      <td data-label="Unplaced" className="oj-num oj-mono">{row.unplacedTrainees}</td>
                      <td data-label="Open Verified Seats" className="oj-num oj-mono">{row.openVerifiedSeats}</td>
                      <td data-label="Shortage" className="oj-num">
                        {row.shortage > 0 ? (
                          <span className="oj-badge oj-badge-danger">{row.shortage}</span>
                        ) : (
                          <span className="oj-muted">0</span>
                        )}
                      </td>
                      <td data-label="Spillover" className="oj-num">
                        {row.spilloverSeats > 0 ? (
                          <span className="oj-badge oj-badge-success">{row.spilloverSeats}</span>
                        ) : (
                          <span className="oj-muted">0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="oj-card" aria-labelledby="priority-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="priority-heading">
              Priority Queue · 30–15 Days Before Intake
            </h2>
            <p className="oj-section-subtitle">
              Unplaced trainees in the priority window ranked by longest wait and verified effort score.
            </p>
          </div>
          <span className="oj-badge oj-badge-neutral">
            <ListOrdered size={13} aria-hidden="true" /> {priorityQueue.length} Trainee{priorityQueue.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="oj-card-body">
          {priorityQueue.length === 0 ? (
            <div className="oj-empty">
              <span className="oj-empty-icon" aria-hidden="true">
                <Clock size={22} />
              </span>
              <h3>No Trainees In The Priority Window</h3>
              <p>The queue fills automatically when an open intake is 30 to 15 days from its start date.</p>
            </div>
          ) : (
            <div className="oj-table-wrap">
              <table className="oj-table">
                <thead>
                  <tr>
                    <th scope="col">Rank</th>
                    <th scope="col">Trainee</th>
                    <th scope="col">Programme &amp; Intake</th>
                    <th scope="col" className="oj-num">Days Waiting</th>
                    <th scope="col" className="oj-num">Verified Effort</th>
                    <th scope="col" className="oj-num">Applications</th>
                    <th scope="col" className="oj-num">Days To Start</th>
                  </tr>
                </thead>
                <tbody>
                  {priorityQueue.map((candidate, index) => (
                    <tr key={candidate.traineeId}>
                      <td data-label="Rank">
                        <span className="oj-badge oj-badge-info oj-mono">#{index + 1}</span>
                      </td>
                      <td data-label="Trainee">
                        <div className="oj-strong">{candidate.traineeName}</div>
                        <div className="oj-xs oj-muted oj-mono">{candidate.regNumber}</div>
                      </td>
                      <td data-label="Programme & Intake">
                        <div>
                          {candidate.programTitle}
                        </div>
                        <div className="oj-xs oj-muted">{candidate.intakeLabel}</div>
                      </td>
                      <td data-label="Days Waiting" className="oj-num oj-mono">{candidate.daysWaiting}</td>
                      <td data-label="Verified Effort" className="oj-num">
                        <span className="oj-badge oj-badge-success">{candidate.effortScore}</span>
                      </td>
                      <td data-label="Applications" className="oj-num oj-mono">{candidate.applicationCount}</td>
                      <td data-label="Days To Start" className="oj-num oj-mono">{candidate.daysUntilStart}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="oj-card" aria-labelledby="quotas-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="quotas-heading">
              Host Quotas &amp; Reconfirmation
            </h2>
            <p className="oj-section-subtitle">
              Quotas unconfirmed for 21 days drop out of trainee matching. Send a one-time reconfirmation magic link to
              the supervisor to refresh freshness.
            </p>
          </div>
          <div className="oj-row" style={{ gap: 6 }}>
            {staleQuotas > 0 ? (
              <span className="oj-badge oj-badge-danger">
                <ShieldAlert size={12} aria-hidden="true" /> {staleQuotas} Stale
              </span>
            ) : (
              <span className="oj-badge oj-badge-success">All Fresh</span>
            )}
            <Link href="/coordinator/zimdef" className="oj-btn oj-btn-secondary oj-btn-sm">
              ZIMDEF Roster <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="oj-card-body">
          <QuotaAdminTable quotas={quotaRows} />
        </div>
      </section>

      <section className="oj-card" aria-labelledby="placements-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="placements-heading">
              Placements, Supervisors &amp; Examination Compliance
            </h2>
            <p className="oj-section-subtitle">
              Issue weekly batch links, reassign supervisors (which revokes old unused links), and confirm assessment or
              exam-fee compliance.
            </p>
          </div>
          <Link href="/coordinator/logs" className="oj-btn oj-btn-secondary oj-btn-sm">
            <ClipboardCheck size={14} aria-hidden="true" /> Weekly Logs · {submittedLogCount} Awaiting Review
          </Link>
        </div>
        <div className="oj-card-body">
          {pendingPlacements.length > 0 ? (
            <div className={`oj-alert ${overduePendingCount > 0 ? "oj-alert-warning" : "oj-alert-info"}`} style={{ marginBottom: 16 }}>
              {overduePendingCount > 0 ? (
                <AlertTriangle size={20} aria-hidden="true" />
              ) : (
                <CalendarClock size={20} aria-hidden="true" />
              )}
              <div className="oj-alert-body">
                <div className="oj-alert-title">
                  {pendingPlacements.length} Placement{pendingPlacements.length === 1 ? "" : "s"} Awaiting Host Verification
                </div>
                <p>
                  {pendingPlacements
                    .map((placement) => `${placement.traineeName} at ${placement.hostName} (supervisor ${placement.supervisorName})`)
                    .join(" · ")}
                  {overduePendingCount > 0
                    ? ` — ${overduePendingCount} passed the 7-day pause window, so the trainee countdowns have resumed and the trainee must restart Week 1.`
                    : " — countdowns are paused while the supervisors confirm through their magic links."}
                </p>
              </div>
            </div>
          ) : null}
          <PlacementAdminTable placements={placementRows} />
        </div>
      </section>
    </div>
  );
}
