"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileSearch,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { errorMessage, postJson } from "@/components/ApiClient";
import {
  formatDate,
  formatDateTime,
  humanizeEnum,
  shortHash,
  weeklyLogStateTone,
} from "@/components/Format";

export interface CoordinatorLogRow {
  id: string;
  weekNumber: number;
  state: string;
  workStatus: string;
  daysAttended: number;
  summary: string;
  supervisorComment: string | null;
  approvedAt: string | null;
  approvedByName: string | null;
  approvedHash: string | null;
  placementId: string;
  supervisorName: string;
  hostName: string;
  traineeName: string;
  regNumber: string;
  programTitle: string;
  programCode: string;
  updatedAt: string;
}

type FilterValue = "ALL" | "SUBMITTED" | "APPROVED" | "CHANGES_REQUESTED";

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: "ALL", label: "All Logs" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "APPROVED", label: "Approved" },
  { value: "CHANGES_REQUESTED", label: "Changes Requested" },
];

export function LogsAdminTable({ logs }: { logs: CoordinatorLogRow[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<FilterValue>("ALL");
  const [success, setSuccess] = useState<string | null>(null);
  const [reopenTarget, setReopenTarget] = useState<CoordinatorLogRow | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const base: Record<FilterValue, number> = { ALL: logs.length, SUBMITTED: 0, APPROVED: 0, CHANGES_REQUESTED: 0 };
    for (const log of logs) {
      if (log.state === "SUBMITTED") base.SUBMITTED += 1;
      else if (log.state === "APPROVED") base.APPROVED += 1;
      else if (log.state === "CHANGES_REQUESTED") base.CHANGES_REQUESTED += 1;
    }
    return base;
  }, [logs]);

  const visible = useMemo(
    () => (filter === "ALL" ? logs : logs.filter((log) => log.state === filter)),
    [filter, logs]
  );

  const openReopen = (log: CoordinatorLogRow) => {
    setSuccess(null);
    setError(null);
    setNote("");
    setReopenTarget(log);
  };

  const submitReopen = async () => {
    if (!reopenTarget || busy) return;
    if (note.trim().length < 5) {
      setError("Explain why the approved week is being reopened (at least 5 characters).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await postJson(`/api/coordinator/logs/${reopenTarget.id}/reopen`, { note: note.trim() });
      setSuccess(
        `Week ${reopenTarget.weekNumber} for ${reopenTarget.traineeName} reopened. The prior approved row was snapshotted in the audit trail, the signature hash was cleared, and the trainee and supervisor can now act on it. A fresh supervisor approval is required.`
      );
      setReopenTarget(null);
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="oj-stack">
      {success ? (
        <div className="oj-alert oj-alert-success" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Approved Week Reopened</div>
            <p>{success}</p>
          </div>
        </div>
      ) : null}

      <div className="oj-row" role="tablist" aria-label="Filter Weekly Logs">
        <SlidersHorizontal size={16} aria-hidden="true" className="oj-muted" />
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={filter === item.value}
            className={`oj-btn ${filter === item.value ? "oj-btn-primary" : "oj-btn-secondary"} oj-btn-sm`}
            onClick={() => setFilter(item.value)}
          >
            {item.label} · {counts[item.value]}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="oj-empty">
          <span className="oj-empty-icon" aria-hidden="true">
            <FileSearch size={22} />
          </span>
          <h3>{logs.length === 0 ? "No Submitted Logs Yet" : "No Logs In This Filter"}</h3>
          <p>
            {logs.length === 0
              ? "Weekly entries appear here once trainees submit them for supervisor review."
              : "No entries match the selected state. Clear the filter to see every submitted, approved, or returned week."}
          </p>
          {logs.length > 0 && filter !== "ALL" ? (
            <button type="button" className="oj-btn oj-btn-secondary oj-btn-sm" onClick={() => setFilter("ALL")}>
              Clear Filter
            </button>
          ) : null}
        </div>
      ) : (
        <div className="oj-table-wrap">
          <table className="oj-table">
            <thead>
              <tr>
                <th scope="col">Trainee &amp; Week</th>
                <th scope="col">Placement</th>
                <th scope="col">Entry</th>
                <th scope="col">State &amp; Signature</th>
                <th scope="col" className="oj-num">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((log) => (
                <tr key={log.id}>
                  <td data-label="Trainee & Week">
                    <div className="oj-strong">{log.traineeName}</div>
                    <div className="oj-xs oj-muted oj-mono">{log.regNumber}</div>
                    <div className="oj-xs" style={{ marginTop: 4 }}>
                      <span className="oj-badge oj-badge-neutral oj-mono">Week {log.weekNumber}</span>
                    </div>
                    <div className="oj-xs oj-muted" style={{ marginTop: 4 }}>
                      {log.programTitle}
                    </div>
                  </td>
                  <td data-label="Placement">
                    <div className="oj-small oj-strong">{log.hostName}</div>
                    <div className="oj-xs oj-muted">Supervisor {log.supervisorName}</div>
                    <div className="oj-xs oj-muted" style={{ marginTop: 4 }}>
                      Updated {formatDateTime(log.updatedAt)} UTC
                    </div>
                  </td>
                  <td data-label="Entry">
                    <div className="oj-xs oj-muted">
                      {humanizeEnum(log.workStatus)} · {log.daysAttended} Day{log.daysAttended === 1 ? "" : "s"}
                    </div>
                    <p className="oj-small" style={{ marginTop: 4, maxWidth: "46ch" }}>
                      {log.summary.length > 180 ? `${log.summary.slice(0, 180)}…` : log.summary}
                    </p>
                    {log.supervisorComment ? (
                      <p className="oj-xs oj-muted" style={{ marginTop: 4 }}>
                        Comment: {log.supervisorComment}
                      </p>
                    ) : null}
                  </td>
                  <td data-label="State & Signature">
                    <span className={`oj-badge oj-badge-${weeklyLogStateTone(log.state)}`}>
                      {log.state === "CHANGES_REQUESTED" ? "Changes Requested" : humanizeEnum(log.state)}
                    </span>
                    {log.state === "APPROVED" ? (
                      <div className="oj-xs oj-muted" style={{ marginTop: 6 }}>
                        <div>
                          {log.approvedByName || "Supervisor"} · {log.approvedAt ? formatDate(log.approvedAt) : "—"}
                        </div>
                        <span className="oj-hash" style={{ marginTop: 4, display: "inline-block" }} title={log.approvedHash ?? undefined}>
                          {shortHash(log.approvedHash, 24)}
                        </span>
                      </div>
                    ) : null}
                  </td>
                  <td data-label="Action" className="oj-cell-actions">
                    {log.state === "APPROVED" ? (
                      <button
                        type="button"
                        className="oj-btn oj-btn-danger-outline oj-btn-sm"
                        onClick={() => openReopen(log)}
                      >
                        <RotateCcw size={14} aria-hidden="true" /> Reopen Approved Week
                      </button>
                    ) : (
                      <span className="oj-xs oj-muted" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <Clock size={13} aria-hidden="true" />
                        {log.state === "SUBMITTED" ? "Awaiting Supervisor Review" : "With Trainee For Changes"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(reopenTarget)}
        title="Reopen Approved Week?"
        confirmLabel="Reopen & Snapshot Prior Row"
        tone="danger"
        busy={busy}
        error={error}
        onCancel={() => {
          if (!busy) {
            setReopenTarget(null);
            setError(null);
          }
        }}
        onConfirm={() => void submitReopen()}
      >
        {reopenTarget ? (
          <>
            <div className="oj-alert oj-alert-warning" role="note">
              <AlertCircle size={18} aria-hidden="true" />
              <div className="oj-alert-body">
                <div className="oj-alert-title">This Breaks The Signature Lock For One Week</div>
                <p className="oj-small">
                  Reopening <strong>Week {reopenTarget.weekNumber}</strong> for{" "}
                  <strong>{reopenTarget.traineeName}</strong> ({reopenTarget.regNumber}) snapshots the full approved row
                  into the append-only audit trail, clears the supervisor signature hash and metadata, and moves the
                  entry to Changes Requested. The booklet will exclude it until a supervisor signs a fresh approval.
                </p>
              </div>
            </div>
            <div className="oj-field">
              <label className="oj-label" htmlFor="reopen-note">
                Reason For Reopening <span className="oj-required" aria-hidden="true">*</span>
              </label>
              <textarea
                id="reopen-note"
                className="oj-textarea"
                rows={3}
                value={note}
                maxLength={1000}
                disabled={busy}
                onChange={(event) => setNote(event.target.value)}
                placeholder="e.g. Trainee attached the wrong week's evidence; supervisor asked for a correction."
              />
              <p className="oj-hint">Minimum 5 characters. Stored in the audit snapshot and shown to the trainee as the supervisor comment prefix.</p>
            </div>
            <p className="oj-xs oj-muted">
              Previous approver: {reopenTarget.approvedByName || "Supervisor"} ·{" "}
              {reopenTarget.approvedAt ? formatDateTime(reopenTarget.approvedAt) : "—"} UTC · Hash{" "}
              {shortHash(reopenTarget.approvedHash, 20)}
            </p>
          </>
        ) : null}
      </ConfirmModal>
    </div>
  );
}
