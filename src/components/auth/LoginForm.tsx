"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, LockKeyhole, Mail } from "lucide-react";
import { errorMessage, fieldErrorsFrom, postJson } from "@/components/ApiClient";

interface PilotAccount {
  role: string;
  name: string;
  email: string;
}

export function LoginForm({ pilotAccounts = [] }: { pilotAccounts?: PilotAccount[] }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFormError(null);
    setErrors({});
    try {
      const result = await postJson<{ next: string }>("/api/auth/login", { email, password });
      window.location.assign(result.next || "/trainee");
    } catch (caught) {
      setFormError(errorMessage(caught));
      setErrors(fieldErrorsFrom(caught));
      setBusy(false);
    }
  };

  const fillPilotAccount = (accountEmail: string) => {
    setEmail(accountEmail);
    setPassword("PilotLedger#2026");
    setFormError(null);
  };

  return (
    <div className="oj-auth-wrap">
      <div className="oj-auth-card">
        <div className="oj-auth-head">
          <span className="oj-eyebrow">Welcome Back</span>
          <h1 style={{ marginTop: 8 }}>Sign In To Smart OJET</h1>
          <p>Trainees, coordinators, and board administrators use the same secure sign-in. Supervisors use magic links and never need a password.</p>
        </div>

        {formError ? (
          <div className="oj-alert oj-alert-danger" role="alert" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} aria-hidden="true" />
            <div className="oj-alert-body">
              <div className="oj-alert-title">Sign-In Failed</div>
              <p>{formError}</p>
            </div>
          </div>
        ) : null}

        <form className="oj-stack" onSubmit={submit} noValidate>
          <div className="oj-field">
            <label className="oj-label" htmlFor="login-email">Email Address <span className="oj-required" aria-hidden="true">*</span></label>
            <div className="oj-input-wrap">
              <input
                id="login-email"
                type="email"
                className={`oj-input${errors.email ? " oj-input-error" : ""}`}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                placeholder="name@polytechnic.ac.zw"
                required
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "login-email-error" : undefined}
                style={{ paddingLeft: 38 }}
              />
              <span className="oj-input-state" style={{ left: 12, right: "auto" }} aria-hidden="true"><Mail size={16} /></span>
            </div>
            {errors.email ? <p className="oj-error-text" id="login-email-error">{errors.email}</p> : null}
          </div>

          <div className="oj-field">
            <label className="oj-label" htmlFor="login-password">Password <span className="oj-required" aria-hidden="true">*</span></label>
            <div className="oj-input-wrap">
              <input
                id="login-password"
                type="password"
                className={`oj-input${errors.password ? " oj-input-error" : ""}`}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="Enter your password"
                required
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "login-password-error" : undefined}
                style={{ paddingLeft: 38 }}
              />
              <span className="oj-input-state" style={{ left: 12, right: "auto" }} aria-hidden="true"><LockKeyhole size={16} /></span>
            </div>
            {errors.password ? <p className="oj-error-text" id="login-password-error">{errors.password}</p> : null}
          </div>

          <button type="submit" className="oj-btn oj-btn-primary oj-btn-block" disabled={busy}>
            {busy ? <span className="oj-spinner" aria-hidden="true" /> : null}
            {busy ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <p className="oj-small oj-secondary-ink" style={{ marginTop: 18, textAlign: "center" }}>
          New trainee? <Link href="/register">Create A Trainee Account</Link>
        </p>

        {pilotAccounts.length > 0 ? (
          <div className="oj-card oj-card-pad" style={{ marginTop: 22, background: "var(--color-surface-muted)" }}>
            <div className="oj-eyebrow">Local Pilot Accounts</div>
            <p className="oj-xs oj-muted" style={{ marginTop: 4 }}>
              Shown only while Local Pilot Mode is enabled. Password for every seeded account: <span className="oj-mono">PilotLedger#2026</span>.
            </p>
            <div className="oj-stack-sm" style={{ marginTop: 12 }}>
              {pilotAccounts.map((account) => (
                <div key={account.email} className="oj-row-between" style={{ gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="oj-small oj-strong">{account.name} <span className="oj-badge oj-badge-neutral">{account.role}</span></div>
                    <div className="oj-xs oj-muted oj-break">{account.email}</div>
                  </div>
                  <button type="button" className="oj-btn oj-btn-secondary oj-btn-sm" onClick={() => fillPilotAccount(account.email)}>
                    Use
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
