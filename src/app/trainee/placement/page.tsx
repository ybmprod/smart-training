import type { Metadata } from "next";
import { AlertTriangle, Clock } from "lucide-react";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import {
  getTraineeApplications,
  loadTraineeProfileForUser,
  sweepExpiredApplications,
  sweepExpiredPauses,
} from "@/application/PlacementService";
import { PlacementWorkspace, type ActiveApplicationOption } from "@/components/trainee/PlacementWorkspace";

export const metadata: Metadata = { title: "Placement" };
export const dynamic = "force-dynamic";

const ACTIVE_STATUSES = new Set(["OPEN", "INTERVIEW", "OFFERED"]);

export default async function TraineePlacementPage({
  searchParams,
}: {
  searchParams: Promise<{ applicationId?: string }>;
}) {
  const user = await requirePageUser(["TRAINEE"]);
  const now = new Date();
  await Promise.all([sweepExpiredApplications(now), sweepExpiredPauses(now)]);
  const profile = await loadTraineeProfileForUser(user.id);
  const applications = await getTraineeApplications(user.id, now);
  const { applicationId } = await searchParams;

  const placement = profile.placement;
  const pauseActive =
    Boolean(placement) &&
    placement?.status === "PENDING_HOST_VERIFICATION" &&
    profile.countdownState === "PAUSED" &&
    Boolean(profile.countdownPausedAt) &&
    now.getTime() - (profile.countdownPausedAt?.getTime() ?? 0) < 7 * 86_400_000;
  const pauseExpiresAt =
    placement && profile.countdownPausedAt
      ? new Date(profile.countdownPausedAt.getTime() + 7 * 86_400_000).toISOString()
      : null;

  const activeApplications: ActiveApplicationOption[] = applications
    .filter((application) => ACTIVE_STATUSES.has(application.status))
    .map((application) => ({
      id: application.id,
      orgNameRaw: application.orgNameRaw,
      channel: application.channel,
      branchCityRaw: application.branchCityRaw,
      status: application.status,
    }));

  const placementInfo = placement
    ? {
        id: placement.id,
        status: placement.status,
        hostName: placement.hostOrg.canonicalName,
        branchCity: placement.hostOrg.branchCity,
        province: placement.hostOrg.province,
        sourceChannel: placement.sourceChannel,
        supervisorName: placement.supervisorName,
        supervisorEmail: placement.supervisorEmail,
        startDate: placement.startDate.toISOString(),
        confirmedAt: placement.confirmedAt?.toISOString() ?? null,
        zimdefIndemnityUrl: placement.zimdefIndemnityUrl,
        zimdefIndemnityConfirmedAt: placement.zimdefIndemnityConfirmedAt?.toISOString() ?? null,
        assessmentCount: placement.assessmentCount,
        examFeeCleared: profile.examFeeCleared,
      }
    : null;

  return (
    <div className="oj-stack-xl">
      <header className="oj-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="oj-eyebrow">Week 1 &amp; Placement Record</span>
          <h1 className="oj-page-title" style={{ marginTop: 6 }}>Placement</h1>
          <p className="oj-page-subtitle">
            Start Week 1 when a host accepts you. The supervisor confirms the ZIMDEF indemnity through a zero-login magic link, and the placement becomes active in one transaction.
          </p>
        </div>
        <div className="oj-row">
          <span className="oj-badge oj-badge-neutral">
            <Clock size={12} aria-hidden="true" /> {profile.intake.label}
          </span>
          {profile.countdownState === "PAUSED" ? <span className="oj-badge oj-badge-warning">Countdown Paused</span> : null}
          {profile.countdownState === "STOPPED" ? <span className="oj-badge oj-badge-success">Countdown Stopped</span> : null}
        </div>
      </header>

      {profile.countdownState === "PAUSED" && !pauseActive ? (
        <div className="oj-alert oj-alert-warning" role="status">
          <AlertTriangle size={20} aria-hidden="true" />
          <div className="oj-alert-body">
            <div className="oj-alert-title">Pause Window Expired</div>
            <p>Your countdown resumed. Refreshing this page completes the sweep; you can restart Week 1 below.</p>
          </div>
        </div>
      ) : null}

      <PlacementWorkspace
        placement={placementInfo}
        pauseActive={pauseActive}
        pauseExpiresAt={pauseExpiresAt}
        applications={activeApplications}
        initialApplicationId={applicationId ?? null}
        defaults={{
          supervisorName: "",
          supervisorEmail: "",
          city: profile.preferredCity,
          province: profile.province,
        }}
      />
    </div>
  );
}
