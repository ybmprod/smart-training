import type { Metadata } from "next";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import { getTraineeLogbookData, asStringArray } from "@/application/WeeklyLogService";
import { LogbookWorkspace, type LogEntry } from "@/components/trainee/LogbookWorkspace";

export const metadata: Metadata = { title: "Logbook" };
export const dynamic = "force-dynamic";

export default async function TraineeLogbookPage() {
  const user = await requirePageUser(["TRAINEE"]);
  const data = await getTraineeLogbookData(user.id);
  const { profile, requiredWeeks, modules, logs, currentWeek } = data;
  const placement = profile.placement;

  const serializedLogs: LogEntry[] = logs.map((log) => ({
    id: log.id,
    weekNumber: log.weekNumber,
    startDate: log.startDate.toISOString(),
    endDate: log.endDate.toISOString(),
    workStatus: log.workStatus,
    daysAttended: log.daysAttended,
    moduleTags: asStringArray(log.moduleTagsJson),
    summary: log.summary,
    toolsUsed: log.toolsUsed,
    lessonLearned: log.lessonLearned,
    evidenceUrls: asStringArray(log.evidenceUrlsJson),
    state: log.state,
    supervisorComment: log.supervisorComment,
    approvedAt: log.approvedAt?.toISOString() ?? null,
    approvedByName: log.approvedByName,
    approvedHash: log.approvedHash,
    updatedAt: log.updatedAt.toISOString(),
  }));

  return (
    <div className="oj-stack-xl">
      <header className="oj-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="oj-eyebrow">Digital Logbook</span>
          <h1 className="oj-page-title" style={{ marginTop: 6 }}>Weekly Logbook</h1>
          <p className="oj-page-subtitle">
            Log each week honestly: task summary, HEXCO modules covered, tools used, and lessons learned. Submit by Friday so your supervisor can review a batch through one magic link.
          </p>
        </div>
        <div className="oj-row">
          <span className="oj-badge oj-badge-neutral">{profile.program.title} · {profile.program.ojetDurationMonths} Months</span>
          <span className="oj-badge oj-badge-neutral">{requiredWeeks} Weeks Required</span>
        </div>
      </header>

      <LogbookWorkspace
        placement={
          placement && placement.status === "ACTIVE"
            ? {
                hostName: placement.hostOrg.canonicalName,
                supervisorName: placement.supervisorName,
                supervisorEmail: placement.supervisorEmail,
                startDate: placement.startDate.toISOString(),
              }
            : null
        }
        modules={modules}
        logs={serializedLogs}
        currentWeek={currentWeek}
        requiredWeeks={requiredWeeks}
      />
    </div>
  );
}
