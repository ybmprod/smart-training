"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { errorMessage, postJson } from "@/components/ApiClient";

export function ConsentForm({ termsVersion, fullName }: { termsVersion: string; fullName: string }) {
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!accepted || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await postJson<{ next: string }>("/api/auth/consent", { termsAccepted: true });
      window.location.assign(result.next || "/");
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  };

  return (
    <div className="oj-auth-wrap">
      <div className="oj-auth-card">
        <div className="oj-auth-head">
          <span className="oj-eyebrow">Legal Consent Required</span>
          <h1 style={{ marginTop: 8 }}>Review The Updated Terms</h1>
          <p>
            Welcome, {fullName}. Before entering your portal, please accept the current legal terms (version{" "}
            <span className="oj-mono">{termsVersion}</span>).
          </p>
        </div>

        {error ? (
          <div className="oj-alert oj-alert-danger" role="alert" style={{ marginBottom: 16 }}>
            <ShieldCheck size={18} aria-hidden="true" />
            <div className="oj-alert-body">
              <div className="oj-alert-title">Consent Not Saved</div>
              <p>{error}</p>
            </div>
          </div>
        ) : null}

        <div className="oj-alert oj-alert-info" style={{ marginBottom: 18 }}>
          <ShieldCheck size={18} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">What You Are Accepting</div>
            <p>
              The Terms Of Service, End User Licence Agreement, and Privacy Policy. In short: we store your placement and weekly logbook records to run the OJET attachment process, never sell your data, and only share records with authorised polytechnic, HEXCO, and ZIMDEF staff.
            </p>
          </div>
        </div>

        <div className="oj-stack-sm">
          <a href="/terms" target="_blank" rel="noreferrer">Open Terms Of Service</a>
          <a href="/eula" target="_blank" rel="noreferrer">Open End User Licence Agreement</a>
          <a href="/privacy" target="_blank" rel="noreferrer">Open Privacy Policy</a>
        </div>

        <hr className="oj-divider" style={{ margin: "18px 0" }} />

        <label className="oj-checkbox-row">
          <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
          <span>I accept the current Terms, EULA, and Privacy Policy for this and future sign-ins until the terms version changes.</span>
        </label>

        <button type="button" className="oj-btn oj-btn-primary oj-btn-block" style={{ marginTop: 18 }} disabled={!accepted || busy} onClick={submit}>
          {busy ? <span className="oj-spinner" aria-hidden="true" /> : null}
          {busy ? "Saving Consent..." : "Accept And Continue"}
        </button>
      </div>
    </div>
  );
}
