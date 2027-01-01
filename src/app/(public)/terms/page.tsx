import type { Metadata } from "next";
import { getCurrentTermsVersion } from "@/infrastructure/config/RuntimeConfig";

export const metadata: Metadata = { title: "Terms Of Service" };

export default function TermsPage() {
  return (
    <div className="oj-container" style={{ maxWidth: 820, paddingTop: 48, paddingBottom: 24 }}>
      <span className="oj-eyebrow">Legal</span>
      <h1 className="oj-page-title" style={{ marginTop: 8 }}>Terms Of Service</h1>
      <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
        Version <span className="oj-mono">{getCurrentTermsVersion()}</span> · Effective 31 December 2026
      </p>
      <div className="oj-card oj-card-pad oj-stack" style={{ marginTop: 24 }}>
        <section>
          <h2 className="oj-section-title">1. Purpose Of The Service</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            Smart OJET is the placement ledger and digital logbook used by participating Zimbabwean polytechnics to administer On-Job Education Training (OJET). It records placement countdowns, applications across in-system, external portal, and physical drop-off channels, supervisor confirmations, weekly logbook entries, assessments, examination-fee clearance, and ZIMDEF compliance data.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">2. Accounts And Eligibility</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            Trainee accounts must be created with accurate candidate number, programme, intake, and contact details. You are responsible for keeping your password confidential and for every action taken under your session. Coordinators and board administrators are provisioned by the polytechnic. Supervisors and host organisations do not create password accounts; they act through scoped, single-purpose magic links.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">3. Acceptable Use</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            You may not submit false placement claims, fabricated weekly log entries, another person&apos;s documents, or content that is unlawful, abusive, or infringes third-party rights. Applications are capped by the countdown tier rules, and approved logbook weeks are immutable except through an audited coordinator or board-admin reopening.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">4. Records And Signatures</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            Supervisor approvals create a SHA-256 hash of the approved weekly entry together with the supervisor name, email, time, IP address, and browser user agent. These records are written to an append-only audit trail and may be relied upon in HEXCO examination clearance and ZIMDEF indemnity administration.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">5. Service Availability</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            Smart OJET runs locally for a pilot polytechnic department. Email delivery and product analytics are disabled unless explicitly configured, and the service is provided on a best-effort basis without a warranty of uninterrupted availability.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">6. Changes To These Terms</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            When these Terms change, the version identifier changes and every signed-in user must re-accept before continuing. Material changes will be communicated by the polytechnic.
          </p>
        </section>
      </div>
    </div>
  );
}
