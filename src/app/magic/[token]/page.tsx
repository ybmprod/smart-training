import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { loadMagicLinkView } from "@/application/MagicLinkService";
import { WeekOneConfirmCard, type WeekOneMagicView } from "@/components/magic/WeekOneConfirmCard";
import { WeeklyBatchReview, type WeeklyBatchViewProps } from "@/components/magic/WeeklyBatchReview";
import { QuotaReconfirmCard, type QuotaMagicView } from "@/components/magic/QuotaReconfirmCard";
import { formatDateTime } from "@/components/Format";

export const metadata: Metadata = {
  title: "Secure Supervisor Action",
  robots: { index: false, follow: false, nocache: true },
};
export const dynamic = "force-dynamic";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="oj-magic-wrap">
      <div className="oj-magic-container">
        <header className="oj-magic-head">
          <Link href="/" className="oj-brand">
            <BrandMark size={42} />
            <span>
              Smart OJET
              <span className="oj-brand-sub">Supervisor Secure Action</span>
            </span>
          </Link>
          <span className="oj-badge oj-badge-neutral"><ShieldCheck size={12} aria-hidden="true" /> Zero-Login Magic Link</span>
        </header>
        {children}
        <footer className="oj-row-between oj-xs oj-muted" style={{ paddingTop: 4 }}>
          <span>Scoped, time-limited, and stored only as a SHA-256 hash. Do not forward this link.</span>
          <Link href="/">Smart OJET Home</Link>
        </footer>
      </div>
    </div>
  );
}

function InvalidLink() {
  return (
    <section className="oj-magic-card" aria-labelledby="invalid-heading">
      <div className="oj-row" style={{ gap: 10, marginBottom: 10 }}>
        <span className="oj-empty-icon" style={{ margin: 0, background: "var(--color-danger-soft)", color: "var(--color-danger)" }} aria-hidden="true">
          <ShieldAlert size={24} />
        </span>
        <div>
          <span className="oj-eyebrow" style={{ color: "var(--color-danger)" }}>Link Not Usable</span>
          <h1 id="invalid-heading" style={{ fontSize: "clamp(22px, 3vw, 28px)", marginTop: 4 }}>This Link Is Invalid Or Expired</h1>
        </div>
      </div>
      <p className="oj-secondary-ink">
        This magic link is invalid, expired, revoked, or has already been used. For your security we do not say which. Please return to the trainee or OJET coordinator who shared it and ask for a fresh link.
      </p>
      <div className="oj-alert oj-alert-info" role="note" style={{ marginTop: 16 }}>
        <ShieldCheck size={18} aria-hidden="true" />
        <div className="oj-alert-body">
          <div className="oj-alert-title">Why Magic Links Stop Working</div>
          <p>Each link is scoped to one action and expiry. Week 1 links are single-use and expire after 7 days. Quota reconfirmation links are single-use. Weekly batch links expire after 7 days. Reassigning a supervisor revokes every unused link for the previous supervisor.</p>
        </div>
      </div>
    </section>
  );
}

export default async function MagicLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const view = await loadMagicLinkView(token);

  if (!view.valid) {
    return (
      <Shell>
        <InvalidLink />
      </Shell>
    );
  }

  if (view.scope === "WEEK1_CONFIRM") {
    const weekOneView: WeekOneMagicView = {
      token,
      expiresAt: view.expiresAt.toISOString(),
      placementId: view.placementId,
      supervisorName: view.supervisorName,
      traineeName: view.traineeName,
      regNumber: view.regNumber,
      programTitle: view.programTitle,
      programCode: view.programCode,
      hostName: view.hostName,
      branchCity: view.branchCity,
      sourceChannel: view.sourceChannel,
      startedAt: view.startedAt.toISOString(),
    };
    return (
      <Shell>
        <WeekOneConfirmCard view={weekOneView} />
      </Shell>
    );
  }

  if (view.scope === "WEEKLY_BATCH") {
    const batchView: WeeklyBatchViewProps = {
      token,
      expiresAt: view.expiresAt.toISOString(),
      supervisorName: view.supervisorName,
      hostName: view.hostName,
      branchCity: view.branchCity,
      pendingLogs: view.pendingLogs.map((log) => ({
        id: log.id,
        placementId: log.placementId,
        traineeName: log.traineeName,
        regNumber: log.regNumber,
        programTitle: log.programTitle,
        weekNumber: log.weekNumber,
        startDate: log.startDate.toISOString(),
        endDate: log.endDate.toISOString(),
        workStatus: log.workStatus,
        daysAttended: log.daysAttended,
        moduleTags: log.moduleTags,
        summary: log.summary,
        toolsUsed: log.toolsUsed,
        lessonLearned: log.lessonLearned,
        evidenceUrls: log.evidenceUrls,
        state: log.state,
        supervisorComment: log.supervisorComment,
        approvedAt: log.approvedAt?.toISOString() ?? null,
        approvedByName: log.approvedByName,
        approvedHash: log.approvedHash,
      })),
      recentApproved: view.recentApproved.map((log) => ({
        id: log.id,
        placementId: log.placementId,
        traineeName: log.traineeName,
        regNumber: log.regNumber,
        programTitle: log.programTitle,
        weekNumber: log.weekNumber,
        startDate: log.startDate.toISOString(),
        endDate: log.endDate.toISOString(),
        workStatus: log.workStatus,
        daysAttended: log.daysAttended,
        moduleTags: log.moduleTags,
        summary: log.summary,
        toolsUsed: log.toolsUsed,
        lessonLearned: log.lessonLearned,
        evidenceUrls: log.evidenceUrls,
        state: log.state,
        supervisorComment: log.supervisorComment,
        approvedAt: log.approvedAt?.toISOString() ?? null,
        approvedByName: log.approvedByName,
        approvedHash: log.approvedHash,
      })),
    };
    return (
      <Shell>
        <WeeklyBatchReview view={batchView} />
      </Shell>
    );
  }

  const quotaView: QuotaMagicView = {
    token,
    expiresAt: view.expiresAt.toISOString(),
    quotaId: view.quotaId,
    supervisorName: view.supervisorName,
    hostName: view.hostName,
    branchCity: view.branchCity,
    programTitle: view.programTitle,
    programCode: view.programCode,
    totalSeats: view.totalSeats,
    confirmedSeats: view.confirmedSeats,
    openSeats: view.openSeats,
    lastConfirmedAt: view.lastConfirmedAt.toISOString(),
    status: view.status,
  };
  void formatDateTime;
  return (
    <Shell>
      <QuotaReconfirmCard view={quotaView} />
    </Shell>
  );
}
