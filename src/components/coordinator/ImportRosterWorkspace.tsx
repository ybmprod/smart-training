"use client";

import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  KeyRound,
  Upload,
} from "lucide-react";
import { ApiRequestError, errorMessage, postJson } from "@/components/ApiClient";

interface ImportedCredential {
  fullName: string;
  email: string;
  regNumber: string;
  temporaryPassword: string;
}

interface ImportResponse {
  ok: boolean;
  importedCount: number;
  credentials: ImportedCredential[];
}

interface RowError {
  line: number;
  field: string;
  message: string;
}

const TEMPLATE_HEADER = "reg_number,full_name,email,program_code,study_mode,preferred_city,province,relocation_scope,intake_label";

function parseRowErrors(caught: unknown): RowError[] {
  if (!(caught instanceof ApiRequestError) || !Array.isArray(caught.details)) return [];
  return caught.details
    .filter(
      (item): item is RowError =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as RowError).line === "number" &&
        typeof (item as RowError).field === "string" &&
        typeof (item as RowError).message === "string"
    )
    .map((item) => ({ line: item.line, field: item.field, message: item.message }));
}

export function ImportRosterWorkspace({
  programs,
  intakes,
}: {
  programs: { hexcoCode: string; title: string }[];
  intakes: { label: string; status: string }[];
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [csvText, setCsvText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<RowError[]>([]);
  const [result, setResult] = useState<ImportResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  const template = useMemo(() => {
    const programCode = programs[0]?.hexcoCode ?? "ND-EEE";
    const intakeLabel = intakes.find((intake) => intake.status !== "CLOSED")?.label ?? "2027 Intake 1";
    return [
      TEMPLATE_HEADER,
      `HEX/2027/001,Nolwazi Ndlovu,nolwazi.ndlovu@example.test,${programCode},FULL_TIME,Bulawayo,Bulawayo,PROVINCE,${intakeLabel}`,
    ].join("\n");
  }, [intakes, programs]);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 500_000) {
      setError("CSV file is larger than 500 KB. Split the roster and import in smaller batches.");
      event.target.value = "";
      return;
    }
    setError(null);
    setRowErrors([]);
    try {
      const text = await file.text();
      setCsvText(text);
      setFileName(file.name);
      setResult(null);
    } catch {
      setError("Could not read that file. Make sure it is a plain UTF-8 CSV file.");
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setRowErrors([]);
    setResult(null);
    if (!csvText.trim()) {
      setError("Paste CSV content or choose a CSV file first.");
      return;
    }
    setBusy(true);
    try {
      const response = await postJson<ImportResponse>("/api/coordinator/import-csv", { csvText });
      setResult(response);
      setCsvText("");
      setFileName(null);
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setRowErrors(parseRowErrors(caught));
    } finally {
      setBusy(false);
    }
  };

  const copyCredentials = async () => {
    if (!result || result.credentials.length === 0) return;
    const text = result.credentials
      .map((entry) => [entry.fullName, entry.email, entry.regNumber, entry.temporaryPassword].join("\t"))
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Clipboard access was blocked. Select the credential table and copy it manually.");
    }
  };

  return (
    <div className="oj-stack-lg">
      {result ? (
        <section className="oj-card oj-card-pad" aria-labelledby="import-result-heading">
          <div className="oj-row" style={{ gap: 10, alignItems: "flex-start" }}>
            <span
              className="oj-empty-icon"
              style={{ margin: 0, background: "var(--color-success-soft)", color: "var(--color-success)" }}
              aria-hidden="true"
            >
              <CheckCircle2 size={22} />
            </span>
            <div className="oj-grow">
              <h2 className="oj-section-title" id="import-result-heading">
                Imported {result.importedCount} Trainee{result.importedCount === 1 ? "" : "s"}
              </h2>
              <p className="oj-secondary-ink oj-small" style={{ marginTop: 4 }}>
                Accounts were created inside one transaction and an intake-import snapshot was appended to the audit
                trail. Trainees must accept the current legal terms on first sign-in.
              </p>
            </div>
          </div>

          {result.credentials.length > 0 ? (
            <>
              <div className="oj-alert oj-alert-warning" style={{ marginTop: 16 }} role="note">
                <KeyRound size={20} aria-hidden="true" />
                <div className="oj-alert-body">
                  <div className="oj-alert-title">Local Pilot Mode · One-Time Temporary Passwords</div>
                  <p>
                    These temporary passwords are shown only in this response and are never logged or stored in plain
                    text. Hand each one to its trainee securely; they cannot be retrieved again.
                  </p>
                </div>
              </div>
              <div className="oj-row" style={{ marginTop: 12 }}>
                <button type="button" className="oj-btn oj-btn-secondary oj-btn-sm" onClick={() => void copyCredentials()}>
                  <ClipboardCopy size={15} aria-hidden="true" /> {copied ? "Copied All" : "Copy All Credentials"}
                </button>
                <span className="oj-xs oj-muted">Tab-separated: Name, Email, Candidate No., Temporary Password.</span>
              </div>
              <div className="oj-table-wrap" style={{ marginTop: 12 }}>
                <table className="oj-table">
                  <thead>
                    <tr>
                      <th scope="col">Trainee</th>
                      <th scope="col">Email</th>
                      <th scope="col">Candidate No.</th>
                      <th scope="col">Temporary Password</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.credentials.map((entry) => (
                      <tr key={entry.email}>
                        <td data-label="Trainee">{entry.fullName}</td>
                        <td data-label="Email" className="oj-mono">{entry.email}</td>
                        <td data-label="Candidate No." className="oj-mono">{entry.regNumber}</td>
                        <td data-label="Temporary Password" className="oj-mono">{entry.temporaryPassword}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="oj-small oj-muted" style={{ marginTop: 12 }}>
              Local Pilot Mode is off, so temporary passwords are not returned in the API response. Configure your email
              delivery workflow before live rollout.
            </p>
          )}
        </section>
      ) : null}

      <section className="oj-card" aria-labelledby="import-form-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="import-form-heading">
              Intake Roster CSV
            </h2>
            <p className="oj-section-subtitle">
              Up to 500 trainee rows per import. Every row is validated before anything is written.
            </p>
          </div>
          <span className="oj-badge oj-badge-neutral">
            <FileSpreadsheet size={13} aria-hidden="true" /> 9 Required Columns
          </span>
        </div>
        <div className="oj-card-body">
          <form className="oj-stack" onSubmit={submit} noValidate>
            {error ? (
              <div className="oj-alert oj-alert-danger" role="alert">
                <AlertCircle size={20} aria-hidden="true" />
                <div className="oj-alert-body">
                  <div className="oj-alert-title">Import Not Completed</div>
                  <p>{error}</p>
                </div>
              </div>
            ) : null}

            {rowErrors.length > 0 ? (
              <div className="oj-card oj-card-pad" style={{ background: "var(--color-danger-soft)" }}>
                <div className="oj-small" style={{ fontWeight: 650, marginBottom: 8 }}>
                  {rowErrors.length} Validation Error{rowErrors.length === 1 ? "" : "s"} · Nothing Was Imported
                </div>
                <div className="oj-table-wrap">
                  <table className="oj-table">
                    <thead>
                      <tr>
                        <th scope="col">Line</th>
                        <th scope="col">Column</th>
                        <th scope="col">Problem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rowErrors.map((rowError, index) => (
                        <tr key={`${rowError.line}-${rowError.field}-${index}`}>
                          <td data-label="Line" className="oj-mono">{rowError.line}</td>
                          <td data-label="Column" className="oj-mono">{rowError.field}</td>
                          <td data-label="Problem">{rowError.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            <div className="oj-field">
              <div className="oj-row-between" style={{ alignItems: "flex-end" }}>
                <label className="oj-label" htmlFor="roster-csv">
                  CSV Content <span className="oj-required" aria-hidden="true">*</span>
                </label>
                <div className="oj-row" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="oj-btn oj-btn-secondary oj-btn-sm"
                    disabled={busy}
                    onClick={() => {
                      setCsvText(template);
                      setFileName(null);
                      setError(null);
                      setRowErrors([]);
                      setResult(null);
                    }}
                  >
                    <Download size={14} aria-hidden="true" /> Load Sample Template
                  </button>
                  <a
                    className="oj-btn oj-btn-secondary oj-btn-sm"
                    href={`data:text/csv;charset=utf-8,${encodeURIComponent(`${template}\n`)}`}
                    download="Smart-OJET-Intake-Roster-Template.csv"
                  >
                    Download Template
                  </a>
                </div>
              </div>
              <textarea
                id="roster-csv"
                className="oj-textarea oj-mono"
                rows={9}
                spellCheck={false}
                value={csvText}
                disabled={busy}
                onChange={(event) => {
                  setCsvText(event.target.value);
                  setFileName(null);
                }}
                placeholder={template}
              />
              <p className="oj-hint">
                Header row required in any column order. Allowed study modes: FULL_TIME, PART_TIME, BLOCK_RELEASE.
                Allowed relocation scopes: SAME_CITY, PROVINCE, ANYWHERE.
              </p>
            </div>

            <div className="oj-field">
              <label className="oj-label" htmlFor="roster-file">
                Or Choose A CSV File
              </label>
              <input
                ref={fileRef}
                id="roster-file"
                type="file"
                accept=".csv,text/csv"
                className="oj-file-input"
                disabled={busy}
                onChange={(event) => void handleFile(event)}
              />
              <p className="oj-hint">
                {fileName ? `Loaded ${fileName}. You can edit the content above before importing.` : "The file content loads into the editor above so you can review it first. Maximum 500 KB."}
              </p>
            </div>

            <div className="oj-card oj-card-pad" style={{ background: "var(--color-surface-muted)" }}>
              <div className="oj-small oj-strong" style={{ marginBottom: 6 }}>Accepted Reference Values</div>
              <div className="oj-form-grid">
                <div>
                  <div className="oj-xs oj-muted oj-strong" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Programme Codes</div>
                  <div className="oj-row" style={{ gap: 6, marginTop: 6 }}>
                    {programs.length === 0 ? (
                      <span className="oj-xs oj-muted">No programmes configured.</span>
                    ) : (
                      programs.map((program) => (
                        <span key={program.hexcoCode} className="oj-badge oj-badge-neutral oj-mono" title={program.title}>
                          {program.hexcoCode}
                        </span>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <div className="oj-xs oj-muted oj-strong" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Intake Labels</div>
                  <div className="oj-row" style={{ gap: 6, marginTop: 6 }}>
                    {intakes.length === 0 ? (
                      <span className="oj-xs oj-muted">No intakes configured.</span>
                    ) : (
                      intakes.map((intake) => (
                        <span
                          key={intake.label}
                          className={`oj-badge oj-badge-${intake.status === "CLOSED" ? "danger" : "success"}`}
                        >
                          {intake.label}{intake.status === "CLOSED" ? " · Closed" : ""}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="oj-row">
              <button type="submit" className="oj-btn oj-btn-primary" disabled={busy || !csvText.trim()}>
                {busy ? <span className="oj-spinner" aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />}
                {busy ? "Validating & Importing..." : "Validate & Import Roster"}
              </button>
              <span className="oj-xs oj-muted">All rows validate together. If any row fails, no account is created.</span>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
