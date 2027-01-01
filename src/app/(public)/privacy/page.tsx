import type { Metadata } from "next";
import { getCurrentTermsVersion } from "@/infrastructure/config/RuntimeConfig";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="oj-container" style={{ maxWidth: 820, paddingTop: 48, paddingBottom: 24 }}>
      <span className="oj-eyebrow">Legal</span>
      <h1 className="oj-page-title" style={{ marginTop: 8 }}>Privacy Policy</h1>
      <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
        Version <span className="oj-mono">{getCurrentTermsVersion()}</span> · Effective 31 December 2026
      </p>
      <div className="oj-card oj-card-pad oj-stack" style={{ marginTop: 24 }}>
        <section>
          <h2 className="oj-section-title">1. What We Collect</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            Account details (full name, email address, password hash, role, polytechnic); trainee profile details (candidate number, programme, intake, study mode, preferred city, province, relocation scope); placement and application records across all three channels; supervisor names and email addresses; weekly logbook entries, uploaded evidence, hashes, and approval metadata; compliance flags; and append-only audit trail rows recording sensitive actions.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">2. How We Use It</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            To operate the placement countdown and application cap, match trainees to verified cohort quotas, send supervisor magic links, confirm Week 1 and ZIMDEF indemnity, verify weekly logbook approvals, generate the ZIMDEF compliance roster, and issue the examination booklet. We do not sell personal data or use it for advertising.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">3. Legal Basis</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            Processing is necessary for the performance of the polytechnic&apos;s educational and statutory attachment obligations under the Manpower Planning and Development Act and ZIMDEF/HEXCO requirements, and is carried out with your consent recorded at registration and at each terms-version change.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">4. Sharing And Storage</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            Records are accessible to authorised polytechnic coordinators, board administrators, and the supervisors you nominate. Magic links are scoped to a single action, stored only as SHA-256 hashes, and never written to logs. Uploaded files are stored outside the public directory and served only to their owner or authorised staff. Email (Resend) and analytics (PostHog) adapters are disabled unless explicitly configured and make no network calls when unset.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">5. Your Choices</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            You can ask your coordinator to correct inaccurate profile details, withdraw an active application, or clarify how a logbook entry was handled. Approved weeks and audit rows cannot be erased because they form the integrity record of your attachment; corrections are made by audited reopening.
          </p>
        </section>
      </div>
    </div>
  );
}
