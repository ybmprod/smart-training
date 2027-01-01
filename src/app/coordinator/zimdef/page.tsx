import type { Metadata } from "next";
import { Download, FileSpreadsheet, ShieldCheck } from "lucide-react";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import { getZimdefRoster } from "@/application/CoordinatorService";
import { formatDate, humanizeEnum, placementRecordLabel, placementStatusTone } from "@/components/Format";

export const metadata: Metadata = { title: "ZIMDEF Roster" };
export const dynamic = "force-dynamic";

export default async function CoordinatorZimdefPage() {
  await requirePageUser(["COORDINATOR"]);
  const roster = await getZimdefRoster();
  const avgAssessments =
    roster.length > 0 ? (roster.reduce((sum, row) => sum + row.assessmentCount, 0) / roster.length).toFixed(1) : "0.0";
  const clearedCount = roster.filter((row) => row.examFeeCleared).length;

  return (
    <div className="oj-stack-xl">
      <header className="oj-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="oj-eyebrow">ZIMDEF Reporting</span>
          <h1 className="oj-page-title" style={{ marginTop: 6 }}>
            ZIMDEF Roster
          </h1>
          <p className="oj-page-subtitle">
            Full-time trainees on Active or Completed placements with a supervisor-confirmed ZIMDEF indemnity. Export
            writes an audit snapshot of who exported and how many rows were included.
          </p>
        </div>
        <a href="/api/coordinator/zimdef" className="oj-btn oj-btn-primary" download>
          <Download size={16} aria-hidden="true" /> Export ZIMDEF Roster
        </a>
      </header>

      <section className="oj-grid oj-grid-4" aria-label="ZIMDEF Roster Summary">
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Eligible Full-Time Trainees</span>
          <span className="oj-stat-value">{roster.length}</span>
          <span className="oj-stat-hint">Active Or Completed With Confirmed Indemnity</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Exam Fees Cleared</span>
          <span className="oj-stat-value oj-stat-success">{clearedCount}</span>
          <span className="oj-stat-hint">Coordinator-Confirmed Clearance</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Average Assessments</span>
          <span className="oj-stat-value">{avgAssessments}</span>
          <span className="oj-stat-hint">Minimum 2 Required For Booklet Eligibility</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">CSV Format</span>
          <span className="oj-stat-value oj-stat-value-sm" style={{ fontSize: 18 }}>UTF-8</span>
          <span className="oj-stat-hint">CRLF · Quote-Safe · Formula-Neutralised</span>
        </div>
      </section>

      <section className="oj-card" aria-labelledby="zimdef-roster-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="zimdef-roster-heading">
              Exportable Roster
            </h2>
            <p className="oj-section-subtitle">
              Only study mode FULL_TIME is included. Part-time and block-release trainees are excluded from this report.
            </p>
          </div>
          <span className="oj-badge oj-badge-neutral">
            <ShieldCheck size={13} aria-hidden="true" /> Indemnity-Confirmed Only
          </span>
        </div>
        <div className="oj-card-body">
          {roster.length === 0 ? (
            <div className="oj-empty">
              <span className="oj-empty-icon" aria-hidden="true">
                <FileSpreadsheet size={22} />
              </span>
              <h3>No Eligible Trainees Yet</h3>
              <p>
                The roster fills once full-time trainees have an Active placement and their supervisor has confirmed the
                ZIMDEF indemnity through the Week 1 magic link.
              </p>
            </div>
          ) : (
            <div className="oj-table-wrap">
              <table className="oj-table">
                <thead>
                  <tr>
                    <th scope="col">Trainee</th>
                    <th scope="col">Programme</th>
                    <th scope="col">Host</th>
                    <th scope="col">Placement</th>
                    <th scope="col">ZIMDEF Confirmed</th>
                    <th scope="col" className="oj-num">Assessments</th>
                    <th scope="col">Exam Fee</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map((row) => (
                    <tr key={row.traineeId}>
                      <td data-label="Trainee">
                        <div className="oj-strong">{row.traineeName}</div>
                        <div className="oj-xs oj-muted oj-mono">{row.regNumber}</div>
                        <div className="oj-xs oj-muted">{humanizeEnum(row.studyMode)}</div>
                      </td>
                      <td data-label="Programme">
                        <div className="oj-strong">{row.programTitle}</div>
                      </td>
                      <td data-label="Host">
                        <div className="oj-strong">{row.hostName}</div>
                        <div className="oj-xs oj-muted">
                          {row.branchCity}, {row.province}
                        </div>
                      </td>
                      <td data-label="Placement">
                        <span className={`oj-badge oj-badge-${placementStatusTone(row.placementStatus)}`}>
                          {placementRecordLabel(row.placementStatus)}
                        </span>
                        <div className="oj-xs oj-muted" style={{ marginTop: 4 }}>
                          Started {formatDate(row.startDate)}
                        </div>
                      </td>
                      <td data-label="ZIMDEF Confirmed">{formatDate(row.zimdefConfirmedAt)}</td>
                      <td data-label="Assessments" className="oj-num oj-mono">{row.assessmentCount}</td>
                      <td data-label="Exam Fee">
                        {row.examFeeCleared ? (
                          <span className="oj-badge oj-badge-success">Cleared</span>
                        ) : (
                          <span className="oj-badge oj-badge-neutral">Not Cleared</span>
                        )}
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
