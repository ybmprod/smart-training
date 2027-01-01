import type { Metadata } from "next";
import { getCurrentTermsVersion } from "@/infrastructure/config/RuntimeConfig";

export const metadata: Metadata = { title: "End User Licence Agreement" };

export default function EulaPage() {
  return (
    <div className="oj-container" style={{ maxWidth: 820, paddingTop: 48, paddingBottom: 24 }}>
      <span className="oj-eyebrow">Legal</span>
      <h1 className="oj-page-title" style={{ marginTop: 8 }}>End User Licence Agreement</h1>
      <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
        Version <span className="oj-mono">{getCurrentTermsVersion()}</span> · Effective 31 December 2026
      </p>
      <div className="oj-card oj-card-pad oj-stack" style={{ marginTop: 24 }}>
        <section>
          <h2 className="oj-section-title">1. Licence Grant</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            Subject to these terms, the polytechnic grants you a limited, revocable, non-exclusive, non-transferable licence to access and use Smart OJET for your own attachment administration, logbook recording, and examination preparation.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">2. Restrictions</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            You may not copy, modify, distribute, sell, sublicense, reverse engineer, or attempt to extract the source code of the service; probe or bypass authentication, role checks, rate limits, or magic-link scoping; or use automated tools to scrape other users&apos; records. Uploaded files must be your own evidence or documents you are authorised to submit.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">3. Ownership Of Content</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            You retain ownership of the documents and weekly entries you submit. By submitting them you grant the polytechnic, HEXCO, and ZIMDEF a licence to store, review, hash, export, and retain those records for attachment administration, examination clearance, and statutory audit.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">4. Termination</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            Access may be suspended or terminated for breach of these terms, completion of your programme, or at the polytechnic&apos;s discretion. Records already signed into the audit trail and approved logbook weeks remain available to authorised staff as required by law.
          </p>
        </section>
        <section>
          <h2 className="oj-section-title">5. No Warranty</h2>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            The service is provided &ldquo;as is&rdquo;. To the maximum extent permitted by law, the polytechnic is not liable for indirect or consequential loss arising from use of the service, including lost applications or delayed approvals caused by connectivity failure.
          </p>
        </section>
      </div>
    </div>
  );
}
