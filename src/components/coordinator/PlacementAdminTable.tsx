"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Clock, PencilLine, UserRoundCog } from "lucide-react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { errorMessage, fieldErrorsFrom, postJson } from "@/components/ApiClient";
import { formatDate, humanizeEnum, placementRecordLabel, placementStatusTone } from "@/components/Format";
import { MagicLinkIssueButton } from "./MagicLinkIssueButton";

export interface PlacementRow {
  id: string;
  traineeId: string;
  traineeName: string;
  traineeEmail: string;
  regNumber: string;
  programTitle: string;
  programCode: string;
  hostName: string;
  branchCity: string;
  supervisorName: string;
  supervisorEmail: string;
  status: string;
  startDate: string;
  confirmedAt: string | null;
  assessmentCount: number;
  examFeeCleared: boolean;
  zimdefConfirmed: boolean;
  pauseOverdue: boolean;
}

function nextInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function PlacementAdminTable({ placements }: { placements: PlacementRow[] }) {
  const router = useRouter();
  const [success, setSuccess] = useState<string | null>(null);
  const [reassignTarget, setReassignTarget] = useState<PlacementRow | null>(null);
  const [reassignName, setReassignName] = useState("");
  const [reassignEmail, setReassignEmail] = useState("");
  const [reassignBusy, setReassignBusy] = useState(false);
  const [reassignError, setReassignError] = useState<string | null>(null);

  const [complianceTarget, setComplianceTarget] = useState<PlacementRow | null>(null);
  const [assessmentCount, setAssessmentCount] = useState("0");
  const [examFeeCleared, setExamFeeCleared] = useState(false);
  const [complianceBusy, setComplianceBusy] = useState(false);
  const [complianceError, setComplianceError] = useState<string | null>(null);

  const openReassign = (placement: PlacementRow) => {
    setSuccess(null);
    setReassignError(null);
    setReassignName(placement.supervisorName);
    setReassignEmail(placement.supervisorEmail);
    setReassignTarget(placement);
  };

  const submitReassign = async () => {
    if (!reassignTarget || reassignBusy) return;
    setReassignError(null);
    if (reassignName.trim().length < 2) {
      setReassignError("Supervisor full name is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reassignEmail.trim())) {
      setReassignError("Enter a valid supervisor email address.");
      return;
    }
    setReassignBusy(true);
    try {
      const response = await postJson<{ ok: boolean; supervisorName: string }>(
        `/api/coordinator/placements/${reassignTarget.id}/supervisor`,
        { supervisorName: reassignName.trim(), supervisorEmail: reassignEmail.trim() }
      );
      setSuccess(
        `Supervisor for ${reassignTarget.traineeName} changed to ${response.supervisorName}. Every unused magic link for the previous supervisor email was revoked; earlier signed weeks remain intact.`
      );
      setReassignTarget(null);
      router.refresh();
    } catch (caught) {
      const fields = fieldErrorsFrom(caught);
      setReassignError(fields.supervisorEmail ?? fields.supervisorName ?? errorMessage(caught));
    } finally {
      setReassignBusy(false);
    }
  };

  const openCompliance = (placement: PlacementRow) => {
    setSuccess(null);
    setComplianceError(null);
    setAssessmentCount(String(placement.assessmentCount));
    setExamFeeCleared(placement.examFeeCleared);
    setComplianceTarget(placement);
  };

  const submitCompliance = async () => {
    if (!complianceTarget || complianceBusy) return;
    setComplianceError(null);
    const parsedCount = Number(assessmentCount);
    if (!Number.isInteger(parsedCount) || parsedCount < 0 || parsedCount > 20) {
      setComplianceError("Assessment count must be a whole number between 0 and 20.");
      return;
    }
    setComplianceBusy(true);
    try {
      await postJson(`/api/coordinator/trainees/${complianceTarget.traineeId}/compliance`, {
        assessmentCount: parsedCount,
        examFeeCleared,
      });
      setSuccess(
        `Examination compliance for ${complianceTarget.traineeName} updated: ${parsedCount} assessment${parsedCount === 1 ? "" : "s"} recorded, exam fee ${examFeeCleared ? "cleared" : "not cleared"}. Snapshot written to the audit trail.`
      );
      setComplianceTarget(null);
      router.refresh();
    } catch (caught) {
      setComplianceError(errorMessage(caught));
    } finally {
      setComplianceBusy(false);
    }
  };

  return (
    <div className="oj-stack">
      {success ? (
        <div className="oj-alert oj-alert-success" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Ledger Updated</div>
            <p>{success}</p>
          </div>
        </div>
      ) : null}

      {placements.length === 0 ? (
        <div className="oj-empty">
          <span className="oj-empty-icon" aria-hidden="true">
            <Clock size={22} />
          </span>
          <h3>No Placements Yet</h3>
          <p>Placements appear here as soon as a trainee starts Week 1 and a host supervisor confirms the magic link.</p>
        </div>
      ) : (
        <div className="oj-table-wrap">
          <table className="oj-table">
            <thead>
              <tr>
                <th scope="col">Trainee</th>
                <th scope="col">Host &amp; Supervisor</th>
                <th scope="col">Status</th>
                <th scope="col">Compliance</th>
                <th scope="col" className="oj-num">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {placements.map((placement) => {
                const canIssueBatch =
                  placement.status === "ACTIVE" || placement.status === "COMPLETED";
                const canReassign =
                  placement.status !== "COMPLETED" && placement.status !== "TERMINATED_HOST";
                return (
                  <tr key={placement.id}>
                    <td data-label="Trainee">
                      <div className="oj-row" style={{ gap: 8, flexWrap: "nowrap" }}>
                        <span className="oj-avatar" aria-hidden="true">
                          {nextInitials(placement.traineeName)}
                        </span>
                        <span>
                          <span className="oj-strong" style={{ display: "block" }}>
                            {placement.traineeName}
                          </span>
                          <span className="oj-xs oj-muted oj-mono" style={{ display: "block" }}>
                            {placement.regNumber}
                          </span>
                          <span className="oj-xs oj-muted" style={{ display: "block" }}>
                            {placement.programTitle}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td data-label="Host & Supervisor">
                      <div className="oj-strong">{placement.hostName}</div>
                      <div className="oj-xs oj-muted">{placement.branchCity}</div>
                      <div className="oj-xs" style={{ marginTop: 3 }}>
                        {placement.supervisorName} · <span className="oj-mono">{placement.supervisorEmail}</span>
                      </div>
                      <div className="oj-xs oj-muted" style={{ marginTop: 3 }}>
                        Start {formatDate(placement.startDate)} ·{" "}
                        {placement.zimdefConfirmed ? "ZIMDEF Confirmed" : "ZIMDEF Not Confirmed"}
                      </div>
                    </td>
                    <td data-label="Status">
                      <span className={`oj-badge oj-badge-${placementStatusTone(placement.status)}`}>
                        {placementRecordLabel(placement.status)}
                      </span>
                      {placement.pauseOverdue ? (
                        <div className="oj-xs oj-strong" style={{ marginTop: 4, color: "var(--color-warning)" }}>
                          Pause Window Overdue
                        </div>
                      ) : null}
                      {placement.confirmedAt ? (
                        <div className="oj-xs oj-muted" style={{ marginTop: 4 }}>
                          Confirmed {formatDate(placement.confirmedAt)}
                        </div>
                      ) : null}
                    </td>
                    <td data-label="Compliance">
                      <div className="oj-xs oj-muted oj-stack-sm" style={{ gap: 3 }}>
                        <span>
                          Assessments:{" "}
                          <strong className="oj-secondary-ink">{placement.assessmentCount} / 2 min</strong>
                        </span>
                        <span>
                          Exam Fee:{" "}
                          <strong className={placement.examFeeCleared ? "oj-char-ok" : "oj-secondary-ink"}>
                            {placement.examFeeCleared ? "Cleared" : "Not Cleared"}
                          </strong>
                        </span>
                      </div>
                    </td>
                    <td data-label="Actions" className="oj-cell-actions">
                      <div className="oj-stack-sm" style={{ gap: 8, alignItems: "flex-end" }}>
                        {canIssueBatch ? (
                          <MagicLinkIssueButton
                            kind="WEEKLY_BATCH"
                            targetId={placement.id}
                            label="Weekly Batch Link"
                            previewLabel={`Weekly batch link for ${placement.supervisorName} (${placement.hostName})`}
                          />
                        ) : null}
                        <div className="oj-row" style={{ justifyContent: "flex-end", gap: 6 }}>
                          {canReassign ? (
                            <button
                              type="button"
                              className="oj-btn oj-btn-secondary oj-btn-sm"
                              onClick={() => openReassign(placement)}
                            >
                              <UserRoundCog size={14} aria-hidden="true" /> Reassign
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="oj-btn oj-btn-secondary oj-btn-sm"
                            onClick={() => openCompliance(placement)}
                          >
                            <PencilLine size={14} aria-hidden="true" /> Compliance
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(reassignTarget)}
        title="Reassign Supervisor?"
        confirmLabel="Reassign & Revoke Old Links"
        busy={reassignBusy}
        error={reassignError}
        onCancel={() => {
          if (!reassignBusy) {
            setReassignTarget(null);
            setReassignError(null);
          }
        }}
        onConfirm={() => void submitReassign()}
      >
        {reassignTarget ? (
          <>
            <p className="oj-small">
              Reassigning the supervisor for <strong>{reassignTarget.traineeName}</strong> at{" "}
              <strong>{reassignTarget.hostName}</strong> immediately revokes every unused magic link sent to the
              previous supervisor email. Earlier signed weeks stay intact. The new supervisor will need fresh magic
              links (issued after the change) to confirm reviews.
            </p>
            <div className="oj-field">
              <label className="oj-label" htmlFor="reassign-supervisor-name">
                New Supervisor Full Name <span className="oj-required" aria-hidden="true">*</span>
              </label>
              <input
                id="reassign-supervisor-name"
                className="oj-input"
                value={reassignName}
                disabled={reassignBusy}
                onChange={(event) => setReassignName(event.target.value)}
                placeholder="e.g. Thandiwe Ncube"
              />
            </div>
            <div className="oj-field">
              <label className="oj-label" htmlFor="reassign-supervisor-email">
                New Supervisor Email <span className="oj-required" aria-hidden="true">*</span>
              </label>
              <input
                id="reassign-supervisor-email"
                type="email"
                className="oj-input"
                value={reassignEmail}
                disabled={reassignBusy}
                onChange={(event) => setReassignEmail(event.target.value)}
                placeholder="supervisor@organisation.co.zw"
              />
            </div>
            <p className="oj-xs oj-muted">
              Current supervisor: {reassignTarget.supervisorName} · <span className="oj-mono">{reassignTarget.supervisorEmail}</span>
            </p>
          </>
        ) : null}
      </ConfirmModal>

      <ConfirmModal
        open={Boolean(complianceTarget)}
        title="Update Examination Compliance"
        confirmLabel="Save Compliance Update"
        busy={complianceBusy}
        error={complianceError}
        onCancel={() => {
          if (!complianceBusy) {
            setComplianceTarget(null);
            setComplianceError(null);
          }
        }}
        onConfirm={() => void submitCompliance()}
      >
        {complianceTarget ? (
          <>
            <p className="oj-small">
              Compliance values are confirmed by the coordinator, never self-entered by trainees. Changes are snapshotted
              in the audit trail and unlock the examination booklet gates for{" "}
              <strong>{complianceTarget.traineeName}</strong>.
            </p>
            <div className="oj-field">
              <label className="oj-label" htmlFor="compliance-assessments">
                Completed Assessments (Minimum 2 For Booklet Eligibility)
              </label>
              <input
                id="compliance-assessments"
                type="number"
                min={0}
                max={20}
                className="oj-input oj-mono"
                value={assessmentCount}
                disabled={complianceBusy}
                onChange={(event) => setAssessmentCount(event.target.value)}
              />
            </div>
            <label className="oj-checkbox-row">
              <input
                type="checkbox"
                checked={examFeeCleared}
                disabled={complianceBusy}
                onChange={(event) => setExamFeeCleared(event.target.checked)}
              />
              <span>
                <strong>Exam fee clearance confirmed</strong> — the trainee has cleared the examination fee with the
                polytechnic.
              </span>
            </label>
            <div className="oj-alert oj-alert-info" role="note">
              <AlertCircle size={16} aria-hidden="true" />
              <div className="oj-alert-body">
                <p className="oj-xs">
                  {complianceTarget.status === "PENDING_HOST_VERIFICATION"
                    ? "Placement is awaiting host verification. Assessments update the placement record; the booklet stays locked until the placement is Active or Completed."
                    : `Placement at ${complianceTarget.hostName} · ${humanizeEnum(complianceTarget.status)}.`}
                </p>
              </div>
            </div>
          </>
        ) : null}
      </ConfirmModal>
    </div>
  );
}
