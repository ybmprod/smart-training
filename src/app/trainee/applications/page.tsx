import type { Metadata } from "next";
import Link from "next/link";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import { getTraineeDashboardData } from "@/application/PlacementService";
import { tierLabel, tierTone } from "@/components/Format";
import { ApplicationsWorkspace } from "@/components/trainee/ApplicationsWorkspace";

export const metadata: Metadata = { title: "Applications" };
export const dynamic = "force-dynamic";

export default async function TraineeApplicationsPage() {
  const user = await requirePageUser(["TRAINEE"]);
  const data = await getTraineeDashboardData(user.id);
  const { profile, evaluation, applications, eligibleQuotas, activeApplicationsCount } = data;

  return (
    <div className="oj-stack-xl">
      <header className="oj-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="oj-eyebrow">Three-Channel Tracker</span>
          <h1 className="oj-page-title" style={{ marginTop: 6 }}>Applications</h1>
          <p className="oj-page-subtitle">
            Every channel counts toward the same active cap. Record what you have submitted, keep external applications checked in, and start Week 1 the moment a host says yes.
          </p>
        </div>
        <div className="oj-row">
          <span className={`oj-badge oj-badge-${tierTone(evaluation.tier)}`}>{tierLabel(evaluation.tier)}</span>
          <Link href="/trainee/placement" className="oj-btn oj-btn-secondary oj-btn-sm">Week 1 Confirmation</Link>
        </div>
      </header>

      <ApplicationsWorkspace
        quotas={eligibleQuotas.map((entry) => ({
          quotaId: entry.quota.id,
          hostName: entry.hostName,
          branchCity: entry.quota.branchCity,
          province: entry.quota.province,
          supervisorName: entry.supervisorName,
          openSeats: entry.openSeats,
          totalSeats: entry.quota.totalSeats,
          score: entry.score,
          isCohort: entry.isCohort,
          averageResponseDays: entry.averageResponseDays,
        }))}
        applications={applications.map((application) => ({
          id: application.id,
          channel: application.channel,
          orgNameRaw: application.orgNameRaw,
          branchCityRaw: application.branchCityRaw,
          externalRef: application.externalRef,
          recipientName: application.recipientName,
          coverNote: application.coverNote,
          evidenceUrl: application.evidenceUrl,
          status: application.status,
          submittedAt: application.submittedAt.toISOString(),
          submittedDate: application.submittedDate?.toISOString() ?? null,
          expiresAt: application.expiresAt?.toISOString() ?? null,
          lastCheckedInAt: application.lastCheckedInAt?.toISOString() ?? null,
          declineReason: application.declineReason,
          needsCheckIn: application.needsCheckIn,
        }))}
        activeCount={activeApplicationsCount}
        maxActive={evaluation.maxActiveApplications}
        tier={evaluation.tier}
        preferredCity={profile.preferredCity}
        province={profile.province}
      />
    </div>
  );
}
