import type { Metadata } from "next";
import {
  Building2,
  ClipboardList,
  GraduationCap,
  MapPinned,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import { getBoardAdminOverview } from "@/application/CoordinatorService";
import {
  formatDate,
  formatDateTime,
  humanizeEnum,
  postureLabel,
  postureTone,
} from "@/components/Format";

export const metadata: Metadata = { title: "Board Admin Overview" };
export const dynamic = "force-dynamic";

export default async function BoardAdminPage() {
  await requirePageUser(["BOARD_ADMIN"]);
  const overview = await getBoardAdminOverview(new Date());
  const { totals, polytechnics, programmeShortages, audits, posture } = overview;
  const configuredCount = posture.filter((item) => item.status === "configured").length;
  const gatedCount = posture.filter((item) => item.status === "gated").length;
  const plannedCount = posture.filter((item) => item.status === "planned").length;

  return (
    <div className="oj-stack-xl">
      <header className="oj-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="oj-eyebrow">National Oversight · {formatDate(overview.now)}</span>
          <h1 className="oj-page-title" style={{ marginTop: 6 }}>
            Board Admin Overview
          </h1>
          <p className="oj-page-subtitle">
            Read-only placement totals, shortage pressure across programmes and provinces, the live security posture,
            and the append-only audit trail of privileged actions.
          </p>
        </div>
        <span className="oj-badge oj-badge-neutral">
          <ShieldCheck size={13} aria-hidden="true" /> {configuredCount} Controls Configured
        </span>
      </header>

      <section className="oj-grid oj-grid-4" aria-label="National Totals">
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Registered Users</span>
          <span className="oj-stat-value">{totals.userCount}</span>
          <span className="oj-stat-hint">{totals.traineeCount} Trainee Profile{totals.traineeCount === 1 ? "" : "s"}</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Placed Or Self-Placed</span>
          <span className="oj-stat-value oj-stat-success">{totals.placedOrSelfPlacedCount}</span>
          <span className="oj-stat-hint">{totals.unplacedCount} Still Unplaced</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Total Verified Shortage</span>
          <span className={`oj-stat-value ${totals.totalShortage > 0 ? "oj-stat-danger" : "oj-stat-success"}`}>
            {totals.totalShortage}
          </span>
          <span className="oj-stat-hint">Unplaced Minus Open Verified Seats</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Pending Host Verification</span>
          <span className={`oj-stat-value ${totals.pendingVerificationCount > 0 ? "oj-stat-warning" : "oj-stat-success"}`}>
            {totals.pendingVerificationCount}
          </span>
          <span className="oj-stat-hint">Awaiting Supervisor Magic-Link Confirmation</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Approved Weekly Logs</span>
          <span className="oj-stat-value">{totals.approvedLogCount}</span>
          <span className="oj-stat-hint">Hashed, Signed, And Locked</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Verified Host Organisations</span>
          <span className="oj-stat-value">{totals.verifiedHostCount}</span>
          <span className="oj-stat-hint">Eligible For In-System Quotas</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Open Quotas</span>
          <span className="oj-stat-value">{totals.openQuotaCount}</span>
          <span className="oj-stat-hint">Host Seats With Status Open</span>
        </div>
        <div className="oj-card oj-stat-card">
          <span className="oj-stat-label">Polytechnics</span>
          <span className="oj-stat-value">{polytechnics.length}</span>
          <span className="oj-stat-hint">Registered In The Ledger</span>
        </div>
      </section>

      <section className="oj-card" aria-labelledby="polytechnics-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="polytechnics-heading">
              Polytechnics
            </h2>
            <p className="oj-section-subtitle">Registered institutions, locations, and account counts.</p>
          </div>
          <span className="oj-badge oj-badge-neutral">
            <Building2 size={13} aria-hidden="true" /> {polytechnics.length} Institution{polytechnics.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="oj-card-body">
          {polytechnics.length === 0 ? (
            <div className="oj-empty">
              <span className="oj-empty-icon" aria-hidden="true">
                <GraduationCap size={22} />
              </span>
              <h3>No Polytechnics Registered</h3>
              <p>Polytechnic records appear here once the ledger is seeded or institutions are added.</p>
            </div>
          ) : (
            <div className="oj-table-wrap">
              <table className="oj-table">
                <thead>
                  <tr>
                    <th scope="col">Polytechnic</th>
                    <th scope="col">City</th>
                    <th scope="col">Province</th>
                    <th scope="col" className="oj-num">Trainee Profiles</th>
                    <th scope="col" className="oj-num">All Accounts</th>
                  </tr>
                </thead>
                <tbody>
                  {polytechnics.map((polytechnic) => (
                    <tr key={polytechnic.id}>
                      <td data-label="Polytechnic"><span className="oj-strong">{polytechnic.name}</span></td>
                      <td data-label="City">{polytechnic.city}</td>
                      <td data-label="Province">{polytechnic.province}</td>
                      <td data-label="Trainee Profiles" className="oj-num oj-mono">{polytechnic.traineeCount}</td>
                      <td data-label="All Accounts" className="oj-num oj-mono">{polytechnic.userCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="oj-card" aria-labelledby="programme-shortage-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="programme-shortage-heading">
              Programme Shortage Pressure
            </h2>
            <p className="oj-section-subtitle">
              Aggregated across intakes by programme and province so national gaps are visible at a glance.
            </p>
          </div>
          <span className="oj-badge oj-badge-neutral">
            <MapPinned size={13} aria-hidden="true" /> {programmeShortages.length} Group{programmeShortages.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="oj-card-body">
          {programmeShortages.length === 0 ? (
            <div className="oj-empty">
              <span className="oj-empty-icon" aria-hidden="true">
                <MapPinned size={22} />
              </span>
              <h3>No Shortage Data Yet</h3>
              <p>Shortage rows appear once unplaced trainees and verified quotas exist for the same programme and intake.</p>
            </div>
          ) : (
            <div className="oj-table-wrap">
              <table className="oj-table">
                <thead>
                  <tr>
                    <th scope="col">Programme</th>
                    <th scope="col">Province</th>
                    <th scope="col" className="oj-num">Unplaced</th>
                    <th scope="col" className="oj-num">Open Verified Seats</th>
                    <th scope="col" className="oj-num">Shortage</th>
                  </tr>
                </thead>
                <tbody>
                  {programmeShortages.map((row) => (
                    <tr key={`${row.programCode}|${row.level}|${row.province}`}>
                      <td data-label="Programme">
                        <div className="oj-strong">{row.programTitle}</div>
                      </td>
                      <td data-label="Province">{row.province}</td>
                      <td data-label="Unplaced" className="oj-num oj-mono">{row.unplaced}</td>
                      <td data-label="Open Verified Seats" className="oj-num oj-mono">{row.seats}</td>
                      <td data-label="Shortage" className="oj-num">
                        {row.shortage > 0 ? (
                          <span className="oj-badge oj-badge-danger">{row.shortage}</span>
                        ) : (
                          <span className="oj-muted">0</span>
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

      <section className="oj-card" aria-labelledby="posture-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="posture-heading">
              Security &amp; Delivery Posture
            </h2>
            <p className="oj-section-subtitle">
              Live state of each control. Planned items are shown honestly with no fake toggles.
            </p>
          </div>
          <div className="oj-row" style={{ gap: 6 }}>
            <span className="oj-badge oj-badge-success">{configuredCount} Configured</span>
            <span className="oj-badge oj-badge-warning">{gatedCount} Gated</span>
            <span className="oj-badge oj-badge-info">{plannedCount} Planned</span>
          </div>
        </div>
        <div className="oj-card-body">
          <div className="oj-check-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
            {posture.map((item) => (
              <div
                key={item.key}
                className="oj-card oj-card-pad"
                style={{ background: "var(--color-surface-muted)", display: "flex", flexDirection: "column", gap: 6 }}
              >
                <div className="oj-row-between" style={{ alignItems: "flex-start" }}>
                  <span className="oj-small oj-strong">{item.label}</span>
                  <span className={`oj-badge oj-badge-${postureTone(item.status)}`}>{postureLabel(item.status)}</span>
                </div>
                <p className="oj-xs oj-muted">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="oj-card" aria-labelledby="audit-heading">
        <div className="oj-card-header">
          <div>
            <h2 className="oj-section-title" id="audit-heading">
              Audit Trail · Latest 40 Snapshots
            </h2>
            <p className="oj-section-subtitle">
              Append-only record of approvals, reopenings, supervisor reassignments, compliance updates, imports, and
              exports.
            </p>
          </div>
          <span className="oj-badge oj-badge-neutral">
            <ScrollText size={13} aria-hidden="true" /> Append-Only
          </span>
        </div>
        <div className="oj-card-body">
          {audits.length === 0 ? (
            <div className="oj-empty">
              <span className="oj-empty-icon" aria-hidden="true">
                <ClipboardList size={22} />
              </span>
              <h3>No Audit Snapshots Yet</h3>
              <p>Sensitive actions append a snapshot here automatically as soon as they happen.</p>
            </div>
          ) : (
            <div className="oj-table-wrap">
              <table className="oj-table">
                <thead>
                  <tr>
                    <th scope="col">When</th>
                    <th scope="col">Action</th>
                    <th scope="col">Entity</th>
                    <th scope="col">Actor</th>
                    <th scope="col">Payload Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {audits.map((audit) => (
                    <tr key={audit.id}>
                      <td data-label="When">
                        <span className="oj-small">{formatDateTime(audit.createdAt)}</span>
                        <div className="oj-xs oj-muted">UTC</div>
                      </td>
                      <td data-label="Action">
                        <span className="oj-badge oj-badge-neutral">{humanizeEnum(audit.action)}</span>
                        {audit.outcome && audit.outcome !== "SUCCESS" ? (
                          <div className="oj-xs oj-muted" style={{ marginTop: 4 }}>Outcome: {humanizeEnum(audit.outcome)}</div>
                        ) : null}
                      </td>
                      <td data-label="Entity">
                        <div className="oj-small">{humanizeEnum(audit.entityType)}</div>
                        <div className="oj-xs oj-muted oj-mono oj-wrap-anywhere">{audit.entityId.slice(0, 18)}</div>
                      </td>
                      <td data-label="Actor">
                        <div className="oj-small">{audit.actorLabel || "System"}</div>
                        {audit.actorRole ? <div className="oj-xs oj-muted">{humanizeEnum(audit.actorRole)}</div> : null}
                      </td>
                      <td data-label="Payload Summary">
                        <span className="oj-xs oj-muted oj-mono oj-wrap-anywhere">{audit.summary}</span>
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
