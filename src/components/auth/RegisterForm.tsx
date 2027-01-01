"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { errorMessage, fieldErrorsFrom, postJson } from "@/components/ApiClient";

export interface ProgrammeOption {
  id: string;
  title: string;
  ojetDurationMonths: number;
}

export interface IntakeOption {
  id: string;
  label: string;
}

export function RegisterForm({
  programmes,
  intakes,
}: {
  programmes: ProgrammeOption[];
  intakes: IntakeOption[];
}) {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    regNumber: "",
    programId: programmes[0]?.id ?? "",
    intakeId: intakes[0]?.id ?? "",
    studyMode: "FULL_TIME",
    preferredCity: "",
    province: "Bulawayo",
    relocationScope: "PROVINCE",
    termsAccepted: false,
  });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const passwordStrength = useMemo(() => {
    const value = form.password;
    if (!value) return { label: "At Least 10 Characters", ok: false };
    const checks = [value.length >= 10, /[A-Z]/.test(value) || /[a-z]/.test(value), /\d/.test(value)];
    const passed = checks.filter(Boolean).length;
    if (passed === 3) return { label: "Strong Password", ok: true };
    if (passed === 2) return { label: "Fair Password · Add A Number Or Longer Phrase", ok: false };
    return { label: "Weak Password · Use 10+ Characters", ok: false };
  }, [form.password]);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!form.termsAccepted) {
      setFormError("You must accept the Terms, EULA, and Privacy Policy to register.");
      return;
    }
    setBusy(true);
    setFormError(null);
    setErrors({});
    try {
      const result = await postJson<{ next: string }>("/api/auth/register", form);
      window.location.assign(result.next || "/trainee");
    } catch (caught) {
      setFormError(errorMessage(caught));
      setErrors(fieldErrorsFrom(caught));
      setBusy(false);
    }
  };

  return (
    <div className="oj-auth-wrap">
      <div className="oj-auth-card oj-auth-card-wide">
        <div className="oj-auth-head">
          <span className="oj-eyebrow">Trainee Registration</span>
          <h1 style={{ marginTop: 8 }}>Create Your Smart OJET Account</h1>
          <p>Your placement countdown, applications, logbook, and examination booklet live in one ledger. It takes about two minutes.</p>
        </div>

        {formError ? (
          <div className="oj-alert oj-alert-danger" role="alert" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} aria-hidden="true" />
            <div className="oj-alert-body">
              <div className="oj-alert-title">We Could Not Create Your Account</div>
              <p>{formError}</p>
            </div>
          </div>
        ) : null}

        <form className="oj-form-grid" onSubmit={submit} noValidate>
          <div className="oj-field">
            <label className="oj-label" htmlFor="reg-full-name">Full Name <span className="oj-required" aria-hidden="true">*</span></label>
            <input
              id="reg-full-name"
              className={`oj-input${errors.fullName ? " oj-input-error" : ""}`}
              value={form.fullName}
              onChange={(event) => update("fullName", event.target.value)}
              autoComplete="name"
              placeholder="As it appears on your student record"
              required
              aria-invalid={Boolean(errors.fullName)}
            />
            {errors.fullName ? <p className="oj-error-text">{errors.fullName}</p> : null}
          </div>

          <div className="oj-field">
            <label className="oj-label" htmlFor="reg-number">Candidate No. <span className="oj-required" aria-hidden="true">*</span></label>
            <input
              id="reg-number"
              className={`oj-input oj-mono${errors.regNumber ? " oj-input-error" : ""}`}
              value={form.regNumber}
              onChange={(event) => update("regNumber", event.target.value)}
              placeholder="HEX/2027/001"
              required
              aria-invalid={Boolean(errors.regNumber)}
            />
            {errors.regNumber ? <p className="oj-error-text">{errors.regNumber}</p> : null}
          </div>

          <div className="oj-field">
            <label className="oj-label" htmlFor="reg-email">Email Address <span className="oj-required" aria-hidden="true">*</span></label>
            <input
              id="reg-email"
              type="email"
              className={`oj-input${errors.email ? " oj-input-error" : ""}`}
              value={form.email}
              onChange={(event) => update("email", event.target.value)}
              autoComplete="email"
              placeholder="name@student.ac.zw"
              required
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email ? <p className="oj-error-text">{errors.email}</p> : null}
          </div>

          <div className="oj-field">
            <label className="oj-label" htmlFor="reg-password">Password <span className="oj-required" aria-hidden="true">*</span></label>
            <input
              id="reg-password"
              type="password"
              className={`oj-input${errors.password ? " oj-input-error" : ""}`}
              value={form.password}
              onChange={(event) => update("password", event.target.value)}
              autoComplete="new-password"
              placeholder="At least 10 characters"
              required
              aria-invalid={Boolean(errors.password)}
            />
            {form.password ? (
              <p className={`oj-xs ${passwordStrength.ok ? "oj-char-ok" : "oj-muted"}`}>{passwordStrength.label}</p>
            ) : (
              <p className="oj-hint">Use a long phrase you do not reuse elsewhere.</p>
            )}
            {errors.password ? <p className="oj-error-text">{errors.password}</p> : null}
          </div>

          <div className="oj-field">
            <label className="oj-label" htmlFor="reg-programme">Programme <span className="oj-required" aria-hidden="true">*</span></label>
            <select
              id="reg-programme"
              className={`oj-select${errors.programId ? " oj-select-error" : ""}`}
              value={form.programId}
              onChange={(event) => update("programId", event.target.value)}
              required
            >
              <optgroup label="All Programmes">
                {programmes.map((programme) => (
                  <option key={programme.id} value={programme.id}>
                    {programme.title} ({programme.ojetDurationMonths} Months)
                  </option>
                ))}
              </optgroup>
            </select>
            {errors.programId ? <p className="oj-error-text">{errors.programId}</p> : null}
          </div>

          <div className="oj-field">
            <label className="oj-label" htmlFor="reg-intake">Intake <span className="oj-required" aria-hidden="true">*</span></label>
            <select
              id="reg-intake"
              className={`oj-select${errors.intakeId ? " oj-select-error" : ""}`}
              value={form.intakeId}
              onChange={(event) => update("intakeId", event.target.value)}
              required
            >
              {intakes.map((intake) => (
                <option key={intake.id} value={intake.id}>{intake.label}</option>
              ))}
            </select>
            {errors.intakeId ? <p className="oj-error-text">{errors.intakeId}</p> : null}
          </div>

          <div className="oj-field">
            <label className="oj-label" htmlFor="reg-city">Preferred City <span className="oj-required" aria-hidden="true">*</span></label>
            <input
              id="reg-city"
              className={`oj-input${errors.preferredCity ? " oj-input-error" : ""}`}
              value={form.preferredCity}
              onChange={(event) => update("preferredCity", event.target.value)}
              placeholder="Bulawayo"
              required
              aria-invalid={Boolean(errors.preferredCity)}
            />
            {errors.preferredCity ? <p className="oj-error-text">{errors.preferredCity}</p> : null}
          </div>

          <div className="oj-field">
            <label className="oj-label" htmlFor="reg-province">Province <span className="oj-required" aria-hidden="true">*</span></label>
            <input
              id="reg-province"
              className={`oj-input${errors.province ? " oj-input-error" : ""}`}
              value={form.province}
              onChange={(event) => update("province", event.target.value)}
              placeholder="Bulawayo"
              required
              aria-invalid={Boolean(errors.province)}
            />
            {errors.province ? <p className="oj-error-text">{errors.province}</p> : null}
          </div>

          <fieldset className="oj-col-span-2" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="oj-label" style={{ marginBottom: 8 }}>Study Mode <span className="oj-required" aria-hidden="true">*</span></legend>
            <div className="oj-radio-cards">
              {[
                { value: "FULL_TIME", title: "Full-Time", desc: "Full week at the host organisation" },
                { value: "PART_TIME", title: "Part-Time", desc: "Fixed days alongside classes" },
                { value: "BLOCK_RELEASE", title: "Block Release", desc: "Alternating college and industry blocks" },
              ].map((option) => (
                <label className="oj-radio-card" key={option.value}>
                  <input
                    type="radio"
                    name="studyMode"
                    value={option.value}
                    checked={form.studyMode === option.value}
                    onChange={() => update("studyMode", option.value)}
                  />
                  <span>
                    <span className="oj-radio-title" style={{ display: "block" }}>{option.title}</span>
                    <span className="oj-radio-desc">{option.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="oj-col-span-2" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="oj-label" style={{ marginBottom: 8 }}>Relocation Scope <span className="oj-required" aria-hidden="true">*</span></legend>
            <div className="oj-radio-cards">
              {[
                { value: "SAME_CITY", title: "Same City", desc: "Only placements in my preferred city" },
                { value: "PROVINCE", title: "My Province", desc: "Any verified branch in my province" },
                { value: "ANYWHERE", title: "Anywhere", desc: "Open to any province in Zimbabwe" },
              ].map((option) => (
                <label className="oj-radio-card" key={option.value}>
                  <input
                    type="radio"
                    name="relocationScope"
                    value={option.value}
                    checked={form.relocationScope === option.value}
                    onChange={() => update("relocationScope", option.value)}
                  />
                  <span>
                    <span className="oj-radio-title" style={{ display: "block" }}>{option.title}</span>
                    <span className="oj-radio-desc">{option.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="oj-col-span-2">
            <label className="oj-checkbox-row">
              <input
                type="checkbox"
                checked={form.termsAccepted}
                onChange={(event) => update("termsAccepted", event.target.checked)}
              />
              <span>
                I have read and accept the <Link href="/terms" target="_blank">Terms Of Service</Link>,{" "}
                <Link href="/eula" target="_blank">End User Licence Agreement</Link>, and{" "}
                <Link href="/privacy" target="_blank">Privacy Policy</Link>. I consent to my placement and logbook records being processed for HEXCO and ZIMDEF attachment administration.
              </span>
            </label>
            {errors.termsAccepted ? <p className="oj-error-text" style={{ marginTop: 4 }}>{errors.termsAccepted}</p> : null}
          </div>

          <div className="oj-col-span-2 oj-row-between">
            <p className="oj-small oj-secondary-ink">
              Already registered? <Link href="/login">Sign In</Link>
            </p>
            <button type="submit" className="oj-btn oj-btn-primary" disabled={busy}>
              {busy ? <span className="oj-spinner" aria-hidden="true" /> : null}
              {busy ? "Creating Account..." : "Create Trainee Account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
