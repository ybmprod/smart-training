import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  BookOpenCheck,
  CheckCircle2,
  Circle,
  FileCheck2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import { getTraineeBookletData } from "@/application/BookletService";
import { asStringArray } from "@/application/WeeklyLogService";
import {
  channelLabel,
  formatDate,
  formatDateTime,
  humanizeEnum,
  shortHash,
} from "@/components/Format";
import { PrintButton } from "@/components/PrintButton";

export const metadata: Metadata = { title: "Examination Booklet" };
export const dynamic = "force-dynamic";

export default async function TraineeBookletPage() {
  const user = await requirePageUser(["TRAINEE"]);
  const data = await getTraineeBookletData(user.id);
  const {
    eligible,
    requiredMonths,
    requiredWeeks,
    elapsedMonths,
    approvedWeeksCount,
    approvedLogs,
    moduleCoverage,
    verificationHash,
    profile,
    placement,
    now,
  } = data;

  const durationMonths = profile.program.ojetDurationMonths;
  const assessmentCount = placement?.assessmentCount ?? 0;
  const durationGatePassed =
    durationMonths === 12
      ? elapsedMonths >= 8
      : approvedWeeksCount >= 26 || elapsedMonths >= 6;

  const gates = [
    {
      label: durationMonths === 12 ? "Minimum 8 Months On The 12-Month Track" : "Full 6-Month (26-Week) Attachment Completion",
      passed: durationGatePassed,
      detail:
        durationMonths === 12
          ? `${elapsedMonths} full month${elapsedMonths === 1 ? "" : "s"} elapsed since placement start (${formatDate(placement?.startDate)}).`
          : `${approvedWeeksCount} approved week${approvedWeeksCount === 1 ? "" : "s"} · ${elapsedMonths} full month${elapsedMonths === 1 ? "" : "s"} elapsed.`,
    },
    {
      label: "At Least 2 Completed Assessments",
      passed: assessmentCount >= 2,
      detail: `${assessmentCount} of 2 minimum assessment${assessmentCount === 1 ? "" : "s"} recorded by your coordinator.`,
    },
    {
      label: "Exam Fee Clearance Confirmed",
      passed: profile.examFeeCleared,
      detail: profile.examFeeCleared
        ? "Exam fee clearance has been confirmed by your coordinator."
        : "Your coordinator must confirm the exam fee has been cleared.",
    },
    {
      label: "Confirmed Active Or Completed Placement",
      passed: Boolean(placement && (placement.status === "ACTIVE" || placement.status === "COMPLETED")),
      detail: placement
        ? `${placement.hostOrg.canonicalName} · ${humanizeEnum(placement.status)}`
        : "No confirmed placement is on record yet.",
    },
    {
      label: "ZIMDEF Indemnity Confirmed",
      passed: Boolean(placement?.zimdefIndemnityConfirmedAt),
      detail: placement?.zimdefIndemnityConfirmedAt
        ? `Confirmed ${formatDateTime(placement.zimdefIndemnityConfirmedAt)} UTC.`
        : "The supervisor confirms the ZIMDEF indemnity when confirming Week 1.",
    },
  ];

  return (
    <div className="oj-stack-lg">
      <header className="oj-page-header oj-no-print" style={{ marginBottom: 0 }}>
        <div>
          <span className="oj-eyebrow">HEXCO Examination Clearance</span>
          <h1 className="oj-page-title" style={{ marginTop: 6 }}>Examination Booklet</h1>
          <p className="oj-page-subtitle">
            The print-ready A4 booklet carries your placement record, module coverage matrix, and every approved weekly entry with its supervisor signature hash.
          </p>
        </div>
        <div className="oj-row">
          {eligible ? (
            <PrintButton />
          ) : (
            <span className="oj-badge oj-badge-warning"><Lock size={12} aria-hidden="true" /> Locked Until Gates Clear</span>
          )}
        </div>
      </header>

      {!eligible ? (
        <>
          <section className="oj-card oj-card-pad" aria-labelledby="gate-status-heading">
            <div className="oj-row" style={{ alignItems: "flex-start" }}>
              <span className="oj-empty-icon" aria-hidden="true"><Lock size={22} /></span>
              <div className="oj-grow">
                <h2 className="oj-section-title" id="gate-status-heading">Booklet Not Yet Eligible</h2>
                <p className="oj-secondary-ink oj-small" style={{ marginTop: 4 }}>
                  The booklet unlocks when every gate below passes. Approved weeks continue to count toward your module matrix while you wait.
                </p>
              </div>
            </div>
            <div className="oj-stack-sm" style={{ marginTop: 18 }}>
              {gates.map((gate) => (
                <div
                  key={gate.label}
                  className="oj-row-start"
                  style={{
                    padding: "12px 14px",
                    border: "1px solid var(--color-border)",
                    borderRadius: "var(--radius-md)",
                    background: gate.passed ? "var(--color-success-soft)" : "var(--color-warning-soft)",
                  }}
                >
                  {gate.passed ? (
                    <CheckCircle2 size={20} aria-hidden="true" style={{ color: "var(--color-success)", flex: "none", marginTop: 2 }} />
                  ) : (
                    <Circle size={20} aria-hidden="true" style={{ color: "var(--color-warning)", flex: "none", marginTop: 2 }} />
                  )}
                  <div className="oj-grow">
                    <div className="oj-strong">{gate.label}</div>
                    <div className="oj-small oj-secondary-ink">{gate.detail}</div>
                  </div>
                  <span className={`oj-badge oj-badge-${gate.passed ? "success" : "warning"}`}>
                    {gate.passed ? "Cleared" : "Pending"}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="oj-card oj-card-pad" aria-labelledby="booklet-progress-heading">
            <div className="oj-row-between" style={{ alignItems: "flex-start", gap: 16 }}>
              <div>
                <h2 className="oj-section-title" id="booklet-progress-heading">Progress Snapshot</h2>
                <p className="oj-section-subtitle">Approved Weeks And Module Coverage Are Counted Only From Signed Entries</p>
              </div>
              <span className="oj-badge oj-badge-neutral">{durationMonths === 12 ? "12-Month Track" : "6-Month Track"}</span>
            </div>
            <div className="oj-grid-4" style={{ marginTop: 16 }}>
              <div className="oj-card oj-stat-card">
                <span className="oj-stat-label">Approved Weeks</span>
                <span className="oj-stat-value oj-stat-value-sm">{approvedWeeksCount}<span className="oj-muted" style={{ fontSize: 16 }}> / {requiredWeeks}</span></span>
                <span className="oj-stat-hint">Signed By Supervisor</span>
              </div>
              <div className="oj-card oj-stat-card">
                <span className="oj-stat-label">Elapsed Months</span>
                <span className="oj-stat-value oj-stat-value-sm">{elapsedMonths}<span className="oj-muted" style={{ fontSize: 16 }}> / {requiredMonths} Min</span></span>
                <span className="oj-stat-hint">From Placement Start Date</span>
              </div>
              <div className="oj-card oj-stat-card">
                <span className="oj-stat-label">Assessments</span>
                <span className="oj-stat-value oj-stat-value-sm">{assessmentCount}<span className="oj-muted" style={{ fontSize: 16 }}> / 2 Min</span></span>
                <span className="oj-stat-hint">Recorded By Coordinator</span>
              </div>
              <div className="oj-card oj-stat-card">
                <span className="oj-stat-label">Exam Fee</span>
                <span className="oj-stat-value oj-stat-value-sm" style={{ fontSize: 20, lineHeight: 1.3 }}>{profile.examFeeCleared ? "Cleared" : "Pending"}</span>
                <span className="oj-stat-hint">Coordinator Confirmation</span>
              </div>
            </div>
            <div className="oj-row" style={{ marginTop: 20 }}>
              <Link href="/trainee/logbook" className="oj-btn oj-btn-primary">
                <BookOpenCheck size={16} aria-hidden="true" /> Continue Weekly Logbook
              </Link>
              {placement ? <Link href="/trainee/placement" className="oj-btn oj-btn-secondary">Placement Details</Link> : null}
            </div>
          </section>

          {moduleCoverage.length > 0 ? (
            <section className="oj-card" aria-labelledby="module-preview-heading">
              <div className="oj-card-header">
                <div>
                  <h2 className="oj-section-title" id="module-preview-heading">Module Coverage Preview</h2>
                  <p className="oj-section-subtitle">Which HEXCO Modules Your Approved Weeks Already Evidence</p>
                </div>
              </div>
              <div className="oj-card-body">
                <div className="oj-check-grid">
                  {moduleCoverage.map((coverage) => (
                    <div
                      key={coverage.module}
                      className="oj-row-between"
                      style={{
                        padding: "10px 12px",
                        border: "1px solid var(--color-border)",
                        borderRadius: "var(--radius-md)",
                        background: coverage.covered ? "var(--color-success-soft)" : "var(--color-surface-muted)",
                      }}
                    >
                      <span className="oj-small oj-strong">{coverage.module}</span>
                      <span className={`oj-badge oj-badge-${coverage.covered ? "success" : "neutral"}`}>
                        {coverage.covered ? `W${coverage.weeks.map((week) => String(week).padStart(2, "0")).join(", W")}` : "Not Yet Covered"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          <div className="oj-alert oj-alert-info oj-no-print" role="note">
            <ShieldCheck size={20} aria-hidden="true" />
            <div className="oj-alert-body">
              <div className="oj-alert-title">Why The Gates Exist</div>
              <p>
                A booklet is only examinable when the polytechnic can prove duration, assessment, exam-fee clearance, and ZIMDEF indemnity. Missing values are confirmed by your coordinator, not self-entered.
              </p>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="oj-row oj-no-print oj-row-between">
            <Link href="/trainee/logbook" className="oj-btn oj-btn-secondary">
              <BookOpenCheck size={16} aria-hidden="true" /> Back To Logbook
            </Link>
            <PrintButton label="Print Booklet (A4)" />
          </div>

          <article className="oj-booklet" aria-labelledby="booklet-title">
            <header className="oj-booklet-cover">
              <div className="oj-row-between" style={{ alignItems: "flex-start", marginBottom: 16 }}>
                <div className="oj-row" style={{ gap: 10 }}>
                  <BrandMark size={48} />
                  <div>
                    <div className="oj-strong">Smart OJET</div>
                    <div className="oj-xs oj-muted">Placement Ledger &amp; Digital Logbook</div>
                  </div>
                </div>
                <span className="oj-badge oj-badge-success"><BadgeCheck size={13} aria-hidden="true" /> Examinable Booklet</span>
              </div>
              <span className="oj-eyebrow">On-Job Education Training · Examination Record</span>
              <h1 id="booklet-title" style={{ marginTop: 8 }}>OJET Examination Booklet</h1>
              <p className="oj-secondary-ink oj-small" style={{ marginTop: 8 }}>
                Issued to {profile.user.fullName} for the {durationMonths}-month attachment track ({requiredWeeks} weeks). Only supervisor-approved weekly entries are included and each is cryptographically hashed.
              </p>
              <dl className="oj-booklet-meta">
                <div><dt>Trainee</dt><dd>{profile.user.fullName}</dd></div>
                <div><dt>Candidate No.</dt><dd className="oj-mono">{profile.regNumber}</dd></div>
                <div><dt>Programme</dt><dd>{profile.program.title}</dd></div>
                <div><dt>Intake</dt><dd>{profile.intake.label}</dd></div>
                <div><dt>Study Mode</dt><dd>{humanizeEnum(profile.studyMode)}</dd></div>
                <div><dt>Host Organisation</dt><dd>{placement?.hostOrg.canonicalName || "Not Recorded"}</dd></div>
                <div><dt>Branch</dt><dd>{placement ? `${placement.hostOrg.branchCity}, ${placement.hostOrg.province}` : "Not Recorded"}</dd></div>
                <div><dt>Placement Start</dt><dd>{formatDate(placement?.startDate)}</dd></div>
                <div><dt>Source Channel</dt><dd>{placement ? channelLabel(placement.sourceChannel) : "Not Recorded"}</dd></div>
                <div><dt>Supervisor</dt><dd>{placement?.supervisorName || "Not Recorded"}</dd></div>
                <div><dt>Generated</dt><dd>{formatDateTime(now)} UTC</dd></div>
              </dl>
            </header>

            <section className="oj-booklet-section" aria-labelledby="booklet-summary-heading">
              <h2 id="booklet-summary-heading">1. Placement &amp; Clearance Summary</h2>
              <dl className="oj-dl">
                <dt>Placement Status</dt>
                <dd>{placement ? humanizeEnum(placement.status) : "Not Recorded"} · Confirmed {placement?.confirmedAt ? formatDateTime(placement.confirmedAt) : "—"} UTC</dd>
                <dt>ZIMDEF Indemnity</dt>
                <dd>
                  Confirmed {placement?.zimdefIndemnityConfirmedAt ? formatDateTime(placement.zimdefIndemnityConfirmedAt) : "—"} UTC
                  {placement?.zimdefIndemnityUrl ? ` · Reference ${placement.zimdefIndemnityUrl}` : ""}
                </dd>
                <dt>Duration Gate</dt>
                <dd>{elapsedMonths} full month{elapsedMonths === 1 ? "" : "s"} elapsed against a {requiredMonths}-month minimum on the {durationMonths}-month track</dd>
                <dt>Approved Weeks</dt>
                <dd>{approvedWeeksCount} approved of {requiredWeeks} weeks in the programme</dd>
                <dt>Assessments</dt>
                <dd>{assessmentCount} recorded (minimum 2)</dd>
                <dt>Exam Fee Clearance</dt>
                <dd>{profile.examFeeCleared ? "Cleared and confirmed by coordinator" : "Not Cleared"}</dd>
                <dt>Examination Modules</dt>
                <dd>{asStringArray(profile.program.modulesJson).join(" · ")}</dd>
              </dl>
            </section>

            <section className="oj-booklet-section" aria-labelledby="booklet-matrix-heading">
              <h2 id="booklet-matrix-heading">2. Module Coverage Matrix</h2>
              {moduleCoverage.length === 0 ? (
                <p className="oj-secondary-ink oj-small">No modules are configured for this programme.</p>
              ) : (
                <div className="oj-table-wrap">
                  <table className="oj-table">
                    <thead>
                      <tr>
                        <th scope="col">HEXCO Module</th>
                        <th scope="col">Approved Weeks Evidencing Module</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {moduleCoverage.map((coverage) => (
                        <tr key={coverage.module}>
                          <td data-label="HEXCO Module"><strong>{coverage.module}</strong></td>
                          <td data-label="Approved Weeks" className="oj-mono">
                            {coverage.weeks.length > 0
                              ? coverage.weeks.map((week) => `W${String(week).padStart(2, "0")}`).join(", ")
                              : "—"}
                          </td>
                          <td data-label="Status">
                            <span className={`oj-badge oj-badge-${coverage.covered ? "success" : "warning"}`}>
                              {coverage.covered ? "Covered" : "Not Yet Covered"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="oj-xs oj-muted" style={{ marginTop: 8 }}>
                A module is marked covered when at least one approved weekly entry tags it. The matrix is generated from signed entries only.
              </p>
            </section>

            <section className="oj-booklet-section" aria-labelledby="booklet-entries-heading">
              <h2 id="booklet-entries-heading">3. Approved Weekly Entries</h2>
              {approvedLogs.length === 0 ? (
                <div className="oj-empty">
                  <span className="oj-empty-icon" aria-hidden="true"><FileCheck2 size={22} /></span>
                  <h3>No Approved Weeks Yet</h3>
                  <p>Approved weeks will appear here automatically once your supervisor signs them through the weekly batch magic link.</p>
                </div>
              ) : (
                approvedLogs.map((log) => {
                  const moduleTags = asStringArray(log.moduleTagsJson);
                  const evidenceUrls = asStringArray(log.evidenceUrlsJson);
                  return (
                    <article className="oj-week-entry" key={log.id}>
                      <div className="oj-row-between" style={{ alignItems: "flex-start" }}>
                        <div>
                          <h3>Week {log.weekNumber} · {humanizeEnum(log.workStatus)}</h3>
                          <div className="oj-week-meta">
                            <span>{formatDate(log.startDate)} – {formatDate(log.endDate)}</span>
                            <span>{log.daysAttended} Day{log.daysAttended === 1 ? "" : "s"} Attended</span>
                            <span>Modules: {moduleTags.length > 0 ? moduleTags.join(", ") : "Not Applicable"}</span>
                          </div>
                        </div>
                        <span className="oj-badge oj-badge-success"><CheckCircle2 size={12} aria-hidden="true" /> Approved</span>
                      </div>

                      <div className="oj-stack-sm" style={{ marginTop: 10 }}>
                        <div>
                          <div className="oj-xs oj-muted oj-strong" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Work Summary</div>
                          <p className="oj-small" style={{ marginTop: 3 }}>{log.summary}</p>
                        </div>
                        <div className="oj-grid-2">
                          <div>
                            <div className="oj-xs oj-muted oj-strong" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Tools &amp; Equipment Used</div>
                            <p className="oj-small" style={{ marginTop: 3 }}>{log.toolsUsed || "Not Applicable"}</p>
                          </div>
                          <div>
                            <div className="oj-xs oj-muted oj-strong" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Lesson Learned</div>
                            <p className="oj-small" style={{ marginTop: 3 }}>{log.lessonLearned || "Not Recorded"}</p>
                          </div>
                        </div>
                        {log.supervisorComment ? (
                          <div>
                            <div className="oj-xs oj-muted oj-strong" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Supervisor Comment</div>
                            <p className="oj-small" style={{ marginTop: 3 }}>{log.supervisorComment}</p>
                          </div>
                        ) : null}
                        {evidenceUrls.length > 0 ? (
                          <div className="oj-small">
                            <span className="oj-muted">Evidence: </span>
                            {evidenceUrls.map((url, index) => (
                              <span key={`${url}-${index}`}>
                                {index > 0 ? " · " : ""}
                                <a href={url} target="_blank" rel="noreferrer">Attachment {index + 1}</a>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      <hr className="oj-divider" style={{ margin: "12px 0" }} />
                      <div className="oj-row-between oj-xs oj-muted" style={{ gap: 8 }}>
                        <span>
                          Signed by <strong className="oj-secondary-ink">{log.approvedByName || placement?.supervisorName || "Supervisor"}</strong>
                          {log.approvedAt ? ` on ${formatDateTime(log.approvedAt)} UTC` : ""}
                        </span>
                        <span className="oj-hash" title={log.approvedHash ?? undefined}>
                          SHA-256 {shortHash(log.approvedHash, 40)}
                        </span>
                      </div>
                    </article>
                  );
                })
              )}
            </section>

            <footer className="oj-booklet-footer">
              <div className="oj-row-between" style={{ alignItems: "flex-start", gap: 16 }}>
                <div>
                  <div className="oj-eyebrow">4. Verification Footer</div>
                  <p className="oj-small oj-secondary-ink" style={{ marginTop: 6, maxWidth: "72ch" }}>
                    Each approved week is hashed from its canonical content with SHA-256 and stored with the approving supervisor&apos;s name, email, timestamp, IP address, and browser user agent. The booklet verification hash below combines your candidate number with every approved week hash.
                  </p>
                </div>
                <ShieldCheck size={24} aria-hidden="true" style={{ color: "var(--color-primary)", flex: "none" }} />
              </div>
              <div style={{ marginTop: 12 }}>
                <div className="oj-xs oj-muted oj-strong" style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Booklet Verification Hash</div>
                <div className="oj-hash" style={{ marginTop: 4 }}>{verificationHash}</div>
              </div>
              <div className="oj-row-between oj-xs oj-muted" style={{ marginTop: 16 }}>
                <span>Generated by Smart OJET on {formatDateTime(now)} UTC</span>
                <span className="oj-mono">Candidate No. {profile.regNumber}</span>
              </div>
            </footer>
          </article>
        </>
      )}
    </div>
  );
}
