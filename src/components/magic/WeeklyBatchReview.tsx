"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquareWarning,
  Paperclip,
  ShieldCheck,
} from "lucide-react";
import { errorMessage, postJson } from "@/components/ApiClient";
import { formatDate, formatDateTime, humanizeEnum, shortHash } from "@/components/Format";

export interface BatchLog {
  id: string;
  placementId: string;
  traineeName: string;
  regNumber: string;
  programTitle: string;
  weekNumber: number;
  startDate: string;
  endDate: string;
  workStatus: string;
  daysAttended: number;
  moduleTags: string[];
  summary: string;
  toolsUsed: string;
  lessonLearned: string;
  evidenceUrls: string[];
  state: string;
  supervisorComment: string | null;
  approvedAt: string | null;
  approvedByName: string | null;
  approvedHash: string | null;
}

export interface WeeklyBatchViewProps {
  token: string;
  expiresAt: string;
  supervisorName: string;
  hostName: string;
  branchCity: string;
  pendingLogs: BatchLog[];
  recentApproved: BatchLog[];
}

type Decision = "APPROVE" | "REQUEST_CHANGES";

export function WeeklyBatchReview({ view }: { view: WeeklyBatchViewProps }) {
  const [pending, setPending] = useState<BatchLog[]>(view.pendingLogs);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorLogId, setErrorLogId] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const act = async (log: BatchLog, action: Decision) => {
    if (busyId) return;
    const comment = (comments[log.id] ?? "").trim();
    setError(null);
    setErrorLogId(null);
    if (action === "REQUEST_CHANGES" && comment.length < 3) {
      setError("Explain the requested changes in at least 3 characters before requesting changes.");
      setErrorLogId(log.id);
      return;
    }
    setBusyId(log.id);
    try {
      await postJson(`/api/magic/${view.token}/weekly-logs/${log.id}`, {
        action,
        ...(comment ? { comment } : {}),
      });
      setPending((current) => current.filter((item) => item.id !== log.id));
      setSuccess(
        action === "APPROVE"
          ? `Week ${log.weekNumber} for ${log.traineeName} approved and cryptographically signed.`
          : `Week ${log.weekNumber} for ${log.traineeName} returned to the trainee with your requested changes.`
      );
    } catch (caught) {
      setError(errorMessage(caught));
      setErrorLogId(log.id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="oj-stack-lg">
      <section className="oj-magic-card" aria-labelledby="batch-heading">
        <div className="oj-row-between" style={{ alignItems: "flex-start" }}>
          <div className="oj-row" style={{ gap: 10 }}>
            <span className="oj-empty-icon" style={{ margin: 0, background: "var(--color-primary-soft)", color: "var(--color-primary)" }} aria-hidden="true">
              <FileText size={24} />
            </span>
            <div>
              <span className="oj-eyebrow">Supervisor Weekly Batch</span>
              <h1 id="batch-heading" style={{ fontSize: "clamp(22px, 3vw, 28px)", marginTop: 4 }}>Review Weekly Logbook Entries</h1>
            </div>
          </div>
          <span className="oj-badge oj-badge-primary">
            <Clock size={12} aria-hidden="true" /> Link Valid Until {formatDate(view.expiresAt)}
          </span>
        </div>
        <p className="oj-secondary-ink" style={{ marginTop: 12 }}>
          Welcome, {view.supervisorName}. Below are the submitted entries from your {view.hostName} ({view.branchCity}) trainees. Approve each entry you have verified, or request changes with a short comment. No account or password is needed.
        </p>
        <div className="oj-alert oj-alert-info" role="note" style={{ marginTop: 14 }}>
          <ShieldCheck size={18} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">This Batch Link Stays Reusable Until It Expires</div>
            <p>
              Keep this email link for the next 7 days so you can review entries as they arrive. Each approved week is locked, SHA-256 hashed, and signed with your name, email, time, and browser details. Approved weeks can only be reopened by a coordinator, with an audit snapshot.
            </p>
          </div>
        </div>
      </section>

      {success ? (
        <div className="oj-alert oj-alert-success" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Batch Updated</div>
            <p>{success}</p>
          </div>
        </div>
      ) : null}

      {pending.length === 0 ? (
        <section className="oj-magic-card">
          <div className="oj-empty">
            <span className="oj-empty-icon" aria-hidden="true"><CheckCircle2 size={24} /></span>
            <h2 style={{ fontSize: "var(--text-xl)" }}>Nothing Awaiting Your Review</h2>
            <p>All submitted entries from your trainees have been reviewed. You can close this page — new submissions will arrive by email using the same batch link while it remains valid.</p>
          </div>
        </section>
      ) : (
        <div className="oj-stack">
          {pending.map((log) => {
            const busy = busyId === log.id;
            const showError = errorLogId === log.id && error;
            return (
              <article className="oj-magic-card" key={log.id} aria-labelledby={`log-${log.id}-heading`}>
                <div className="oj-row-between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <h2 id={`log-${log.id}-heading`} style={{ fontSize: "var(--text-lg)" }}>
                      {log.traineeName} · Week {log.weekNumber}
                    </h2>
                    <div className="oj-xs oj-muted oj-row" style={{ gap: 10, marginTop: 4 }}>
                      <span className="oj-mono">{log.regNumber}</span>
                      <span>{log.programTitle}</span>
                      <span>{formatDate(log.startDate)} – {formatDate(log.endDate)}</span>
                    </div>
                  </div>
                  <div className="oj-row" style={{ gap: 6 }}>
                    <span className="oj-badge oj-badge-info">Submitted</span>
                    <span className="oj-badge oj-badge-neutral">{humanizeEnum(log.workStatus)}</span>
                    <span className="oj-badge oj-badge-neutral">{log.daysAttended} Day{log.daysAttended === 1 ? "" : "s"}</span>
                  </div>
                </div>

                <div className="oj-stack-sm" style={{ marginTop: 14 }}>
                  {log.moduleTags.length > 0 ? (
                    <div className="oj-row" style={{ gap: 6 }}>
                      <span className="oj-xs oj-muted oj-strong">Modules:</span>
                      {log.moduleTags.map((tag) => (
                        <span key={tag} className="oj-badge oj-badge-primary">{tag}</span>
                      ))}
                    </div>
                  ) : null}
                  <div>
                    <div className="oj-xs oj-muted oj-strong" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Work Summary</div>
                    <p style={{ marginTop: 4 }}>{log.summary}</p>
                  </div>
                  <div className="oj-grid-2">
                    <div>
                      <div className="oj-xs oj-muted oj-strong" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Tools &amp; Equipment Used</div>
                      <p className="oj-small" style={{ marginTop: 4 }}>{log.toolsUsed || "Not Applicable"}</p>
                    </div>
                    <div>
                      <div className="oj-xs oj-muted oj-strong" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Lesson Learned</div>
                      <p className="oj-small" style={{ marginTop: 4 }}>{log.lessonLearned || "Not Recorded"}</p>
                    </div>
                  </div>
                  {log.evidenceUrls.length > 0 ? (
                    <div className="oj-row" style={{ gap: 8 }}>
                      <Paperclip size={14} aria-hidden="true" className="oj-muted" />
                      {log.evidenceUrls.map((url, index) => (
                        <a key={`${url}-${index}`} href={url} target="_blank" rel="noreferrer" className="oj-small">Evidence {index + 1}</a>
                      ))}
                    </div>
                  ) : null}
                </div>

                <hr className="oj-divider" style={{ margin: "16px 0" }} />

                {showError ? (
                  <div className="oj-alert oj-alert-danger" role="alert" style={{ marginBottom: 12 }}>
                    <AlertCircle size={18} aria-hidden="true" />
                    <div className="oj-alert-body">
                      <div className="oj-alert-title">Action Not Completed</div>
                      <p>{error}</p>
                    </div>
                  </div>
                ) : null}

                <div className="oj-field">
                  <label className="oj-label" htmlFor={`comment-${log.id}`}>Supervisor Comment</label>
                  <textarea
                    id={`comment-${log.id}`}
                    className="oj-textarea"
                    rows={2}
                    value={comments[log.id] ?? ""}
                    disabled={busy}
                    onChange={(event) => setComments((current) => ({ ...current, [log.id]: event.target.value }))}
                    placeholder="Optional when approving. Required when requesting changes — say exactly what the trainee must correct."
                  />
                </div>
                <div className="oj-row" style={{ marginTop: 12, justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="oj-btn oj-btn-secondary"
                    disabled={busy}
                    onClick={() => void act(log, "REQUEST_CHANGES")}
                  >
                    {busy ? <span className="oj-spinner" aria-hidden="true" /> : <MessageSquareWarning size={16} aria-hidden="true" />}
                    Request Changes
                  </button>
                  <button
                    type="button"
                    className="oj-btn oj-btn-primary"
                    disabled={busy}
                    onClick={() => void act(log, "APPROVE")}
                  >
                    {busy ? <span className="oj-spinner" aria-hidden="true" /> : <CheckCircle2 size={16} aria-hidden="true" />}
                    Approve &amp; Sign Week {log.weekNumber}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {view.recentApproved.length > 0 ? (
        <section className="oj-magic-card" aria-labelledby="recent-approved-heading">
          <h2 id="recent-approved-heading" style={{ fontSize: "var(--text-lg)" }}>Recently Signed Entries</h2>
          <p className="oj-xs oj-muted" style={{ marginTop: 4 }}>Approved entries are locked. Contact the OJET coordinator if an approved week must be reopened.</p>
          <div className="oj-table-wrap" style={{ marginTop: 12 }}>
            <table className="oj-table">
              <thead>
                <tr>
                  <th scope="col">Trainee</th>
                  <th scope="col">Week</th>
                  <th scope="col">Approved</th>
                  <th scope="col">Signature Hash</th>
                </tr>
              </thead>
              <tbody>
                {view.recentApproved.map((log) => (
                  <tr key={log.id}>
                    <td data-label="Trainee">
                      <div className="oj-strong">{log.traineeName}</div>
                      <div className="oj-xs oj-muted oj-mono">{log.regNumber}</div>
                    </td>
                    <td data-label="Week">Week {log.weekNumber}</td>
                    <td data-label="Approved">{log.approvedAt ? formatDateTime(log.approvedAt) : "—"} UTC</td>
                    <td data-label="Signature Hash"><span className="oj-hash">{shortHash(log.approvedHash, 20)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
