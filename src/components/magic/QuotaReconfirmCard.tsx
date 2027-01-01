"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Building2, CheckCircle2, RefreshCw, Users } from "lucide-react";
import { errorMessage, postJson } from "@/components/ApiClient";
import { formatDate, formatDateTime } from "@/components/Format";

export interface QuotaMagicView {
  token: string;
  expiresAt: string;
  quotaId: string;
  supervisorName: string;
  hostName: string;
  branchCity: string;
  programTitle: string;
  programCode: string;
  totalSeats: number;
  confirmedSeats: number;
  openSeats: number;
  lastConfirmedAt: string;
  status: string;
}

interface QuotaResponse {
  ok: boolean;
  quotaId: string;
  hostName: string;
  totalSeats: number;
  confirmedSeats: number;
}

export function QuotaReconfirmCard({ view }: { view: QuotaMagicView }) {
  const [confirmed, setConfirmed] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QuotaResponse | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !confirmed) return;
    setBusy(true);
    setError(null);
    try {
      const response = await postJson<QuotaResponse>(`/api/magic/${view.token}/quota`, {
        confirmed: true,
        ...(note.trim() ? { note: note.trim() } : {}),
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
      <section className="oj-magic-card" aria-labelledby="quota-done-heading">
        <div className="oj-row" style={{ gap: 10, marginBottom: 12 }}>
          <span className="oj-empty-icon" style={{ margin: 0, background: "var(--color-success-soft)", color: "var(--color-success)" }} aria-hidden="true">
            <CheckCircle2 size={24} />
          </span>
          <div>
            <span className="oj-eyebrow" style={{ color: "var(--color-success)" }}>Quota Reconfirmed</span>
            <h1 id="quota-done-heading" style={{ fontSize: "clamp(22px, 3vw, 28px)", marginTop: 4 }}>Seats Are Back In The Active Matching Pool</h1>
          </div>
        </div>
        <p className="oj-secondary-ink">
          Thank you, {view.supervisorName}. {result.hostName} · {view.branchCity} has been reconfirmed for {result.totalSeats} seat{result.totalSeats === 1 ? "" : "s"} with {result.confirmedSeats} already filled. Your quota is now fresh for the next 21 days.
        </p>
        <div className="oj-alert oj-alert-success" role="status" style={{ marginTop: 16 }}>
          <RefreshCw size={18} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Reconfirmed Just Now</div>
            <p>
              Open seats: <strong>{Math.max(0, result.totalSeats - result.confirmedSeats)}</strong>. This link was single-use and has now been consumed. You will receive a new link when the next reconfirmation is due.
            </p>
          </div>
        </div>
        <p className="oj-xs oj-muted" style={{ marginTop: 16 }}>
          Approved by {view.supervisorName} · Recorded {formatDateTime(new Date())} UTC in the append-only audit trail.
        </p>
      </section>
    );
  }

  return (
    <section className="oj-magic-card" aria-labelledby="quota-heading">
      <div className="oj-row" style={{ gap: 10, marginBottom: 10 }}>
        <span className="oj-empty-icon" style={{ margin: 0, background: "var(--color-primary-soft)", color: "var(--color-primary)" }} aria-hidden="true">
          <Users size={24} />
        </span>
        <div>
          <span className="oj-eyebrow">Host Supervisor Action · Quota Reconfirmation</span>
          <h1 id="quota-heading" style={{ fontSize: "clamp(22px, 3vw, 28px)", marginTop: 4 }}>Reconfirm Your Cohort Seats</h1>
        </div>
      </div>
      <p className="oj-secondary-ink">
        Hosts confirm 2–3 trainee seats to appear in trainee matching. Quotas that are not reconfirmed within 21 days are hidden from new applications. This link expires on{" "}
        <span className="oj-mono">{formatDateTime(view.expiresAt)}</span> UTC and can be used once.
      </p>

      {error ? (
        <div className="oj-alert oj-alert-danger" role="alert" style={{ marginTop: 16 }}>
          <AlertCircle size={18} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Reconfirmation Not Recorded</div>
            <p>{error}</p>
          </div>
        </div>
      ) : null}

      <div className="oj-card oj-card-pad" style={{ marginTop: 16, background: "var(--color-surface-muted)" }}>
        <div className="oj-row" style={{ gap: 6, marginBottom: 12 }}>
          <Building2 size={16} aria-hidden="true" className="oj-muted" />
          <strong>{view.hostName}</strong> · {view.branchCity}
        </div>
        <dl className="oj-dl">
          <dt>Programme</dt>
          <dd>{view.programTitle}</dd>
          <dt>Supervisor On Record</dt>
          <dd>{view.supervisorName}</dd>
          <dt>Total Seats</dt>
          <dd className="oj-mono">{view.totalSeats}</dd>
          <dt>Already Confirmed Trainees</dt>
          <dd className="oj-mono">{view.confirmedSeats}</dd>
          <dt>Open Seats</dt>
          <dd><strong className="oj-mono">{view.openSeats}</strong></dd>
          <dt>Last Reconfirmed</dt>
          <dd>{formatDate(view.lastConfirmedAt)}</dd>
          <dt>Current Status</dt>
          <dd>{view.status === "OPEN" ? "Open For Matching" : view.status === "FULL" ? "Full" : "Paused"}</dd>
        </dl>
      </div>

      <form className="oj-stack" style={{ marginTop: 16 }} onSubmit={submit} noValidate>
        <div className="oj-field">
          <label className="oj-label" htmlFor="quota-note">Note For The Coordinator (Optional)</label>
          <textarea
            id="quota-note"
            className="oj-textarea"
            rows={2}
            value={note}
            maxLength={500}
            disabled={busy}
            onChange={(event) => setNote(event.target.value)}
            placeholder="e.g. Seats confirmed for the next intake; supervisor changed to T. Ncube."
          />
        </div>
        <label className="oj-checkbox-row">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={busy}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          <span>
            I confirm that <strong>{view.totalSeats} seat{view.totalSeats === 1 ? "" : "s"}</strong> ({view.openSeats} still open) remain accurate for {view.programTitle} at {view.hostName}, {view.branchCity}, and that the assigned supervisor is still {view.supervisorName}.
          </span>
        </label>
        <button type="submit" className="oj-btn oj-btn-primary" disabled={busy || !confirmed}>
          {busy ? <span className="oj-spinner" aria-hidden="true" /> : <RefreshCw size={16} aria-hidden="true" />}
          {busy ? "Reconfirming..." : "Reconfirm Seat Counts"}
        </button>
        <p className="oj-xs oj-muted">
          Reconfirming refreshes the quota freshness date. It does not change seat totals or fill open seats; contact the OJET coordinator if your seat numbers changed.
        </p>
      </form>
    </section>
  );
}
