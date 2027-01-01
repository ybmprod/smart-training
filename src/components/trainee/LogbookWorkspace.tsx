"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  FileText,
  Info,
  Lock,
  Paperclip,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { MagicLinkNotice } from "@/components/MagicLinkNotice";
import { UploadButton } from "@/components/UploadButton";
import { errorMessage, fieldErrorsFrom, postJson } from "@/components/ApiClient";
import {
  formatDate,
  formatDateTime,
  humanizeEnum,
  shortHash,
  weeklyLogStateTone,
} from "@/components/Format";

export interface LogEntry {
  id: string;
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
  updatedAt: string;
}

type WorkStatusValue = "WORKED" | "APPROVED_LEAVE" | "SICK" | "HOST_DOWNTIME";

interface LogFormState {
  workStatus: WorkStatusValue;
  daysAttended: number;
  moduleTags: string[];
  summary: string;
  toolsUsed: string;
  lessonLearned: string;
  evidenceUrls: string[];
}

interface SaveResponse {
  ok: boolean;
  submitted: boolean;
  log: { id: string; weekNumber: number; state: string; workStatus: string };
  magicLinkPreview: string | null;
  linkExpiresAt: string | null;
  emailDelivered: boolean;
}

const EDITABLE_STATES = new Set(["DRAFT", "CHANGES_REQUESTED"]);
const WORK_STATUS_OPTIONS: { value: WorkStatusValue; title: string; desc: string }[] = [
  { value: "WORKED", title: "Worked", desc: "I attended the host and completed tasks" },
  { value: "APPROVED_LEAVE", title: "Approved Leave", desc: "Approved absence away from the host" },
  { value: "SICK", title: "Sick", desc: "Absent due to illness" },
  { value: "HOST_DOWNTIME", title: "Host Downtime", desc: "Host closed or had no work for me" },
];

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
}

function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

function emptyForm(): LogFormState {
  return {
    workStatus: "WORKED",
    daysAttended: 5,
    moduleTags: [],
    summary: "",
    toolsUsed: "",
    lessonLearned: "",
    evidenceUrls: [],
  };
}

function formFromEntry(entry: LogEntry): LogFormState {
  return {
    workStatus: entry.workStatus as WorkStatusValue,
    daysAttended: entry.daysAttended,
    moduleTags: [...entry.moduleTags],
    summary: entry.summary,
    toolsUsed: entry.toolsUsed,
    lessonLearned: entry.lessonLearned,
    evidenceUrls: [...entry.evidenceUrls],
  };
}

function stateDoorLabel(entry: LogEntry | undefined, week: number, editable: boolean): string {
  void week;
  if (!entry) return "New Draft";
  if (entry.state === "DRAFT") return "Draft";
  if (entry.state === "CHANGES_REQUESTED") return "Changes Requested";
  if (entry.state === "SUBMITTED") return "Submitted";
  if (entry.state === "APPROVED") return "Approved & Locked";
  if (entry.state === "MISSED") return "Missed";
  return editable ? humanizeEnum(entry.state) : humanizeEnum(entry.state);
}

export function LogbookWorkspace({
  placement,
  modules,
  logs,
  currentWeek,
  requiredWeeks,
}: {
  placement: { hostName: string; supervisorName: string; supervisorEmail: string; startDate: string } | null;
  modules: string[];
  logs: LogEntry[];
  currentWeek: number;
  requiredWeeks: number;
}) {
  const router = useRouter();
  const [entries, setEntries] = useState<LogEntry[]>(logs);
  const [weekNumber, setWeekNumber] = useState(currentWeek);
  const [form, setForm] = useState<LogFormState>(() => {
    const existing = logs.find((entry) => entry.weekNumber === currentWeek);
    return existing ? formFromEntry(existing) : emptyForm();
  });
  const [busyAction, setBusyAction] = useState<"DRAFT" | "SUBMIT" | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [issuedLink, setIssuedLink] = useState<{
    link: string;
    expiresAt: string | null;
    emailDelivered: boolean;
  } | null>(null);

  const selectedEntry = entries.find((entry) => entry.weekNumber === weekNumber);
  const editable = !selectedEntry || EDITABLE_STATES.has(selectedEntry.state);
  const placementActive = Boolean(placement);
  const approvedCount = entries.filter((entry) => entry.state === "APPROVED").length;
  const submittedCount = entries.filter((entry) => entry.state === "SUBMITTED").length;
  const changesCount = entries.filter((entry) => entry.state === "CHANGES_REQUESTED").length;
  const progressPercent = Math.min(100, Math.round((approvedCount / requiredWeeks) * 100));

  const highestOpen = Math.min(requiredWeeks, Math.max(currentWeek, 1));
  const openWeeks = new Set<number>();
  for (let week = 1; week <= highestOpen; week += 1) openWeeks.add(week);
  for (const entry of entries) openWeeks.add(entry.weekNumber);
  const weekOptions = [...openWeeks].sort((a, b) => b - a);

  const computeWindow = () => {
    if (selectedEntry) return { startDate: selectedEntry.startDate, endDate: selectedEntry.endDate };
    if (!placement) return null;
    const start = new Date(placement.startDate);
    const weekStart = new Date(start.getTime() + (weekNumber - 1) * 7 * 86_400_000);
    const weekEnd = new Date(weekStart.getTime() + 6 * 86_400_000);
    return { startDate: weekStart.toISOString(), endDate: weekEnd.toISOString() };
  };
  const selectedWindow = computeWindow();

  const summaryWords = countWords(form.summary);
  const isWorked = form.workStatus === "WORKED";
  const summaryInRange = isWorked ? summaryWords >= 80 && summaryWords <= 200 : form.summary.trim().length >= 5;
  const canSend = placementActive && editable && !busyAction;

  const selectWeek = (nextWeek: number) => {
    setWeekNumber(nextWeek);
    const entry = entries.find((item) => item.weekNumber === nextWeek);
    setForm(entry ? formFromEntry(entry) : emptyForm());
    setSuccess(null);
    setError(null);
    setFieldErrors({});
  };

  const updateForm = <K extends keyof LogFormState>(key: K, value: LogFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleModule = (moduleName: string) => {
    setForm((current) => {
      if (current.moduleTags.includes(moduleName)) {
        return { ...current, moduleTags: current.moduleTags.filter((tag) => tag !== moduleName) };
      }
      if (current.moduleTags.length >= 3) return current;
      return { ...current, moduleTags: [...current.moduleTags, moduleName] };
    });
  };

  const clientValidate = (): string | null => {
    if (isWorked) {
      if (form.moduleTags.length < 1 || form.moduleTags.length > 3) {
        return "Select 1–3 HEXCO syllabus modules covered this week.";
      }
      if (summaryWords < 80 || summaryWords > 200) {
        return `Work summary must be 80–200 words (currently ${summaryWords}).`;
      }
      if (!form.toolsUsed.trim()) return "List the tools or equipment used this week.";
    } else {
      if (form.summary.trim().length < 5) return "Provide a brief reason for the non-working week.";
    }
    if (form.daysAttended < 0 || form.daysAttended > 5) return "Attended days must be between 0 and 5.";
    if (form.evidenceUrls.length > 2) return "Attach at most 2 evidence files.";
    return null;
  };

  const save = async (submit: boolean) => {
    if (busyAction) return;
    setSuccess(null);
    setError(null);
    setFieldErrors({});

    const validationError = clientValidate();
    if (validationError) {
      setError(validationError);
      return;
    }

    const normalized = {
      workStatus: form.workStatus,
      daysAttended: isWorked ? form.daysAttended : 0,
      moduleTags: isWorked ? form.moduleTags : [],
      summary: form.summary.trim(),
      toolsUsed: isWorked ? form.toolsUsed.trim() : "Not Applicable",
      lessonLearned: isWorked ? form.lessonLearned.trim() : "",
      evidenceUrls: form.evidenceUrls,
    };

    setBusyAction(submit ? "SUBMIT" : "DRAFT");
    try {
      const response = await postJson<SaveResponse>("/api/trainee/logs", {
        weekNumber,
        ...normalized,
        submit,
      });
      setEntries((current) => {
        const nextEntry: LogEntry = {
          id: response.log.id,
          weekNumber: response.log.weekNumber,
          startDate: selectedEntry?.startDate ?? selectedWindow?.startDate ?? new Date().toISOString(),
          endDate: selectedEntry?.endDate ?? selectedWindow?.endDate ?? new Date().toISOString(),
          workStatus: normalized.workStatus,
          daysAttended: normalized.daysAttended,
          moduleTags: normalized.moduleTags,
          summary: normalized.summary,
          toolsUsed: normalized.toolsUsed,
          lessonLearned: normalized.lessonLearned,
          evidenceUrls: normalized.evidenceUrls,
          state: response.log.state,
          supervisorComment: submit ? null : selectedEntry?.supervisorComment ?? null,
          approvedAt: null,
          approvedByName: null,
          approvedHash: null,
          updatedAt: new Date().toISOString(),
        };
        const exists = current.some((entry) => entry.weekNumber === response.log.weekNumber);
        return exists
          ? current.map((entry) => (entry.weekNumber === response.log.weekNumber ? { ...entry, ...nextEntry } : entry))
          : [...current, nextEntry];
      });
      setSuccess(
        submit
          ? `Week ${weekNumber} submitted for supervisor review. The entry is now locked until your supervisor approves it or requests changes.`
          : `Week ${weekNumber} draft saved. You can return to it any time before submitting.`
      );
      if (submit) {
        setIssuedLink({
          link: response.magicLinkPreview ?? "",
          expiresAt: response.linkExpiresAt,
          emailDelivered: response.emailDelivered,
        });
      } else {
        setIssuedLink(null);
      }
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setFieldErrors(fieldErrorsFrom(caught));
    } finally {
      setBusyAction(null);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void save(true);
  };

  return (
    <div className="oj-stack-xl">
      {!placementActive ? (
        <div className="oj-alert oj-alert-warning" role="status">
          <Lock size={20} aria-hidden="true" />
          <div className="oj-alert-body oj-row-between">
            <div>
              <div className="oj-alert-title">Weekly Logging Is Locked</div>
              <p>Weekly logbook entries unlock once your supervisor confirms Week 1 and your placement becomes Active.</p>
            </div>
            <Link href="/trainee/placement" className="oj-btn oj-btn-secondary oj-btn-sm">Go To Placement</Link>
          </div>
        </div>
      ) : null}

      <section className="oj-card oj-card-pad" aria-label="Logbook Progress">
        <div className="oj-row-between" style={{ alignItems: "flex-start" }}>
          <div>
            <div className="oj-row" style={{ gap: 10 }}>
              <span className="oj-eyebrow">Weekly Logbook</span>
              <span className="oj-badge oj-badge-primary">Week {currentWeek} Of {requiredWeeks}</span>
              {placement ? <span className="oj-badge oj-badge-neutral">{placement.hostName}</span> : null}
            </div>
            <p className="oj-secondary-ink oj-small" style={{ marginTop: 8, maxWidth: "70ch" }}>
              {placement
                ? `Supervisor ${placement.supervisorName} reviews submitted weeks through a batch magic link. Approved weeks are SHA-256 hashed, signed, and locked for your examination booklet.`
                : "Your supervisor reviews submitted weeks through a batch magic link. Approved weeks are hashed and locked for your examination booklet."}
            </p>
          </div>
          <div className="oj-row" style={{ gap: 8 }}>
            <span className="oj-badge oj-badge-success">{approvedCount} Approved</span>
            <span className="oj-badge oj-badge-info">{submittedCount} Awaiting Review</span>
            {changesCount > 0 ? <span className="oj-badge oj-badge-warning">{changesCount} Changes Requested</span> : null}
          </div>
        </div>
        <div className="oj-row" style={{ marginTop: 16, gap: 12 }}>
          <div className="oj-progress oj-grow" role="progressbar" aria-valuemin={0} aria-valuemax={requiredWeeks} aria-valuenow={approvedCount} aria-label="Approved Weeks Progress">
            <div className="oj-progress-bar" style={{ width: `${progressPercent}%` }} />
          </div>
          <span className="oj-mono oj-small oj-muted">{approvedCount} / {requiredWeeks} Approved</span>
        </div>
      </section>

      {success ? (
        <div className="oj-alert oj-alert-success" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">{busyAction ? "Saved" : selectedEntry?.state === "SUBMITTED" ? "Submitted For Review" : "Saved"}</div>
            <p>{success}</p>
          </div>
        </div>
      ) : null}

      {issuedLink ? (
        issuedLink.link ? (
          <MagicLinkNotice
            link={issuedLink.link}
            expiresAt={issuedLink.expiresAt}
            emailDelivered={issuedLink.emailDelivered}
          />
        ) : (
          <div className="oj-alert oj-alert-info" role="status">
            <Send size={20} aria-hidden="true" />
            <div className="oj-alert-body">
              <div className="oj-alert-title">Supervisor Magic Link Sent</div>
              <p>
                A weekly batch link was emailed to your supervisor and expires on{" "}
                <span className="oj-mono">{issuedLink.expiresAt ? formatDateTime(issuedLink.expiresAt) : "—"}</span> UTC.
              </p>
            </div>
          </div>
        )
      ) : null}

      {error ? (
        <div className="oj-alert oj-alert-danger" role="alert">
          <AlertCircle size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Entry Not Saved</div>
            <p>{error}</p>
          </div>
        </div>
      ) : null}

      <section className="oj-card" aria-labelledby="log-entry-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="log-entry-heading">Weekly Entry</h2>
            <p className="oj-section-subtitle">
              {selectedWindow
                ? `${formatDate(selectedWindow.startDate)} – ${formatDate(selectedWindow.endDate)}`
                : "Select a week to begin"}
            </p>
          </div>
          <span className={`oj-badge oj-badge-${selectedEntry ? weeklyLogStateTone(selectedEntry.state) : "neutral"}`}>
            {selectedEntry && selectedEntry.state === "CHANGES_REQUESTED" ? "Changes Requested" : stateDoorLabel(selectedEntry, weekNumber, editable)}
          </span>
        </div>
        <div className="oj-card-body oj-stack">
          <div className="oj-form-grid">
            <div className="oj-field">
              <label className="oj-label" htmlFor="log-week">Week Number</label>
              <select
                id="log-week"
                className="oj-select"
                value={weekNumber}
                onChange={(event) => selectWeek(Number(event.target.value))}
              >
                {weekOptions.map((week) => {
                  const entry = entries.find((item) => item.weekNumber === week);
                  return (
                    <option key={week} value={week}>
                      Week {week}{week === currentWeek ? " · Current" : ""}{entry ? ` · ${entry.state === "CHANGES_REQUESTED" ? "Changes Requested" : humanizeEnum(entry.state)}` : ""}
                    </option>
                  );
                })}
              </select>
              <p className="oj-hint">You can log up to Week {Math.min(requiredWeeks, currentWeek)} right now. Past weeks remain visible for review.</p>
            </div>
            <div className="oj-field">
              <span className="oj-label">Entry State</span>
              <div className="oj-row" style={{ minHeight: 44 }}>
                {editable ? (
                  <span className="oj-badge oj-badge-neutral"><FileText size={12} aria-hidden="true" /> Editable Draft</span>
                ) : (
                  <span className="oj-badge oj-badge-info"><Lock size={12} aria-hidden="true" /> Read-Only Entry</span>
                )}
              </div>
              <p className="oj-hint">{editable ? "Save a draft any time. Submitting locks the entry until supervisor review." : "Locked entries cannot be edited by trainees. Ask your coordinator to reopen an approved week if needed."}</p>
            </div>
          </div>

          {!editable && selectedEntry ? (
            <div className="oj-stack">
              {selectedEntry.supervisorComment ? (
                <div className={`oj-alert ${selectedEntry.state === "APPROVED" ? "oj-alert-success" : "oj-alert-info"}`} role="note">
                  <Info size={18} aria-hidden="true" />
                  <div className="oj-alert-body">
                    <div className="oj-alert-title">Supervisor Comment</div>
                    <p>{selectedEntry.supervisorComment}</p>
                  </div>
                </div>
              ) : null}

              <dl className="oj-dl">
                <dt>Week &amp; Dates</dt>
                <dd>Week {selectedEntry.weekNumber} · {formatDate(selectedEntry.startDate)} – {formatDate(selectedEntry.endDate)}</dd>
                <dt>Work Status</dt>
                <dd><span className="oj-badge oj-badge-neutral">{humanizeEnum(selectedEntry.workStatus)}</span> · {selectedEntry.daysAttended} Day{selectedEntry.daysAttended === 1 ? "" : "s"} Attended</dd>
                <dt>HEXCO Modules</dt>
                <dd>{selectedEntry.moduleTags.length > 0 ? selectedEntry.moduleTags.join(", ") : "None Recorded"}</dd>
                <dt>Work Summary</dt>
                <dd>{selectedEntry.summary}</dd>
                <dt>Tools &amp; Equipment</dt>
                <dd>{selectedEntry.toolsUsed || "Not Applicable"}</dd>
                <dt>Lesson Learned</dt>
                <dd>{selectedEntry.lessonLearned || "Not Recorded"}</dd>
                <dt>Evidence</dt>
                <dd>
                  {selectedEntry.evidenceUrls.length === 0 ? (
                    "No Files Attached"
                  ) : (
                    <span className="oj-row" style={{ gap: 10 }}>
                      {selectedEntry.evidenceUrls.map((url, index) => (
                        <a key={`${url}-${index}`} href={url} target="_blank" rel="noreferrer">Evidence {index + 1}</a>
                      ))}
                    </span>
                  )}
                </dd>
                {selectedEntry.state === "APPROVED" ? (
                  <>
                    <dt>Approved By</dt>
                    <dd>{selectedEntry.approvedByName || "Supervisor"} · {selectedEntry.approvedAt ? formatDateTime(selectedEntry.approvedAt) : "—"} UTC</dd>
                    <dt>Integrity Hash</dt>
                    <dd><span className="oj-hash" title={selectedEntry.approvedHash ?? undefined}>{selectedEntry.approvedHash ? shortHash(selectedEntry.approvedHash, 32) : "Not Signed"}</span></dd>
                  </>
                ) : null}
              </dl>

              {selectedEntry.state === "CHANGES_REQUESTED" ? (
                <div className="oj-row">
                  <button type="button" className="oj-btn oj-btn-primary" onClick={() => {
                    setForm(formFromEntry(selectedEntry));
                    setSuccess(null);
                    setError(null);
                  }}>
                    Edit This Entry
                  </button>
                </div>
              ) : null}
              <p className="oj-xs oj-muted">
                {selectedEntry.state === "SUBMITTED"
                  ? "This entry is submitted and locked while awaiting supervisor review. Your supervisor received a batch magic link when you submitted."
                  : selectedEntry.state === "MISSED"
                    ? "Missed weeks can only be reopened by a coordinator."
                    : "Approved entries are locked and cannot be edited."}
              </p>
            </div>
          ) : selectedEntry && !editable ? null : (
            <form className="oj-stack" onSubmit={onSubmit} noValidate>
              {selectedEntry?.state === "CHANGES_REQUESTED" && selectedEntry.supervisorComment ? (
                <div className="oj-alert oj-alert-warning" role="note">
                  <Info size={18} aria-hidden="true" />
                  <div className="oj-alert-body">
                    <div className="oj-alert-title">Changes Requested By Supervisor</div>
                    <p>{selectedEntry.supervisorComment}</p>
                  </div>
                </div>
              ) : null}

              <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="oj-label" style={{ marginBottom: 8 }}>Work Status <span className="oj-required" aria-hidden="true">*</span></legend>
                <div className="oj-radio-cards">
                  {WORK_STATUS_OPTIONS.map((option) => (
                    <label className="oj-radio-card" key={option.value}>
                      <input
                        type="radio"
                        name="workStatus"
                        value={option.value}
                        checked={form.workStatus === option.value}
                        disabled={!placementActive}
                        onChange={() => updateForm("workStatus", option.value)}
                      />
                      <span>
                        <span className="oj-radio-title" style={{ display: "block" }}>{option.title}</span>
                        <span className="oj-radio-desc">{option.desc}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {isWorked ? (
                <>
                  <div className="oj-form-grid">
                    <div className="oj-field">
                      <label className="oj-label" htmlFor="log-days">Days Attended <span className="oj-required" aria-hidden="true">*</span></label>
                      <input
                        id="log-days"
                        type="number"
                        min={0}
                        max={5}
                        className={cx("oj-input oj-mono", fieldErrors.daysAttended && "oj-input-error")}
                        value={form.daysAttended}
                        disabled={!placementActive}
                        onChange={(event) => updateForm("daysAttended", Math.max(0, Math.min(5, Number(event.target.value) || 0)))}
                      />
                      <p className="oj-hint">Weekdays attended this week (0–5). Public holidays reduce the week.</p>
                      {fieldErrors.daysAttended ? <p className="oj-error-text">{fieldErrors.daysAttended}</p> : null}
                    </div>
                    <div className="oj-field">
                      <span className="oj-label">Module Tags Selected</span>
                      <div className="oj-row" style={{ minHeight: 44 }}>
                        <span className="oj-badge oj-badge-neutral">{form.moduleTags.length} Of 3 Selected</span>
                        <span className="oj-xs oj-muted">Choose {modules.length > 0 ? "from your programme modules" : "modules below"}</span>
                      </div>
                    </div>
                  </div>

                  <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                    <legend className="oj-label" style={{ marginBottom: 8 }}>HEXCO Syllabus Modules Covered <span className="oj-required" aria-hidden="true">*</span></legend>
                    {modules.length === 0 ? (
                      <p className="oj-hint">No modules are configured for your programme. Contact your coordinator.</p>
                    ) : (
                      <div className="oj-check-grid">
                        {modules.map((moduleName) => {
                          const checked = form.moduleTags.includes(moduleName);
                          const maxed = !checked && form.moduleTags.length >= 3;
                          return (
                            <label className="oj-check-card" key={moduleName} style={{ opacity: maxed ? 0.55 : 1 }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!placementActive || maxed}
                                onChange={() => toggleModule(moduleName)}
                              />
                              <span>{moduleName}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                    {fieldErrors.moduleTags ? <p className="oj-error-text" style={{ marginTop: 6 }}>{fieldErrors.moduleTags}</p> : null}
                  </fieldset>

                  <div className="oj-field">
                    <label className="oj-label" htmlFor="log-summary">Work Summary <span className="oj-required" aria-hidden="true">*</span></label>
                    <textarea
                      id="log-summary"
                      className={cx("oj-textarea", (fieldErrors.summary || (form.summary && !summaryInRange)) && "oj-textarea-error")}
                      rows={7}
                      value={form.summary}
                      disabled={!placementActive}
                      onChange={(event) => updateForm("summary", event.target.value)}
                      placeholder="Describe the tasks you completed, the equipment you operated, and what you observed at the host organisation."
                    />
                    <div className="oj-char-count">
                      <span>Required: 80–200 Words</span>
                      <span className={summaryWords === 0 ? "" : summaryInRange ? "oj-char-ok" : "oj-char-bad"}>
                        {summaryWords} Word{summaryWords === 1 ? "" : "s"} {summaryInRange ? "· In Range" : summaryWords > 200 ? "· Too Long" : summaryWords > 0 ? "· Too Short" : ""}
                      </span>
                    </div>
                    {fieldErrors.summary ? <p className="oj-error-text">{fieldErrors.summary}</p> : null}
                  </div>

                  <div className="oj-form-grid">
                    <div className="oj-field">
                      <label className="oj-label" htmlFor="log-tools">Tools &amp; Equipment Used <span className="oj-required" aria-hidden="true">*</span></label>
                      <textarea
                        id="log-tools"
                        className={cx("oj-textarea", fieldErrors.toolsUsed && "oj-textarea-error")}
                        rows={3}
                        value={form.toolsUsed}
                        disabled={!placementActive}
                        onChange={(event) => updateForm("toolsUsed", event.target.value)}
                        placeholder="e.g. Multimeter, AutoCAD workstation, safety harness"
                      />
                      {fieldErrors.toolsUsed ? <p className="oj-error-text">{fieldErrors.toolsUsed}</p> : null}
                    </div>
                    <div className="oj-field">
                      <label className="oj-label" htmlFor="log-lesson">Lesson Learned</label>
                      <textarea
                        id="log-lesson"
                        className="oj-textarea"
                        rows={3}
                        value={form.lessonLearned}
                        disabled={!placementActive}
                        onChange={(event) => updateForm("lessonLearned", event.target.value)}
                        placeholder="What will you do differently next week?"
                      />
                      {fieldErrors.lessonLearned ? <p className="oj-error-text">{fieldErrors.lessonLearned}</p> : null}
                    </div>
                  </div>
                </>
              ) : (
                <div className="oj-field">
                  <label className="oj-label" htmlFor="log-reason">Reason For The Non-Working Week <span className="oj-required" aria-hidden="true">*</span></label>
                  <textarea
                    id="log-reason"
                    className={cx("oj-textarea", (fieldErrors.summary || (form.summary && !summaryInRange)) && "oj-textarea-error")}
                    rows={4}
                    value={form.summary}
                    disabled={!placementActive}
                    onChange={(event) => updateForm("summary", event.target.value)}
                    placeholder="Briefly explain the approved leave, illness, or host downtime."
                  />
                  <p className="oj-hint">Non-working weeks need a short reason only. Days attended, modules, and tools are recorded as not applicable.</p>
                  {fieldErrors.summary ? <p className="oj-error-text">{fieldErrors.summary}</p> : null}
                </div>
              )}

              <div className="oj-field">
                <span className="oj-label">Evidence Attachments (Optional, Max 2)</span>
                <div className="oj-upload-box">
                  <div className="oj-row" style={{ gap: 8 }}>
                    <UploadButton
                      purpose="evidence"
                      disabled={!placementActive || form.evidenceUrls.length >= 2}
                      label={form.evidenceUrls.length >= 2 ? "Attachment Limit Reached" : "Upload Evidence"}
                      onUploaded={(fileUrl) => {
                        setForm((current) =>
                          current.evidenceUrls.length >= 2 ? current : { ...current, evidenceUrls: [...current.evidenceUrls, fileUrl] }
                        );
                      }}
                    />
                    <span className="oj-xs oj-muted">{form.evidenceUrls.length} Of 2 Attached · Photos Or PDF Scans</span>
                  </div>
                  {form.evidenceUrls.length > 0 ? (
                    <ul className="oj-upload-list">
                      {form.evidenceUrls.map((url, index) => (
                        <li className="oj-upload-item" key={`${url}-${index}`}>
                          <span className="oj-row" style={{ gap: 6, minWidth: 0 }}>
                            <Paperclip size={13} aria-hidden="true" />
                            <a href={url} target="_blank" rel="noreferrer" className="oj-break">Evidence {index + 1}</a>
                          </span>
                          <button
                            type="button"
                            className="oj-btn oj-btn-ghost oj-btn-sm"
                            aria-label={`Remove Evidence ${index + 1}`}
                            disabled={!placementActive}
                            onClick={() => updateForm("evidenceUrls", form.evidenceUrls.filter((_, itemIndex) => itemIndex !== index))}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                {fieldErrors.evidenceUrls ? <p className="oj-error-text">{fieldErrors.evidenceUrls}</p> : null}
              </div>

              <div className="oj-row-between" style={{ paddingTop: 4 }}>
                <p className="oj-xs oj-muted oj-row" style={{ gap: 6 }}>
                  <Lock size={13} aria-hidden="true" />
                  Once submitted, the entry is locked until your supervisor approves it or requests changes.
                </p>
                <div className="oj-row">
                  <button
                    type="button"
                    className="oj-btn oj-btn-secondary"
                    disabled={!canSend}
                    onClick={() => void save(false)}
                  >
                    {busyAction === "DRAFT" ? <span className="oj-spinner" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
                    {busyAction === "DRAFT" ? "Saving..." : "Save Draft"}
                  </button>
                  <button type="submit" className="oj-btn oj-btn-primary" disabled={!canSend}>
                    {busyAction === "SUBMIT" ? <span className="oj-spinner" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
                    {busyAction === "SUBMIT" ? "Submitting..." : "Submit For Supervisor Review"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </section>

      <section className="oj-card" aria-labelledby="weekly-entries-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="weekly-entries-heading">All Weekly Entries</h2>
            <p className="oj-section-subtitle">{entries.length} Week{entries.length === 1 ? "" : "s"} Recorded · Showing Newest First</p>
          </div>
          <span className="oj-badge oj-badge-neutral"><Clock size={12} aria-hidden="true" /> Cutoff: Friday End Of Week</span>
        </div>
        <div className="oj-card-body">
          {entries.length === 0 ? (
            <div className="oj-empty">
              <span className="oj-empty-icon" aria-hidden="true"><BookOpenCheck size={22} /></span>
              <h3>No Weekly Entries Yet</h3>
              <p>Your first entry is for Week {currentWeek}. Summarise the tasks you completed, the HEXCO modules they relate to, and the tools you used.</p>
            </div>
          ) : (
            <div className="oj-table-wrap">
              <table className="oj-table">
                <thead>
                  <tr>
                    <th scope="col">Week</th>
                    <th scope="col">Dates</th>
                    <th scope="col">Status</th>
                    <th scope="col">Approval</th>
                    <th scope="col" className="oj-num">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {[...entries]
                    .sort((a, b) => b.weekNumber - a.weekNumber)
                    .map((entry) => (
                      <tr key={entry.id}>
                        <td data-label="Week">
                          <span className="oj-strong oj-mono">W{String(entry.weekNumber).padStart(2, "0")}</span>
                          {entry.weekNumber === currentWeek ? <span className="oj-badge oj-badge-primary" style={{ marginLeft: 8 }}>Current</span> : null}
                        </td>
                        <td data-label="Dates">{formatDate(entry.startDate)} – {formatDate(entry.endDate)}</td>
                        <td data-label="Status">
                          <span className={`oj-badge oj-badge-${weeklyLogStateTone(entry.state)}`}>
                            {entry.state === "CHANGES_REQUESTED" ? "Changes Requested" : humanizeEnum(entry.state)}
                          </span>
                        </td>
                        <td data-label="Approval">
                          {entry.state === "APPROVED" ? (
                            <span className="oj-xs oj-muted">
                              {entry.approvedByName || "Supervisor"} · {entry.approvedAt ? formatDate(entry.approvedAt) : "—"}
                            </span>
                          ) : (
                            <span className="oj-xs oj-muted">—</span>
                          )}
                        </td>
                        <td data-label="Action" className="oj-cell-actions">
                          <button
                            type="button"
                            className="oj-btn oj-btn-secondary oj-btn-sm"
                            onClick={() => selectWeek(entry.weekNumber)}
                          >
                            {EDITABLE_STATES.has(entry.state) ? "Edit" : "View"}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
