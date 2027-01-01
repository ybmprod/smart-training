"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  BookOpenCheck,
  Building2,
  PauseCircle,
  Send,
  ShieldCheck,
} from "lucide-react";
import { MagicLinkNotice } from "@/components/MagicLinkNotice";
import { errorMessage } from "@/components/ApiClient";
import {
  channelLabel,
  formatDate,
  formatDateTime,
  humanizeEnum,
  placementRecordLabel,
  placementStatusTone,
} from "@/components/Format";

export interface PlacementInfo {
  id: string;
  status: string;
  hostName: string;
  branchCity: string;
  province: string;
  sourceChannel: string;
  supervisorName: string;
  supervisorEmail: string;
  startDate: string;
  confirmedAt: string | null;
  zimdefIndemnityUrl: string | null;
  zimdefIndemnityConfirmedAt: string | null;
  assessmentCount: number;
  examFeeCleared: boolean;
}

export interface ActiveApplicationOption {
  id: string;
  orgNameRaw: string;
  channel: string;
  branchCityRaw: string | null;
  status: string;
}

export interface StartWeekOneResponse {
  ok: boolean;
  placementId: string;
  magicLinkPreview: string | null;
  expiresAt: string;
  emailDelivered: boolean;
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

export function PlacementWorkspace({
  placement,
  pauseActive,
  pauseExpiresAt,
  applications,
  initialApplicationId,
  defaults,
}: {
  placement: PlacementInfo | null;
  pauseActive: boolean;
  pauseExpiresAt: string | null;
  applications: ActiveApplicationOption[];
  initialApplicationId: string | null;
  defaults: { supervisorName: string; supervisorEmail: string; city: string; province: string };
}) {
  const router = useRouter();
  const initialValidApp = applications.find((application) => application.id === initialApplicationId)?.id;
  const [mode, setMode] = useState<"APPLICATION" | "DIRECT">(
    applications.length > 0 && (initialValidApp || applications.length > 0) ? "APPLICATION" : "DIRECT"
  );
  const [applicationId, setApplicationId] = useState(initialValidApp ?? applications[0]?.id ?? "");
  const [supervisorName, setSupervisorName] = useState(
    placement?.status === "PENDING_HOST_VERIFICATION" && !pauseActive ? placement.supervisorName : defaults.supervisorName
  );
  const [supervisorEmail, setSupervisorEmail] = useState(
    placement?.status === "PENDING_HOST_VERIFICATION" && !pauseActive ? placement.supervisorEmail : defaults.supervisorEmail
  );
  const [hostName, setHostName] = useState(placement && !pauseActive ? placement.hostName : "");
  const [branchCity, setBranchCity] = useState(placement && !pauseActive ? placement.branchCity : defaults.city);
  const [province, setProvince] = useState(placement && !pauseActive ? placement.province : defaults.province);
  const [sourceChannel, setSourceChannel] = useState<"EXTERNAL_PORTAL" | "PHYSICAL_DROPOFF">("EXTERNAL_PORTAL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<{
    link: string;
    expiresAt: string;
    emailDelivered: boolean;
    host: string;
  } | null>(null);

  const canStart = !placement || (placement.status === "PENDING_HOST_VERIFICATION" && !pauseActive);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      let result: StartWeekOneResponse;
      if (mode === "APPLICATION") {
        if (!applicationId) {
          setError("Select an active application or switch to entering host details directly.");
          setBusy(false);
          return;
        }
        const chosen = applications.find((application) => application.id === applicationId);
        result = await fetch("/api/trainee/placements/start-week-one", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ applicationId, supervisorName, supervisorEmail }),
        }).then(async (response) => {
          const data = (await response.json().catch(() => ({}))) as StartWeekOneResponse & { error?: string };
          if (!response.ok) throw new Error(data.error || "Could not start Week 1.");
          return data;
        });
        setIssued({
          link: result.magicLinkPreview ?? "",
          expiresAt: result.expiresAt,
          emailDelivered: result.emailDelivered,
          host: chosen?.orgNameRaw ?? hostName,
        });
      } else {
        const response = await fetch("/api/trainee/placements/start-week-one", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            hostName,
            branchCity,
            province,
            sourceChannel,
            supervisorName,
            supervisorEmail,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as StartWeekOneResponse & { error?: string };
        if (!response.ok) throw new Error(data.error || "Could not start Week 1.");
        result = data;
        setIssued({
          link: result.magicLinkPreview ?? "",
          expiresAt: result.expiresAt,
          emailDelivered: result.emailDelivered,
          host: hostName,
        });
      }
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="oj-stack-xl">
      {issued ? (
        issued.link ? (
          <MagicLinkNotice link={issued.link} expiresAt={issued.expiresAt} emailDelivered={issued.emailDelivered} />
        ) : (
          <div className="oj-alert oj-alert-info" role="status">
            <Send size={20} aria-hidden="true" />
            <div className="oj-alert-body">
              <div className="oj-alert-title">Supervisor Magic Link Sent</div>
              <p>
                A Week 1 confirmation link was sent to your supervisor&apos;s email and expires on{" "}
                <span className="oj-mono">{formatDateTime(issued.expiresAt)}</span> UTC. The raw link is not shown again.
              </p>
            </div>
          </div>
        )
      ) : null}

      {placement ? (
        <section className="oj-card" aria-labelledby="placement-record-heading">
          <div className="oj-card-header">
            <div>
              <h2 className="oj-section-title" id="placement-record-heading">Placement Record</h2>
              <p className="oj-section-subtitle">Confirmed Host, Supervisor, And ZIMDEF Indemnity</p>
            </div>
            <span className={`oj-badge oj-badge-${placementStatusTone(placement.status)}`}>
              {placementRecordLabel(placement.status)}
            </span>
          </div>
          <div className="oj-card-body oj-stack">
            {placement.status === "PENDING_HOST_VERIFICATION" && pauseActive ? (
              <div className="oj-alert oj-alert-warning" role="status">
                <PauseCircle size={20} aria-hidden="true" />
                <div className="oj-alert-body">
                  <div className="oj-alert-title">Week 1 Pause Active — Waiting For Supervisor Confirmation</div>
                  <p>
                    Your countdown is paused until <span className="oj-mono">{formatDateTime(pauseExpiresAt)}</span> UTC (7 calendar days).
                    Your supervisor <strong>{placement.supervisorName}</strong> needs to open the magic link sent to their email, confirm the ZIMDEF indemnity, and activate the placement. If the pause expires, your countdown resumes and you can restart Week 1 from this page.
                  </p>
                </div>
              </div>
            ) : null}

            {placement.status === "PENDING_HOST_VERIFICATION" && !pauseActive ? (
              <div className="oj-alert oj-alert-danger" role="alert">
                <AlertTriangle size={20} aria-hidden="true" />
                <div className="oj-alert-body">
                  <div className="oj-alert-title">Week 1 Confirmation Expired</div>
                  <p>
                    The 7-day pause has ended and your countdown resumed because the supervisor link was not used. Restart Week 1 below to issue a fresh link — you can keep the same host or switch to another active application.
                  </p>
                </div>
              </div>
            ) : null}

            <dl className="oj-dl">
              <dt>Host Organisation</dt>
              <dd><strong>{placement.hostName}</strong> · {placement.branchCity}, {placement.province}</dd>
              <dt>Source Channel</dt>
              <dd>{channelLabel(placement.sourceChannel)}</dd>
              <dt>Supervisor</dt>
              <dd>{placement.supervisorName} · <span className="oj-mono">{placement.supervisorEmail}</span></dd>
              <dt>Start Date</dt>
              <dd>{formatDate(placement.startDate)}</dd>
              <dt>Confirmed At</dt>
              <dd>{placement.confirmedAt ? formatDateTime(placement.confirmedAt) : "Awaiting Supervisor Confirmation"}</dd>
              <dt>ZIMDEF Indemnity</dt>
              <dd>
                {placement.zimdefIndemnityConfirmedAt ? (
                  <>
                    Confirmed {formatDateTime(placement.zimdefIndemnityConfirmedAt)}
                    {placement.zimdefIndemnityUrl ? (
                      <>
                        {" · "}
                        {isHttpUrl(placement.zimdefIndemnityUrl) ? (
                          <a href={placement.zimdefIndemnityUrl} target="_blank" rel="noreferrer">Open Indemnity Document</a>
                        ) : (
                          <span>Ref <span className="oj-mono">{placement.zimdefIndemnityUrl}</span></span>
                        )}
                      </>
                    ) : null}
                  </>
                ) : (
                  "Not Confirmed Yet"
                )}
              </dd>
              <dt>Assessments</dt>
              <dd>{placement.assessmentCount} of 2 minimum recorded by coordinator</dd>
              <dt>Exam Fee</dt>
              <dd>{placement.examFeeCleared ? "Cleared — Confirmed By Coordinator" : "Not Cleared Yet"}</dd>
            </dl>

            {placement.status === "ACTIVE" || placement.status === "COMPLETED" ? (
              <div className="oj-row">
                <Link href="/trainee/logbook" className="oj-btn oj-btn-primary">
                  <BookOpenCheck size={16} aria-hidden="true" /> Open Weekly Logbook
                </Link>
                <Link href="/trainee/booklet" className="oj-btn oj-btn-secondary">Examination Booklet</Link>
              </div>
            ) : null}
          </div>
        </section>
      ) : (
        <section className="oj-card oj-card-pad" aria-labelledby="no-placement-heading">
          <div className="oj-row" style={{ alignItems: "flex-start" }}>
            <span className="oj-empty-icon" aria-hidden="true"><Building2 size={22} /></span>
            <div>
              <h2 className="oj-section-title" id="no-placement-heading">No Placement Record Yet</h2>
              <p className="oj-secondary-ink oj-small" style={{ marginTop: 4 }}>
                When a host accepts you — or when you accept an offer from an external portal or physical drop-off — start Week 1 here. Your countdown pauses for up to 7 days while the supervisor confirms the ZIMDEF indemnity by magic link.
              </p>
            </div>
          </div>
        </section>
      )}

      {canStart ? (
        <section className="oj-card" aria-labelledby="start-week-one-heading">
          <div className="oj-card-header">
            <div>
              <h2 className="oj-section-title" id="start-week-one-heading">
                {placement ? "Restart Week 1" : "Start Week 1"}
              </h2>
              <p className="oj-section-subtitle">This Pauses Your Countdown For Up To 7 Days</p>
            </div>
            <span className="oj-badge oj-badge-warning">Atomic Confirmation</span>
          </div>
          <div className="oj-card-body">
            {error ? (
              <div className="oj-alert oj-alert-danger" role="alert" style={{ marginBottom: 16 }}>
                <AlertCircle size={18} aria-hidden="true" />
                <div className="oj-alert-body">
                  <div className="oj-alert-title">Week 1 Not Started</div>
                  <p>{error}</p>
                </div>
              </div>
            ) : null}

            <form className="oj-stack" onSubmit={submit} noValidate>
              <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="oj-label" style={{ marginBottom: 8 }}>Where Is The Placement Being Confirmed?</legend>
                <div className="oj-radio-cards">
                  <label className="oj-radio-card" style={{ opacity: applications.length === 0 ? 0.55 : 1 }}>
                    <input
                      type="radio"
                      name="start-mode"
                      checked={mode === "APPLICATION"}
                      disabled={applications.length === 0}
                      onChange={() => setMode("APPLICATION")}
                    />
                    <span>
                      <span className="oj-radio-title" style={{ display: "block" }}>From An Active Application</span>
                      <span className="oj-radio-desc">
                        {applications.length === 0
                          ? "You have no active applications to confirm."
                          : "Best for accepted in-system quotas, external portal offers, or recorded drop-offs."}
                      </span>
                    </span>
                  </label>
                  <label className="oj-radio-card">
                    <input
                      type="radio"
                      name="start-mode"
                      checked={mode === "DIRECT"}
                      onChange={() => setMode("DIRECT")}
                    />
                    <span>
                      <span className="oj-radio-title" style={{ display: "block" }}>Enter Host Details Directly</span>
                      <span className="oj-radio-desc">For a placement secured outside the tracker. Creates a self-placed record after confirmation.</span>
                    </span>
                  </label>
                </div>
              </fieldset>

              {mode === "APPLICATION" ? (
                <div className="oj-field">
                  <label className="oj-label" htmlFor="week1-application">Active Application <span className="oj-required" aria-hidden="true">*</span></label>
                  <select
                    id="week1-application"
                    className="oj-select"
                    value={applicationId}
                    onChange={(event) => setApplicationId(event.target.value)}
                  >
                    {applications.map((application) => (
                      <option key={application.id} value={application.id}>
                        {application.orgNameRaw} · {channelLabel(application.channel)} · {humanizeEnum(application.status)}
                      </option>
                    ))}
                  </select>
                  <p className="oj-hint">When the supervisor confirms, this application becomes Accepted and every other active application is withdrawn automatically.</p>
                </div>
              ) : (
                <div className="oj-form-grid">
                  <div className="oj-field">
                    <label className="oj-label" htmlFor="week1-host">Host Organisation <span className="oj-required" aria-hidden="true">*</span></label>
                    <input
                      id="week1-host"
                      className="oj-input"
                      value={hostName}
                      onChange={(event) => setHostName(event.target.value)}
                      placeholder="e.g. Zesa Holdings — Bulawayo Depot"
                      required
                    />
                  </div>
                  <div className="oj-field">
                    <label className="oj-label" htmlFor="week1-source">How Was It Secured? <span className="oj-required" aria-hidden="true">*</span></label>
                    <select
                      id="week1-source"
                      className="oj-select"
                      value={sourceChannel}
                      onChange={(event) => setSourceChannel(event.target.value as "EXTERNAL_PORTAL" | "PHYSICAL_DROPOFF")}
                    >
                      <option value="EXTERNAL_PORTAL">External Portal</option>
                      <option value="PHYSICAL_DROPOFF">Physical Drop-Off</option>
                    </select>
                  </div>
                  <div className="oj-field">
                    <label className="oj-label" htmlFor="week1-city">Branch City <span className="oj-required" aria-hidden="true">*</span></label>
                    <input
                      id="week1-city"
                      className="oj-input"
                      value={branchCity}
                      onChange={(event) => setBranchCity(event.target.value)}
                      required
                    />
                  </div>
                  <div className="oj-field">
                    <label className="oj-label" htmlFor="week1-province">Province <span className="oj-required" aria-hidden="true">*</span></label>
                    <input
                      id="week1-province"
                      className="oj-input"
                      value={province}
                      onChange={(event) => setProvince(event.target.value)}
                      required
                    />
                  </div>
                </div>
              )}

              <div className="oj-form-grid">
                <div className="oj-field">
                  <label className="oj-label" htmlFor="week1-supervisor">Supervisor Full Name <span className="oj-required" aria-hidden="true">*</span></label>
                  <input
                    id="week1-supervisor"
                    className="oj-input"
                    value={supervisorName}
                    onChange={(event) => setSupervisorName(event.target.value)}
                    placeholder="The person who will verify your attendance"
                    required
                  />
                </div>
                <div className="oj-field">
                  <label className="oj-label" htmlFor="week1-email">Supervisor Email <span className="oj-required" aria-hidden="true">*</span></label>
                  <input
                    id="week1-email"
                    type="email"
                    className="oj-input"
                    value={supervisorEmail}
                    onChange={(event) => setSupervisorEmail(event.target.value)}
                    placeholder="supervisor@organisation.co.zw"
                    required
                  />
                  <p className="oj-hint">The magic link is sent here. Double-check the spelling — supervisors never create an account.</p>
                </div>
              </div>

              <div className="oj-alert oj-alert-info">
                <ShieldCheck size={18} aria-hidden="true" />
                <div className="oj-alert-body">
                  <div className="oj-alert-title">What Happens Next</div>
                  <p>
                    Starting Week 1 pauses your countdown for up to 7 calendar days. Your supervisor opens a single-use, 7-day magic link, confirms the ZIMDEF indemnity, and the placement becomes Active in one transaction. In local pilot mode you will see the link once to share manually.
                  </p>
                </div>
              </div>

              <div className="oj-row">
                <button type="submit" className="oj-btn oj-btn-primary" disabled={busy}>
                  {busy ? <span className="oj-spinner" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
                  {busy ? "Preparing Magic Link..." : placement ? "Restart Week 1 & Generate Link" : "Start Week 1 & Generate Link"}
                </button>
                <span className="oj-xs oj-muted">Your Countdown Pauses Immediately While Awaiting Confirmation.</span>
              </div>
            </form>
          </div>
        </section>
      ) : null}
    </div>
  );
}
