"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileCheck2,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { errorMessage, postJson } from "@/components/ApiClient";
import { formatDate, formatDateTime, humanizeEnum } from "@/components/Format";

export interface WeekOneMagicView {
  token: string;
  expiresAt: string;
  placementId: string;
  supervisorName: string;
  traineeName: string;
  regNumber: string;
  programTitle: string;
  programCode: string;
  hostName: string;
  branchCity: string;
  sourceChannel: string;
  startedAt: string;
}

interface ConfirmResponse {
  ok: boolean;
  placementId: string;
  placementStatus: "PLACED" | "SELF_PLACED";
  hostName: string;
  branchCity: string;
  confirmedAt: string;
  quotaUpdated: boolean;
  cohortBadgeAwarded: boolean;
  withdrawnApplications: number;
}

export function WeekOneConfirmCard({ view }: { view: WeekOneMagicView }) {
  const [indemnityConfirmed, setIndemnityConfirmed] = useState(false);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConfirmResponse | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !indemnityConfirmed) return;
    if (reference.trim().length < 3) {
      setError("Provide a ZIMDEF indemnity reference or document link (at least 3 characters).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await postJson<ConfirmResponse>(`/api/magic/${view.token}/week-one`, {
        indemnityConfirmed: true,
        indemnityReference: reference.trim(),
      });
      setResult(response);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <section className="oj-magic-card" aria-labelledby="week1-done-heading">
        <div className="oj-row" style={{ gap: 10, marginBottom: 12 }}>
          <span className="oj-empty-icon" style={{ margin: 0, background: "var(--color-success-soft)", color: "var(--color-success)" }} aria-hidden="true">
            <CheckCircle2 size={24} />
          </span>
          <div>
            <span className="oj-eyebrow" style={{ color: "var(--color-success)" }}>Week 1 Confirmed</span>
            <h1 id="week1-done-heading" style={{ fontSize: "clamp(22px, 3vw, 28px)", marginTop: 4 }}>Placement Is Now Active</h1>
          </div>
        </div>
        <p className="oj-secondary-ink">
          Thank you, {view.supervisorName}. {view.traineeName}&apos;s Week 1 confirmation was recorded in one transaction. This link has now been used and cannot be reused.
        </p>

        <div className="oj-alert oj-alert-success" role="status" style={{ marginTop: 18 }}>
          <ShieldCheck size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">{result.hostName} · {result.branchCity}</div>
            <p>
              Placement Status: <strong>{result.placementStatus === "PLACED" ? "Placed (In-System)" : "Self-Placed (External or Drop-Off)"}</strong> · Confirmed {formatDateTime(result.confirmedAt)} UTC
            </p>
          </div>
        </div>

        <div className="oj-grid-3 oj-grid" style={{ marginTop: 16 }}>
          <div className="oj-card oj-stat-card">
            <span className="oj-stat-label">Quota Seat</span>
            <span className="oj-stat-value oj-stat-value-sm" style={{ fontSize: 18 }}>{result.quotaUpdated ? "Seat Confirmed" : "Not Applicable"}</span>
            <span className="oj-stat-hint">Host Confirmed Seat Count Updated</span>
          </div>
          <div className="oj-card oj-stat-card">
            <span className="oj-stat-label">Other Applications</span>
            <span className="oj-stat-value oj-stat-value-sm">{result.withdrawnApplications}</span>
            <span className="oj-stat-hint">Withdrawn Automatically</span>
          </div>
          <div className="oj-card oj-stat-card">
            <span className="oj-stat-label">Cohort Host Badge</span>
            <span className="oj-stat-value oj-stat-value-sm" style={{ fontSize: 18 }}>{result.cohortBadgeAwarded ? "Awarded" : "Not Yet"}</span>
            <span className="oj-stat-hint">Awarded At 2+ Confirmed Trainees</span>
          </div>
        </div>

        <dl className="oj-dl" style={{ marginTop: 18 }}>
          <dt>Trainee</dt>
          <dd>{view.traineeName} · <span className="oj-mono">{view.regNumber}</span></dd>
          <dt>Programme</dt>
          <dd>{view.programTitle}</dd>
          <dt>ZIMDEF Indemnity Reference</dt>
          <dd className="oj-mono">{reference.trim()}</dd>
        </dl>

        <p className="oj-xs oj-muted" style={{ marginTop: 18 }}>
          The trainee can now log weekly entries. Each week you will receive a weekly batch magic link to approve or request changes. No account or password was created for you.
        </p>
      </section>
    );
  }

  return (
    <section className="oj-magic-card" aria-labelledby="week1-heading">
      <div className="oj-row" style={{ gap: 10, marginBottom: 10 }}>
        <span className="oj-empty-icon" style={{ margin: 0, background: "var(--color-primary-soft)", color: "var(--color-primary)" }} aria-hidden="true">
          <FileCheck2 size={24} />
        </span>
        <div>
          <span className="oj-eyebrow">Supervisor Action · Week 1 Confirmation</span>
          <h1 id="week1-heading" style={{ fontSize: "clamp(22px, 3vw, 28px)", marginTop: 4 }}>Confirm Week 1 &amp; ZIMDEF Indemnity</h1>
        </div>
      </div>
      <p className="oj-secondary-ink">
        You are acting as the host supervisor for the trainee below. This page is the only step required — no account, password, or app download is needed. The link expires on{" "}
        <span className="oj-mono">{formatDateTime(view.expiresAt)}</span> UTC and can be used once.
      </p>

      {error ? (
        <div className="oj-alert oj-alert-danger" role="alert" style={{ marginTop: 16 }}>
          <AlertCircle size={18} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Could Not Confirm Week 1</div>
            <p>{error}</p>
          </div>
        </div>
      ) : null}

      <div className="oj-card oj-card-pad" style={{ marginTop: 18, background: "var(--color-surface-muted)" }}>
        <dl className="oj-dl">
          <dt>Trainee</dt>
          <dd><strong>{view.traineeName}</strong> · <span className="oj-mono">{view.regNumber}</span></dd>
          <dt>Programme</dt>
          <dd>{view.programTitle}</dd>
          <dt>Host Organisation</dt>
          <dd><span className="oj-row" style={{ gap: 5 }}><Building2 size={14} aria-hidden="true" /> {view.hostName} · {view.branchCity}</span></dd>
          <dt>Supervisor On Record</dt>
          <dd><span className="oj-row" style={{ gap: 5 }}><UserRound size={14} aria-hidden="true" /> {view.supervisorName}</span></dd>
          <dt>Source Channel</dt>
          <dd>{humanizeEnum(view.sourceChannel)}</dd>
          <dt>Week 1 Start Date</dt>
          <dd>{formatDate(view.startedAt)}</dd>
        </dl>
      </div>

      <form className="oj-stack" style={{ marginTop: 18 }} onSubmit={submit} noValidate>
        <div className="oj-alert oj-alert-info" role="note">
          <ShieldCheck size={18} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">What Confirming Does</div>
            <p>
              In one atomic transaction: the trainee&apos;s countdown stops permanently, their placement becomes Active, other open applications are withdrawn, the host quota seat is updated, and this magic link is consumed. This is equivalent to signing the Week 1 attachment and ZIMDEF indemnity record — only confirm if both are genuinely in place.
            </p>
          </div>
        </div>

        <div className="oj-field">
          <label className="oj-label" htmlFor="indemnity-reference">ZIMDEF Indemnity Reference Or Document Link <span className="oj-required" aria-hidden="true">*</span></label>
          <input
            id="indemnity-reference"
            className="oj-input"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="e.g. ZIMDEF-IND-2027-0148 or https://..."
            maxLength={255}
            disabled={busy}
            required
          />
          <p className="oj-hint">Enter the indemnity form serial number or paste a link to the signed document. Stored on the placement record for audit.</p>
        </div>

        <label className="oj-checkbox-row">
          <input
            type="checkbox"
            checked={indemnityConfirmed}
            disabled={busy}
            onChange={(event) => setIndemnityConfirmed(event.target.checked)}
          />
          <span>
            <strong>I confirm the trainee started Week 1 at {view.hostName}</strong> and that the ZIMDEF indemnity form covering this attachment is signed and in place.
          </span>
        </label>

        <button type="submit" className="oj-btn oj-btn-primary" disabled={busy || !indemnityConfirmed}>
          {busy ? <span className="oj-spinner" aria-hidden="true" /> : <CheckCircle2 size={17} aria-hidden="true" />}
          {busy ? "Confirming Week 1..." : "Confirm Week 1 & Activate Placement"}
        </button>
        <p className="oj-xs oj-muted">
          Acting as {view.supervisorName}. Your name, email, the confirmation time, and browser details are recorded in the append-only audit trail.
        </p>
      </form>
    </section>
  );
}
