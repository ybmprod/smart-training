"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FilePlus2,
  Globe2,
  Handshake,
  MapPin,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { UploadButton } from "@/components/UploadButton";
import { errorMessage, fieldErrorsFrom, postJson } from "@/components/ApiClient";
import {
  applicationStatusTone,
  channelLabel,
  formatDate,
  formatDateInput,
  humanizeEnum,
} from "@/components/Format";

export interface QuotaOption {
  quotaId: string;
  hostName: string;
  branchCity: string;
  province: string;
  supervisorName: string;
  openSeats: number;
  totalSeats: number;
  score: number;
  isCohort: boolean;
  averageResponseDays: number | null;
}

export interface ApplicationView {
  id: string;
  channel: string;
  orgNameRaw: string;
  branchCityRaw: string | null;
  externalRef: string | null;
  recipientName: string | null;
  coverNote: string | null;
  evidenceUrl: string | null;
  status: string;
  submittedAt: string | Date;
  submittedDate: string | Date | null;
  expiresAt: string | Date | null;
  lastCheckedInAt: string | Date | null;
  declineReason: string | null;
  needsCheckIn: boolean;
}

const ACTIVE_STATUSES = new Set(["OPEN", "INTERVIEW", "OFFERED"]);
type ChannelTab = "IN_SYSTEM" | "EXTERNAL_PORTAL" | "PHYSICAL_DROPOFF";

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function ApplicationsWorkspace({
  quotas,
  applications,
  activeCount,
  maxActive,
  tier,
  preferredCity,
  province,
}: {
  quotas: QuotaOption[];
  applications: ApplicationView[];
  activeCount: number;
  maxActive: number;
  tier: string;
  preferredCity: string;
  province: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<ChannelTab>("IN_SYSTEM");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<ApplicationView | null>(null);
  const [withdrawBusy, setWithdrawBusy] = useState(false);

  const [quotaId, setQuotaId] = useState(quotas[0]?.quotaId ?? "");
  const [coverNote, setCoverNote] = useState("");
  const [cvReference, setCvReference] = useState("");
  const [extForm, setExtForm] = useState({
    orgNameRaw: "",
    branchCityRaw: "",
    externalRef: "",
    submittedDate: formatDateInput(),
    coverNote: "",
    evidenceUrl: "",
  });
  const [physForm, setPhysForm] = useState({
    orgNameRaw: "",
    branchCityRaw: "",
    submittedDate: formatDateInput(),
    recipientName: "",
    evidenceUrl: "",
  });

  const capReached = activeCount >= maxActive;
  const coverWords = useMemo(() => countWords(coverNote), [coverNote]);
  const coverValid = coverWords >= 100 && coverWords <= 150;
  const selectedQuota = quotas.find((quota) => quota.quotaId === quotaId);

  const resetMessages = () => {
    setSuccess(null);
    setFormError(null);
    setErrors({});
  };

  const submitInSystem = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || capReached) return;
    setBusy(true);
    resetMessages();
    try {
      await postJson("/api/trainee/applications", {
        channel: "IN_SYSTEM",
        quotaId,
        coverNote,
        evidenceUrl: cvReference.trim(),
      });
      setSuccess(
        `Application submitted to ${selectedQuota?.hostName ?? "the host"}. It expires after 10 business days if unanswered.`
      );
      setCoverNote("");
      setCvReference("");
      router.refresh();
    } catch (caught) {
      setFormError(errorMessage(caught));
      setErrors(fieldErrorsFrom(caught));
    } finally {
      setBusy(false);
    }
  };

  const submitExternal = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || capReached) return;
    setBusy(true);
    resetMessages();
    try {
      await postJson("/api/trainee/applications", {
        channel: "EXTERNAL_PORTAL",
        orgNameRaw: extForm.orgNameRaw,
        branchCityRaw: extForm.branchCityRaw,
        externalRef: extForm.externalRef,
        submittedDate: extForm.submittedDate || undefined,
        coverNote: extForm.coverNote.trim() || undefined,
        evidenceUrl: extForm.evidenceUrl.trim() || undefined,
      });
      setSuccess(
        `External portal application to ${extForm.orgNameRaw.trim()} recorded. Check in every 14 business days to keep it verified.`
      );
      setExtForm({
        orgNameRaw: "",
        branchCityRaw: "",
        externalRef: "",
        submittedDate: formatDateInput(),
        coverNote: "",
        evidenceUrl: "",
      });
      router.refresh();
    } catch (caught) {
      setFormError(errorMessage(caught));
      setErrors(fieldErrorsFrom(caught));
    } finally {
      setBusy(false);
    }
  };

  const submitPhysical = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || capReached) return;
    if (!physForm.recipientName.trim() && !physForm.evidenceUrl.trim()) {
      setFormError("Provide the recipient name or upload a photo of the stamped letter.");
      return;
    }
    setBusy(true);
    resetMessages();
    try {
      await postJson("/api/trainee/applications", {
        channel: "PHYSICAL_DROPOFF",
        orgNameRaw: physForm.orgNameRaw,
        branchCityRaw: physForm.branchCityRaw,
        submittedDate: physForm.submittedDate,
        recipientName: physForm.recipientName.trim() || undefined,
        evidenceUrl: physForm.evidenceUrl.trim() || undefined,
      });
      setSuccess(
        `Physical drop-off at ${physForm.orgNameRaw.trim()} recorded. Keep the stamped letter safe for verification.`
      );
      setPhysForm({
        orgNameRaw: "",
        branchCityRaw: "",
        submittedDate: formatDateInput(),
        recipientName: "",
        evidenceUrl: "",
      });
      router.refresh();
    } catch (caught) {
      setFormError(errorMessage(caught));
      setErrors(fieldErrorsFrom(caught));
    } finally {
      setBusy(false);
    }
  };

  const checkIn = async (application: ApplicationView) => {
    setActionBusyId(application.id);
    setActionError(null);
    resetMessages();
    try {
      await postJson(`/api/trainee/applications/${application.id}/checkin`);
      setSuccess(`Check-in recorded for ${application.orgNameRaw}. Next check-in is due within 14 business days.`);
      router.refresh();
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setActionBusyId(null);
    }
  };

  const confirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawBusy(true);
    setActionError(null);
    try {
      await postJson(`/api/trainee/applications/${withdrawTarget.id}/withdraw`);
      setSuccess(`Application to ${withdrawTarget.orgNameRaw} withdrawn. The slot is freed for another application.`);
      setWithdrawTarget(null);
      router.refresh();
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setWithdrawBusy(false);
    }
  };

  const tabs: { id: ChannelTab; label: string; icon: typeof Building2 }[] = [
    { id: "IN_SYSTEM", label: "In-System Quota", icon: Building2 },
    { id: "EXTERNAL_PORTAL", label: "External Portal", icon: Globe2 },
    { id: "PHYSICAL_DROPOFF", label: "Physical Drop-Off", icon: Handshake },
  ];

  return (
    <div className="oj-stack-xl">
      <section className={cx("oj-alert", capReached ? "oj-alert-warning" : "oj-alert-info")} aria-live="polite">
        {capReached ? <AlertCircle size={20} aria-hidden="true" /> : <FilePlus2 size={20} aria-hidden="true" />}
        <div className="oj-alert-body">
          <div className="oj-alert-title">
            {activeCount} Of {maxActive} Active Application Slots Used · {humanizeEnum(tier)}
          </div>
          <p>
            {capReached
              ? "Your active cap is full. Withdraw an application or wait for an outcome before submitting another. All three channels count toward the same cap."
              : `You can submit ${maxActive - activeCount} more active application${maxActive - activeCount === 1 ? "" : "s"}. Withdrawing frees a slot immediately.`}
          </p>
        </div>
      </section>

      {success ? (
        <div className="oj-alert oj-alert-success" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Saved</div>
            <p>{success}</p>
          </div>
        </div>
      ) : null}
      {formError ? (
        <div className="oj-alert oj-alert-danger" role="alert">
          <AlertCircle size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Application Not Submitted</div>
            <p>{formError}</p>
          </div>
        </div>
      ) : null}

      <section className="oj-card" aria-labelledby="new-application-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="new-application-heading">Record A New Application</h2>
            <p className="oj-section-subtitle">Choose One Of Three Channels. Each Submission Uses One Active Slot.</p>
          </div>
        </div>
        <div className="oj-card-body">
          <div className="oj-row" role="tablist" aria-label="Application Channels" style={{ marginBottom: 20 }}>
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`tab-${item.id}`}
                  aria-selected={active}
                  aria-controls={`panel-${item.id}`}
                  className={cx("oj-btn", active ? "oj-btn-primary" : "oj-btn-secondary")}
                  onClick={() => {
                    setTab(item.id);
                    resetMessages();
                  }}
                >
                  <Icon size={16} aria-hidden="true" /> {item.label}
                </button>
              );
            })}
          </div>

          {tab === "IN_SYSTEM" ? (
            <form
              id="panel-IN_SYSTEM"
              role="tabpanel"
              aria-labelledby="tab-IN_SYSTEM"
              className="oj-stack"
              onSubmit={submitInSystem}
              noValidate
            >
              {quotas.length === 0 ? (
                <div className="oj-empty">
                  <span className="oj-empty-icon" aria-hidden="true"><Building2 size={22} /></span>
                  <h3>No Eligible Quotas For In-System Applications</h3>
                  <p>Nobody has fresh verified seats matching your programme and relocation scope. Use the External Portal or Physical Drop-Off tab instead.</p>
                </div>
              ) : (
                <>
                  <div className="oj-form-grid">
                    <div className="oj-field oj-col-span-2">
                      <label className="oj-label" htmlFor="quota-select">Verified Host Quota <span className="oj-required" aria-hidden="true">*</span></label>
                      <select
                        id="quota-select"
                        className={cx("oj-select", errors.quotaId && "oj-select-error")}
                        value={quotaId}
                        onChange={(event) => setQuotaId(event.target.value)}
                        disabled={capReached}
                        required
                      >
                        {quotas.map((quota) => (
                          <option key={quota.quotaId} value={quota.quotaId}>
                            {quota.hostName} · {quota.branchCity}, {quota.province} · {quota.openSeats} of {quota.totalSeats} seat{quota.totalSeats === 1 ? "" : "s"} open · Score {quota.score}
                          </option>
                        ))}
                      </select>
                      <p className="oj-hint">
                        Ranked by seat bundle, hands-on quality, and response speed. Only quotas confirmed within the last 21 days appear here.
                      </p>
                      {errors.quotaId ? <p className="oj-error-text">{errors.quotaId}</p> : null}
                    </div>
                  </div>

                  {selectedQuota ? (
                    <div className="oj-card oj-card-pad" style={{ background: "var(--color-surface-muted)" }}>
                      <div className="oj-row-between">
                        <div>
                          <div className="oj-strong">{selectedQuota.hostName}</div>
                          <div className="oj-xs oj-muted oj-row" style={{ gap: 10, marginTop: 3 }}>
                            <span className="oj-row" style={{ gap: 3 }}><MapPin size={12} aria-hidden="true" /> {selectedQuota.branchCity}, {selectedQuota.province}</span>
                            <span>Supervisor {selectedQuota.supervisorName}</span>
                            <span>{selectedQuota.openSeats} Of {selectedQuota.totalSeats} Seat{selectedQuota.totalSeats === 1 ? "" : "s"} Open</span>
                          </div>
                        </div>
                        <div className="oj-row" style={{ gap: 6 }}>
                          {selectedQuota.isCohort ? <span className="oj-badge oj-badge-primary">Cohort Host</span> : null}
                          <span className="oj-badge oj-badge-success">Score {selectedQuota.score}</span>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  <div className="oj-field">
                    <label className="oj-label" htmlFor="cover-note">Cover Note <span className="oj-required" aria-hidden="true">*</span></label>
                    <textarea
                      id="cover-note"
                      className={cx("oj-textarea", (errors.coverNote || (coverNote && !coverValid)) && "oj-textarea-error")}
                      value={coverNote}
                      onChange={(event) => setCoverNote(event.target.value)}
                      placeholder="Explain why you want this placement, what you can contribute from your HEXCO modules, and when you can start Week 1."
                      disabled={capReached}
                      rows={7}
                    />
                    <div className="oj-char-count">
                      <span>Required: 100–150 Words</span>
                      <span className={coverWords === 0 ? "" : coverValid ? "oj-char-ok" : "oj-char-bad"}>
                        {coverWords} Word{coverWords === 1 ? "" : "s"} {coverValid ? "· In Range" : coverWords > 150 ? "· Too Long" : coverWords > 0 ? "· Too Short" : ""}
                      </span>
                    </div>
                    {errors.coverNote ? <p className="oj-error-text">{errors.coverNote}</p> : null}
                  </div>

                  <div className="oj-field">
                    <label className="oj-label" htmlFor="cv-reference">CV Reference <span className="oj-required" aria-hidden="true">*</span></label>
                    <input
                      id="cv-reference"
                      className={cx("oj-input", errors.evidenceUrl && "oj-input-error")}
                      value={cvReference}
                      onChange={(event) => setCvReference(event.target.value)}
                      placeholder="Upload below, or describe where your CV is held"
                      disabled={capReached}
                    />
                    <div className="oj-row" style={{ marginTop: 4 }}>
                      <UploadButton purpose="cv" disabled={capReached} label="Upload CV" onUploaded={(fileUrl) => setCvReference(fileUrl)} />
                    </div>
                    {errors.evidenceUrl ? <p className="oj-error-text">{errors.evidenceUrl}</p> : null}
                  </div>

                  <div className="oj-row">
                    <button type="submit" className="oj-btn oj-btn-primary" disabled={busy || capReached || quotas.length === 0}>
                      {busy ? <span className="oj-spinner" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
                      {busy ? "Submitting..." : "Submit In-System Application"}
                    </button>
                    <span className="oj-xs oj-muted">Expires Automatically After 10 Business Days If The Host Does Not Respond.</span>
                  </div>
                </>
              )}
            </form>
          ) : null}

          {tab === "EXTERNAL_PORTAL" ? (
            <form
              id="panel-EXTERNAL_PORTAL"
              role="tabpanel"
              aria-labelledby="tab-EXTERNAL_PORTAL"
              className="oj-stack"
              onSubmit={submitExternal}
              noValidate
            >
              <div className="oj-form-grid">
                <div className="oj-field">
                  <label className="oj-label" htmlFor="ext-org">Organisation Name <span className="oj-required" aria-hidden="true">*</span></label>
                  <input
                    id="ext-org"
                    className={cx("oj-input", errors.orgNameRaw && "oj-input-error")}
                    value={extForm.orgNameRaw}
                    onChange={(event) => setExtForm((current) => ({ ...current, orgNameRaw: event.target.value }))}
                    placeholder="e.g. Kwekwe City Council"
                    disabled={capReached}
                    required
                  />
                  {errors.orgNameRaw ? <p className="oj-error-text">{errors.orgNameRaw}</p> : null}
                </div>
                <div className="oj-field">
                  <label className="oj-label" htmlFor="ext-city">Branch City <span className="oj-required" aria-hidden="true">*</span></label>
                  <input
                    id="ext-city"
                    className={cx("oj-input", errors.branchCityRaw && "oj-input-error")}
                    value={extForm.branchCityRaw}
                    onChange={(event) => setExtForm((current) => ({ ...current, branchCityRaw: event.target.value }))}
                    placeholder={preferredCity || province}
                    disabled={capReached}
                    required
                  />
                  {errors.branchCityRaw ? <p className="oj-error-text">{errors.branchCityRaw}</p> : null}
                </div>
                <div className="oj-field">
                  <label className="oj-label" htmlFor="ext-ref">Portal Reference <span className="oj-required" aria-hidden="true">*</span></label>
                  <input
                    id="ext-ref"
                    className={cx("oj-input oj-mono", errors.externalRef && "oj-input-error")}
                    value={extForm.externalRef}
                    onChange={(event) => setExtForm((current) => ({ ...current, externalRef: event.target.value }))}
                    placeholder="e.g. EXT-2027-00412"
                    disabled={capReached}
                    required
                  />
                  {errors.externalRef ? <p className="oj-error-text">{errors.externalRef}</p> : null}
                </div>
                <div className="oj-field">
                  <label className="oj-label" htmlFor="ext-date">Submitted Date <span className="oj-required" aria-hidden="true">*</span></label>
                  <input
                    id="ext-date"
                    type="date"
                    max={formatDateInput()}
                    className={cx("oj-input", errors.submittedDate && "oj-input-error")}
                    value={extForm.submittedDate}
                    onChange={(event) => setExtForm((current) => ({ ...current, submittedDate: event.target.value }))}
                    disabled={capReached}
                    required
                  />
                  {errors.submittedDate ? <p className="oj-error-text">{errors.submittedDate}</p> : null}
                </div>
                <div className="oj-field oj-col-span-2">
                  <label className="oj-label" htmlFor="ext-cover">Short Note (Optional)</label>
                  <textarea
                    id="ext-cover"
                    className={cx("oj-textarea", errors.coverNote && "oj-textarea-error")}
                    value={extForm.coverNote}
                    onChange={(event) => setExtForm((current) => ({ ...current, coverNote: event.target.value }))}
                    placeholder="Anything you want to remember about the portal role or contact."
                    disabled={capReached}
                    rows={3}
                  />
                  {errors.coverNote ? <p className="oj-error-text">{errors.coverNote}</p> : null}
                </div>
                <div className="oj-field oj-col-span-2">
                  <label className="oj-label" htmlFor="ext-evidence">Portal Confirmation Upload (Optional)</label>
                  <div className="oj-row">
                    <input
                      id="ext-evidence"
                      className={cx("oj-input oj-grow", errors.evidenceUrl && "oj-input-error")}
                      value={extForm.evidenceUrl}
                      onChange={(event) => setExtForm((current) => ({ ...current, evidenceUrl: event.target.value }))}
                      placeholder="Upload a screenshot/PDF confirmation, or leave blank"
                      disabled={capReached}
                    />
                    <UploadButton purpose="evidence" disabled={capReached} label="Upload Proof" onUploaded={(fileUrl) => setExtForm((current) => ({ ...current, evidenceUrl: fileUrl }))} />
                  </div>
                  {errors.evidenceUrl ? <p className="oj-error-text">{errors.evidenceUrl}</p> : null}
                </div>
              </div>
              <div className="oj-row">
                <button type="submit" className="oj-btn oj-btn-primary" disabled={busy || capReached}>
                  {busy ? <span className="oj-spinner" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
                  {busy ? "Saving..." : "Record External Portal Application"}
                </button>
                <span className="oj-xs oj-muted">Check In Every 14 Business Days To Keep This Application Verified.</span>
              </div>
            </form>
          ) : null}

          {tab === "PHYSICAL_DROPOFF" ? (
            <form
              id="panel-PHYSICAL_DROPOFF"
              role="tabpanel"
              aria-labelledby="tab-PHYSICAL_DROPOFF"
              className="oj-stack"
              onSubmit={submitPhysical}
              noValidate
            >
              <div className="oj-form-grid">
                <div className="oj-field">
                  <label className="oj-label" htmlFor="phys-org">Organisation Name <span className="oj-required" aria-hidden="true">*</span></label>
                  <input
                    id="phys-org"
                    className={cx("oj-input", errors.orgNameRaw && "oj-input-error")}
                    value={physForm.orgNameRaw}
                    onChange={(event) => setPhysForm((current) => ({ ...current, orgNameRaw: event.target.value }))}
                    placeholder="e.g. Bulawayo City Council"
                    disabled={capReached}
                    required
                  />
                  {errors.orgNameRaw ? <p className="oj-error-text">{errors.orgNameRaw}</p> : null}
                </div>
                <div className="oj-field">
                  <label className="oj-label" htmlFor="phys-city">Branch City <span className="oj-required" aria-hidden="true">*</span></label>
                  <input
                    id="phys-city"
                    className={cx("oj-input", errors.branchCityRaw && "oj-input-error")}
                    value={physForm.branchCityRaw}
                    onChange={(event) => setPhysForm((current) => ({ ...current, branchCityRaw: event.target.value }))}
                    placeholder={preferredCity || province}
                    disabled={capReached}
                    required
                  />
                  {errors.branchCityRaw ? <p className="oj-error-text">{errors.branchCityRaw}</p> : null}
                </div>
                <div className="oj-field">
                  <label className="oj-label" htmlFor="phys-date">Submission Date <span className="oj-required" aria-hidden="true">*</span></label>
                  <input
                    id="phys-date"
                    type="date"
                    max={formatDateInput()}
                    className={cx("oj-input", errors.submittedDate && "oj-input-error")}
                    value={physForm.submittedDate}
                    onChange={(event) => setPhysForm((current) => ({ ...current, submittedDate: event.target.value }))}
                    disabled={capReached}
                    required
                  />
                  {errors.submittedDate ? <p className="oj-error-text">{errors.submittedDate}</p> : null}
                </div>
                <div className="oj-field">
                  <label className="oj-label" htmlFor="phys-recipient">Recipient Name</label>
                  <input
                    id="phys-recipient"
                    className={cx("oj-input", errors.recipientName && "oj-input-error")}
                    value={physForm.recipientName}
                    onChange={(event) => setPhysForm((current) => ({ ...current, recipientName: event.target.value }))}
                    placeholder="Who received your letter"
                    disabled={capReached}
                  />
                  <p className="oj-hint">Provide the recipient name, a letter photo, or both.</p>
                  {errors.recipientName ? <p className="oj-error-text">{errors.recipientName}</p> : null}
                </div>
                <div className="oj-field oj-col-span-2">
                  <label className="oj-label" htmlFor="phys-evidence">Stamped Letter Photo Or Scan</label>
                  <div className="oj-row">
                    <input
                      id="phys-evidence"
                      className={cx("oj-input oj-grow", errors.evidenceUrl && "oj-input-error")}
                      value={physForm.evidenceUrl}
                      onChange={(event) => setPhysForm((current) => ({ ...current, evidenceUrl: event.target.value }))}
                      placeholder="Upload the stamped letter, or paste a reference"
                      disabled={capReached}
                    />
                    <UploadButton purpose="letter" disabled={capReached} label="Upload Letter" onUploaded={(fileUrl) => setPhysForm((current) => ({ ...current, evidenceUrl: fileUrl }))} />
                  </div>
                  {errors.evidenceUrl ? <p className="oj-error-text">{errors.evidenceUrl}</p> : null}
                </div>
              </div>
              <div className="oj-row">
                <button type="submit" className="oj-btn oj-btn-primary" disabled={busy || capReached}>
                  {busy ? <span className="oj-spinner" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
                  {busy ? "Saving..." : "Record Physical Drop-Off"}
                </button>
                <span className="oj-xs oj-muted">Keep The Stamped Letter Safe For Coordinator Verification.</span>
              </div>
            </form>
          ) : null}
        </div>
      </section>

      <section className="oj-card" aria-labelledby="tracked-applications-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="tracked-applications-heading">Tracked Applications</h2>
            <p className="oj-section-subtitle">{applications.length} Record{applications.length === 1 ? "" : "s"} Across All Channels</p>
          </div>
        </div>
        <div className="oj-card-body">
          {actionError && !withdrawTarget ? (
            <div className="oj-alert oj-alert-danger" role="alert" style={{ marginBottom: 14 }}>
              <AlertCircle size={18} aria-hidden="true" />
              <div className="oj-alert-body">
                <div className="oj-alert-title">Action Failed</div>
                <p>{actionError}</p>
              </div>
            </div>
          ) : null}
          {applications.length === 0 ? (
            <div className="oj-empty">
              <span className="oj-empty-icon" aria-hidden="true"><FilePlus2 size={22} /></span>
              <h3>No Applications Yet</h3>
              <p>Record your first application above. In-system applications need a 100–150 word cover note; external and physical applications are tracked with timers as well.</p>
            </div>
          ) : (
            <div className="oj-table-wrap">
              <table className="oj-table">
                <thead>
                  <tr>
                    <th scope="col">Organisation</th>
                    <th scope="col">Channel</th>
                    <th scope="col">Status</th>
                    <th scope="col">Timers</th>
                    <th scope="col" className="oj-num">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((application) => {
                    const isActive = ACTIVE_STATUSES.has(application.status);
                    return (
                      <tr key={application.id}>
                        <td data-label="Organisation">
                          <div className="oj-strong">{application.orgNameRaw}</div>
                          <div className="oj-xs oj-muted">
                            {application.branchCityRaw || "City Not Stated"}
                            {application.externalRef ? ` · Ref ${application.externalRef}` : ""}
                            {application.recipientName ? ` · To ${application.recipientName}` : ""}
                          </div>
                          {application.evidenceUrl ? (
                            <div className="oj-xs" style={{ marginTop: 4 }}>
                              {application.evidenceUrl.startsWith("/api/files/") ? (
                                <a href={application.evidenceUrl} target="_blank" rel="noreferrer">View Uploaded Proof</a>
                              ) : (
                                <span className="oj-muted">Proof: {application.evidenceUrl}</span>
                              )}
                            </div>
                          ) : null}
                        </td>
                        <td data-label="Channel"><span className="oj-badge oj-badge-neutral">{channelLabel(application.channel)}</span></td>
                        <td data-label="Status">
                          <div className="oj-stack-sm" style={{ gap: 4, alignItems: "flex-start" }}>
                            <span className={`oj-badge oj-badge-${applicationStatusTone(application.status)}`}>{humanizeEnum(application.status)}</span>
                            {application.declineReason ? <span className="oj-xs oj-muted">Reason: {humanizeEnum(application.declineReason)}</span> : null}
                          </div>
                        </td>
                        <td data-label="Timers">
                          <div className="oj-xs oj-muted oj-stack-sm" style={{ gap: 3 }}>
                            <span>Submitted {formatDate(application.submittedDate ?? application.submittedAt)}</span>
                            {application.expiresAt ? (
                              <span className="oj-row" style={{ gap: 4 }}>
                                <Clock size={12} aria-hidden="true" />
                                {application.channel === "IN_SYSTEM" ? "Expires" : "Check-In Due"} {formatDate(application.expiresAt)}
                              </span>
                            ) : (
                              <span>No Automatic Expiry</span>
                            )}
                            {application.lastCheckedInAt ? <span>Last Check-In {formatDate(application.lastCheckedInAt)}</span> : null}
                            {application.needsCheckIn ? <span className="oj-badge oj-badge-danger">Check-In Overdue</span> : null}
                          </div>
                        </td>
                        <td data-label="Actions" className="oj-cell-actions">
                          <div className="oj-row" style={{ justifyContent: "flex-end", gap: 6 }}>
                            {isActive ? (
                              <>
                                {application.channel === "EXTERNAL_PORTAL" ? (
                                  <button
                                    type="button"
                                    className="oj-btn oj-btn-secondary oj-btn-sm"
                                    onClick={() => void checkIn(application)}
                                    disabled={actionBusyId === application.id}
                                  >
                                    {actionBusyId === application.id ? <span className="oj-spinner" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}
                                    Check In
                                  </button>
                                ) : null}
                                <Link href={`/trainee/placement?applicationId=${application.id}`} className="oj-btn oj-btn-primary oj-btn-sm">
                                  Start Week 1
                                </Link>
                                <button
                                  type="button"
                                  className="oj-btn oj-btn-danger-outline oj-btn-sm"
                                  onClick={() => {
                                    setActionError(null);
                                    setWithdrawTarget(application);
                                  }}
                                >
                                  <Trash2 size={14} aria-hidden="true" /> Withdraw
                                </button>
                              </>
                            ) : (
                              <span className="oj-xs oj-muted">Closed</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="oj-xs oj-muted" style={{ marginTop: 12 }}>
            <ExternalLink size={12} aria-hidden="true" style={{ verticalAlign: "middle", marginRight: 4 }} />
            In-system applications expire after 10 business days without a host response. External portal applications need a check-in every 14 business days to stay verified.
          </p>
        </div>
      </section>

      <ConfirmModal
        open={Boolean(withdrawTarget)}
        title="Withdraw This Application?"
        confirmLabel="Withdraw Application"
        tone="danger"
        busy={withdrawBusy}
        error={actionError}
        onCancel={() => {
          if (!withdrawBusy) {
            setWithdrawTarget(null);
            setActionError(null);
          }
        }}
        onConfirm={() => void confirmWithdraw()}
      >
        <p>
          {withdrawTarget
            ? `This withdraws your ${channelLabel(withdrawTarget.channel).toLowerCase()} application to ${withdrawTarget.orgNameRaw}. It frees one active slot and cannot be undone; you would need to submit a new application.`
            : ""}
        </p>
      </ConfirmModal>
    </div>
  );
}
