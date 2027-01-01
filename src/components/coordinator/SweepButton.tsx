"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import { errorMessage, postJson } from "@/components/ApiClient";

interface SweepResponse {
  ok: boolean;
  expiredApplications: number;
  resumedCountdowns: number;
}

export function SweepButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SweepResponse | null>(null);

  const run = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await postJson<SweepResponse>("/api/coordinator/sweep");
      setResult(response);
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="oj-stack-sm" style={{ gap: 8, alignItems: "flex-end" }}>
      <button type="button" className="oj-btn oj-btn-secondary oj-btn-sm" onClick={() => void run()} disabled={busy}>
        {busy ? <span className="oj-spinner" aria-hidden="true" /> : <RefreshCw size={15} aria-hidden="true" />}
        {busy ? "Sweeping Expiry Timers..." : "Run Expiry Sweep"}
      </button>
      {result ? (
        <div className="oj-row oj-xs" role="status" style={{ gap: 6 }}>
          <CheckCircle2 size={14} aria-hidden="true" style={{ color: "var(--color-success)" }} />
          <span>
            {result.expiredApplications} application{result.expiredApplications === 1 ? "" : "s"} expired ·{" "}
            {result.resumedCountdowns} paused countdown{result.resumedCountdowns === 1 ? "" : "s"} resumed
          </span>
        </div>
      ) : null}
      {error ? (
        <div className="oj-row oj-xs" role="alert" style={{ gap: 6, color: "var(--color-danger)" }}>
          <AlertCircle size={14} aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
