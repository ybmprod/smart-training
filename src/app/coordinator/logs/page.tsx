import type { Metadata } from "next";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import { getCoordinatorLogs } from "@/application/WeeklyLogService";
import { LogsAdminTable, type CoordinatorLogRow } from "@/components/coordinator/LogsAdminTable";

export const metadata: Metadata = { title: "Weekly Logs" };
export const dynamic = "force-dynamic";

export default async function CoordinatorLogsPage() {
  await requirePageUser(["COORDINATOR"]);
  const logs = await getCoordinatorLogs();
  const rows: CoordinatorLogRow[] = logs.map((log) => ({
    id: log.id,
    weekNumber: log.weekNumber,
    state: log.state,
    workStatus: log.workStatus,
    daysAttended: log.daysAttended,
    summary: log.summary,
    supervisorComment: log.supervisorComment,
    approvedAt: log.approvedAt?.toISOString() ?? null,
    approvedByName: log.approvedByName,
    approvedHash: log.approvedHash,
    placementId: log.placementId,
    supervisorName: log.supervisorName,
    hostName: log.hostName,
    traineeName: log.traineeName,
    regNumber: log.regNumber,
    programTitle: log.programTitle,
    programCode: log.programCode,
    updatedAt: log.updatedAt.toISOString(),
  }));
  const approvedCount = rows.filter((row) => row.state === "APPROVED").length;
  const submittedCount = rows.filter((row) => row.state === "SUBMITTED").length;
  const changesCount = rows.filter((row) => row.state === "CHANGES_REQUESTED").length;

  return (
    <div className="oj-stack-xl">
      <header className="oj-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="oj-eyebrow">Weekly Logbook Oversight</span>
          <h1 className="oj-page-title" style={{ marginTop: 6 }}>
            Weekly Logs
          </h1>
          <p className="oj-page-subtitle">
            Monitor every submitted, returned, and approved week. Approved weeks are signed and read-only; only a
            coordinator or board admin can reopen one, and doing so snapshots the prior row first.
          </p>
        </div>
        <div className="oj-row">
          <span className="oj-badge oj-badge-info">{submittedCount} Submitted</span>
          <span className="oj-badge oj-badge-success">{approvedCount} Approved</span>
          <span className="oj-badge oj-badge-warning">{changesCount} Changes Requested</span>
        </div>
      </header>

      <section className="oj-card oj-card-pad" aria-label="Weekly Log Controls">
        <LogsAdminTable logs={rows} />
      </section>
    </div>
  );
}
