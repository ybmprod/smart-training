"use client";

import { AlertTriangle, CalendarClock, Users } from "lucide-react";
import { formatDate } from "@/components/Format";
import { MagicLinkIssueButton } from "./MagicLinkIssueButton";

export interface QuotaRow {
  id: string;
  hostName: string;
  branchCity: string;
  province: string;
  programTitle: string;
  programCode: string;
  intakeLabel: string;
  totalSeats: number;
  confirmedSeats: number;
  openSeats: number;
  supervisorName: string;
  status: string;
  lastConfirmedAt: string;
  stale: boolean;
}

export function QuotaAdminTable({ quotas }: { quotas: QuotaRow[] }) {
  if (quotas.length === 0) {
    return (
      <div className="oj-empty">
        <span className="oj-empty-icon" aria-hidden="true">
          <Users size={22} />
        </span>
        <h3>No Host Quotas Configured</h3>
        <p>Seeded host quotas appear here with freshness timers and reconfirmation controls.</p>
      </div>
    );
  }

  return (
    <div className="oj-table-wrap">
      <table className="oj-table">
        <thead>
          <tr>
            <th scope="col">Host &amp; Programme</th>
            <th scope="col">Seats</th>
            <th scope="col">Supervisor</th>
            <th scope="col">Freshness</th>
            <th scope="col" className="oj-num">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {quotas.map((quota) => {
            const fillPercent = quota.totalSeats > 0 ? Math.round((quota.confirmedSeats / quota.totalSeats) * 100) : 0;
            const full = quota.status === "FULL" || quota.openSeats <= 0;
            return (
              <tr key={quota.id}>
                <td data-label="Host & Programme">
                  <div className="oj-strong">{quota.hostName}</div>
                  <div className="oj-xs oj-muted">
                    {quota.branchCity}, {quota.province}
                  </div>
                  <div className="oj-xs" style={{ marginTop: 4 }}>
                    {quota.programTitle}
                  </div>
                  <div className="oj-xs oj-muted">{quota.intakeLabel}</div>
                </td>
                <td data-label="Seats">
                  <div className="oj-row" style={{ gap: 6 }}>
                    <span className="oj-badge oj-badge-neutral">
                      {quota.openSeats} Open Of {quota.totalSeats}
                    </span>
                    <span className={`oj-badge oj-badge-${quota.status === "OPEN" ? "success" : quota.status === "FULL" ? "info" : "warning"}`}>
                      {quota.status === "OPEN" ? "Open" : quota.status === "FULL" ? "Full" : "Paused"}
                    </span>
                  </div>
                  <div className="oj-progress" style={{ marginTop: 8, minWidth: 140 }} aria-hidden="true">
                    <div
                      className={`oj-progress-bar${fillPercent >= 100 ? " oj-progress-bar-warning" : ""}`}
                      style={{ width: `${Math.min(100, fillPercent)}%` }}
                    />
                  </div>
                  <div className="oj-xs oj-muted" style={{ marginTop: 4 }}>
                    {quota.confirmedSeats} Confirmed Of {quota.totalSeats}
                  </div>
                </td>
                <td data-label="Supervisor">
                  <span className="oj-small">{quota.supervisorName}</span>
                </td>
                <td data-label="Freshness">
                  <div className="oj-row" style={{ gap: 5 }}>
                    <CalendarClock size={13} aria-hidden="true" className="oj-muted" />
                    <span className="oj-small">{formatDate(quota.lastConfirmedAt)}</span>
                  </div>
                  {quota.stale ? (
                    <span className="oj-badge oj-badge-danger" style={{ marginTop: 6 }}>
                      <AlertTriangle size={12} aria-hidden="true" /> Stale — Hidden From Matching
                    </span>
                  ) : (
                    <span className="oj-badge oj-badge-success" style={{ marginTop: 6 }}>
                      Fresh · Visible To Trainees
                    </span>
                  )}
                </td>
                <td data-label="Actions" className="oj-cell-actions">
                  <MagicLinkIssueButton
                    kind="QUOTA_RECONFIRM"
                    targetId={quota.id}
                    label={quota.stale ? "Request Reconfirmation" : "Resend Reconfirmation"}
                    previewLabel={`Quota reconfirmation link for ${quota.supervisorName} (${quota.hostName})`}
                    variant={quota.stale ? "primary" : "secondary"}
                    disabled={full}
                    disabledReason="This quota is already full; open a new quota instead of reconfirming."
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
