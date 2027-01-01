import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  Handshake,
  Landmark,
} from "lucide-react";

const steps = [
  {
    title: "Match & Apply",
    body: "Trainees compare verified quotas, then apply in-system with a 100–150 word cover note, via an external portal, or by physical drop-off.",
  },
  {
    title: "Confirm Week 1",
    body: "Starting Week 1 pauses the countdown for up to 7 days. The supervisor opens a scoped magic link, confirms the ZIMDEF indemnity, and the placement becomes active.",
  },
  {
    title: "Log Every Week",
    body: "Trainees submit worked or non-working weeks. Supervisors approve a 2–3 trainee cohort batch on Friday; approved weeks are signed and immutable.",
  },
  {
    title: "Clear & Print",
    body: "Once duration, two assessments, and exam-fee gates pass, the trainee prints the examinable booklet with a module matrix and verification footer hash.",
  },
];

const parties = [
  {
    icon: GraduationCap,
    name: "Trainees",
    role: "Plan & Record",
    body: "Track the countdown, apply across three channels, submit weekly log entries, and print an examinable A4 booklet once every gate clears.",
  },
  {
    icon: Building2,
    name: "Participating Polytechnics",
    role: "Coordinate & Verify",
    body: "Coordinators import rosters, verify cohort quotas, approve or reopen weekly logs, monitor shortages, and export the ZIMDEF roster.",
  },
  {
    icon: Handshake,
    name: "Host Organisations & Supervisors",
    role: "Confirm & Mentor",
    body: "Supervisors confirm Week 1 and ZIMDEF indemnity through a zero-login magic link, then approve a Friday cohort batch in under 90 seconds.",
  },
  {
    icon: Landmark,
    name: "Tertiary Education Service Council",
    role: "Sector Oversight",
    body: "Represents national tertiary education governance. Its crest identifies the sector context this placement ledger is built to serve.",
  },
  {
    icon: ClipboardCheck,
    name: "HEXCO",
    role: "Examination Clearance",
    body: "Examination readiness is evidenced by a module coverage matrix, two recorded assessments, exam-fee clearance, and signed weekly entries.",
  },
  {
    icon: FileSpreadsheet,
    name: "ZIMDEF",
    role: "Indemnity & Compliance",
    body: "Week 1 confirmation captures the ZIMDEF indemnity reference, and coordinators export a clean compliance roster for audit.",
  },
];

const faqs = [
  {
    question: "Who Uses Smart OJET?",
    answer:
      "Trainees, polytechnic coordinators, and board administrators use password accounts. Host organisation supervisors never create an account — they act through scoped, single-purpose magic links sent for quota reconfirmation, Week 1 confirmation, and Friday log approvals.",
  },
  {
    question: "How Are Approved Weekly Logs Protected?",
    answer:
      "Approved weeks are read-only and store a SHA-256 hash of the canonical entry alongside the approver name, email, timestamp, IP address, and browser user agent. Reopening an approved week requires a coordinator or board administrator and first writes a snapshot to the append-only audit trail.",
  },
  {
    question: "What Does The Examination Booklet Include?",
    answer:
      "The A4 booklet combines trainee, programme, placement, and supervisor details with a module coverage matrix, signed weekly entries, duration and assessment gates, exam-fee clearance, and a verification hash in the footer. It becomes examinable only when every gate passes.",
  },
  {
    question: "Does Smart OJET Work On A Local Network?",
    answer:
      "Yes. The application is designed to run on a polytechnic local network or single server, with fonts bundled locally and email or analytics adapters disabled until explicitly configured. No external CDN calls are required to render the interface.",
  },
  {
    question: "Which Bodies Are Involved In The OJET Process?",
    answer:
      "The Tertiary Education Service Council provides sector oversight, polytechnics administer programmes and placements, HEXCO governs examination clearance, ZIMDEF administers attachment indemnity and compliance, and host organisations provide the workplace placements and weekly supervision.",
  },
];

export default function LandingPage() {
  return (
    <>
      <section className="oj-hero">
        <div className="oj-container oj-hero-grid">
          <div>
            <span className="oj-eyebrow">Zimbabwean Polytechnic OJET Ledger</span>
            <h1 className="oj-hero-title" style={{ marginTop: 12 }}>
              From Unanswered Applications To A Verifiable OJET Record.
            </h1>
            <p className="oj-hero-lede">
              Smart OJET replaces scattered portal applications, lost paper logbooks, and delayed ZIMDEF/HEXCO clearance with one calm, relational workspace for trainees, coordinators, supervisors, and boards.
            </p>
            <div className="oj-hero-actions">
              <Link href="/register" className="oj-btn oj-btn-primary">
                Create Trainee Account
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="/login" className="oj-btn oj-btn-secondary">Sign In To Your Portal</Link>
            </div>
            <div className="oj-row oj-small oj-muted" style={{ marginTop: 18, gap: 16 }}>
              <span className="oj-row" style={{ gap: 6 }}>
                <CheckCircle2 size={15} aria-hidden="true" /> Three-Channel Tracking
              </span>
              <span className="oj-row" style={{ gap: 6 }}>
                <CheckCircle2 size={15} aria-hidden="true" /> Zero-Login Supervisors
              </span>
              <span className="oj-row" style={{ gap: 6 }}>
                <CheckCircle2 size={15} aria-hidden="true" /> Print-Ready A4 Booklet
              </span>
            </div>
          </div>

          <div className="oj-hero-panel" aria-label="Smart OJET Placement Snapshot">
            <div className="oj-row-between">
              <div>
                <div className="oj-eyebrow">Placement Countdown</div>
                <div className="oj-small oj-muted">2027 Intake</div>
              </div>
              <span className="oj-badge oj-badge-warning">Cohort Push</span>
            </div>
            <div className="oj-row" style={{ gap: 20, alignItems: "flex-end" }}>
              <div>
                <div className="oj-countdown-number" style={{ fontSize: 56 }}>45</div>
                <div className="oj-countdown-unit">Days To Intake Start</div>
              </div>
              <div className="oj-grow oj-stack-sm">
                <div className="oj-row-between oj-small">
                  <span>Active Applications</span>
                  <span className="oj-mono"><strong>2</strong> / 5</span>
                </div>
                <div className="oj-progress" aria-hidden="true">
                  <div className="oj-progress-bar" style={{ width: "40%" }} />
                </div>
                <div className="oj-xs oj-muted">No Interviews Yet · Cap Unlocked</div>
              </div>
            </div>
            <hr className="oj-divider" />
            <div className="oj-hero-metric">
              <div>
                <div className="oj-strong oj-small">Indaba Ledger Systems</div>
                <div className="oj-xs oj-muted">Bulawayo · 1 Seat Remaining</div>
              </div>
              <span className="oj-badge oj-badge-success">Verified Quota</span>
            </div>
            <div className="oj-hero-metric">
              <div>
                <div className="oj-strong oj-small">In-System Application</div>
                <div className="oj-xs oj-muted">Expires In 7 Business Days</div>
              </div>
              <span className="oj-badge oj-badge-info">Open</span>
            </div>
            <div className="oj-hero-metric">
              <div>
                <div className="oj-strong oj-small">Week 1 Supervisor Confirmation</div>
                <div className="oj-xs oj-muted">Magic Link · Single Use · 7 Days</div>
              </div>
              <span className="oj-badge oj-badge-primary">Atomic</span>
            </div>
          </div>
        </div>
      </section>

      <section className="oj-section oj-section-alt" id="workflow">
        <div className="oj-container">
          <div className="oj-section-head">
            <span className="oj-eyebrow">How It Works</span>
            <h2 style={{ marginTop: 8 }}>One Ledger From First Application To Exam Booklet.</h2>
            <p>Every step maps to a real actor, a strict state machine, and an auditable record. Nothing relies on a hidden admin override.</p>
          </div>
          <div className="oj-steps">
            {steps.map((step, index) => (
              <div className="oj-step" key={step.title}>
                <span className="oj-step-number" aria-hidden="true">{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="oj-section" id="parties">
        <div className="oj-container">
          <div className="oj-section-head">
            <span className="oj-eyebrow">Involved Parties</span>
            <h2 style={{ marginTop: 8 }}>Built Around Every Party In The OJET Journey.</h2>
            <p>From the trainee choosing a host to the council and statutory bodies that rely on complete records, each participant has a clear role and a verifiable trail.</p>
          </div>
          <div className="oj-feature-list">
            {parties.map((party) => {
              const Icon = party.icon;
              return (
                <article className="oj-feature" key={party.name}>
                  <span className="oj-feature-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <span className="oj-eyebrow">{party.role}</span>
                  <h3 style={{ marginTop: 4 }}>{party.name}</h3>
                  <p>{party.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="oj-section oj-section-alt" id="faq">
        <div className="oj-container">
          <div className="oj-section-head">
            <span className="oj-eyebrow">Frequently Asked Questions</span>
            <h2 style={{ marginTop: 8 }}>Answers For Trainees, Staff, And Supervisors.</h2>
            <p>What each participant needs to know before starting an attachment cycle on Smart OJET.</p>
          </div>
          <div className="oj-faq-list">
            {faqs.map((faq) => (
              <details className="oj-faq-item" key={faq.question}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="oj-section">
        <div className="oj-container">
          <div className="oj-cta-band">
            <div>
              <span className="oj-eyebrow" style={{ color: "inherit", opacity: 0.85 }}>Ready For The Next Intake?</span>
              <h2 style={{ marginTop: 8 }}>Give Every Trainee A Clear Next Step.</h2>
              <p>Sign in to your trainee, coordinator, or board administrator portal, or create a trainee account to start your placement countdown and logbook.</p>
            </div>
            <div className="oj-row">
              <Link href="/login" className="oj-btn">Sign In</Link>
              <Link href="/register" className="oj-btn oj-btn-outline-light">Create Trainee Account</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
