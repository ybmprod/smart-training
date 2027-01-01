# Smart OJET — Executable Specification

> **Status:** Draft Baseline (Reconciled With Workspace Main Rules)  
> **Source Idea:** [Smart On Job Education Training Module.pdf](Smart%20On%20Job%20Education%20Training%20Module.pdf)  
> **Folder:** `smart-training/`

## 1. Problem & Objective

Trainees in Zimbabwe's government polytechnics lose months sending unanswered attachment applications across fragmented municipal portals and physical walk-ins with no visibility, then risk lost paper logbooks, missing signatures, and delayed ZIMDEF/HEXCO clearance once placed.

**Smart OJET** unifies pre-placement countdown matching, 2–3 trainee course cohorts, multi-channel application tracking, ZIMDEF compliance gates, and tamper-proof weekly digital logbooks inside a single relational web application that runs cleanly for **one polytechnic department on day one** while modeling national totals by `(program_code, level, province)`.

## 2. Corrections Applied Over the Source PDF Blueprint

Our workspace rules (`.agents.md` and `.agents-guidelines/`) govern the source PDF. The following corrections apply:

| Area | Source PDF | Corrected Contract |
| --- | --- | --- |
| Project folder & doc names | `smart-ojet`, `docs/SPEC.md`, `AGENTS.md`, `ARCHITECTURE.md` | Keep `smart-training/` and PascalCase/TitleCase docs: `Agents.md`, `docs/Specification.md`, `docs/Architecture.md`, `docs/Design.md`, `docs/Readme.md`. |
| Dependency stack | "Prisma or Drizzle"; no mention of offline cache | Use offline-linked `.dependancies/next-js/` stack: **Prisma `6.19.3`** (`output = "../src/generated/prisma"`), Next.js `16.5.3`, Zod `4.6.7`, Vitest `5.1.2`. No unapproved downloads. |
| Database engine | PostgreSQL | **MySQL** (matching Laragon workspace siblings `micro-relevance` and `license-management`). Revisit only if user requests PostgreSQL. |
| PDF booklet export | Compiled PDF export (unspecified library) | **P0/P1 offline-safe:** Print-ready semantic HTML/CSS examinable booklet route (`@media print` A4 layout with verification code & module matrix) so zero new packages are required. Server-side binary PDF library stays behind an approval gate. |
| Missing schema columns | Section 3.1 required supervisor IP/user-agent, but Section 4 omitted them | Added `approved_ip`, `approved_user_agent` on `weekly_logs`, plus `terms_accepted_at`, `terms_version`, `token_version` on `users`, and `audit_snapshots` metadata. |
| Seed data names | Unspecified 25 trainees & 8 host quotas | Use Ndebele, Spanish, less common English, and unique invented aliases with `@example.test` emails (no `John Doe`, `Acme Corp`, etc.). |
| Security, Legal & Trust | Security audit deferred to final step; no legal/consent/admin seams | Built in from Step 1: server-side auth & ownership checks on every route, rate limits, append-only audit log, versioned Terms Of Service / EULA / Privacy Policy with server-validated acceptance, seeded-only admin accounts, and honest disabled-by-default adapters for Resend, PostHog, and 2FA. |
| UI & UX gates | Jump to vertical slice UI | `docs/Design.md` and semantic tokens defined before first screen; enforce all 6 UI states, 6 form field states, `<640px` mobile layout, and `>=44px` touch targets. |

## 3. Users & Primary Flows

### Roles
- **`TRAINEE`:** Browses matched quotas, submits up to 3–5 active applications across 3 channels, starts Week 1 to trigger host verification, completes weekly logbooks, checks exam/ZIMDEF eligibility, and views/prints the examinable booklet.
- **`COORDINATOR`:** Uploads intake CSV roster, monitors `(program_code, level, province)` shortages, sees spillover seats & overdue `PENDING_HOST_VERIFICATION` flags, handles supervisor reassignment, reopens approved weeks with audit trail, records assessment counts & exam-fee clearance, and exports ZIMDEF allowance eligibility rosters.
- **`BOARD_ADMIN`:** Read-only national cross-polytechnic shortage and placement overview, plus security posture panel and recent append-only audit trail. Accounts are seeded/invited only (never self-registerable).
- **Workplace Supervisor (Zero-Login Magic Link):** Opens a scoped, time-limited link without creating a password account to confirm Week 1 + ZIMDEF indemnity, confirm a cohort quota, or approve/request changes on 2–3 cohort trainees' weekly logs in one batch screen.

### Primary End-to-End Flow
1. Coordinator creates/opens an intake (`2027 Intake 1`, `start_date`) and imports trainee CSV rows (e.g., `Nolwazi Ndlovu`, `Mateo Salgado`, `Imogen Halstead`).
2. Trainee signs in, accepts current legal version (`Terms Of Service`, `EULA`, `Privacy Policy`), reviews countdown tier (`OPEN_SEARCH` → `DIRECT_CLEARING`), and submits applications via `IN_SYSTEM`, `EXTERNAL_PORTAL`, or `PHYSICAL_DROPOFF`.
3. When starting Week 1 (placed or self-placed), the placement enters `PENDING_HOST_VERIFICATION`, pausing the countdown for up to 7 days and generating a `WEEK1_CONFIRM` magic link.
4. Supervisor taps the link, checks/uploads the ZIMDEF indemnity form, and confirms Week 1. One atomic transaction stops the countdown, marks `PLACED`/`SELF_PLACED`, decrements shortage, withdraws other open applications, updates verified host count/badge, and logs an audit snapshot.
5. Each week (`1..26` or `1..52`), trainee submits `WORKED` or non-working entries. On Friday, supervisor taps the `WEEKLY_BATCH` magic link to approve or request changes across their 2–3 cohort trainees.
6. After minimum duration (8 months for 12-month track; completion for 6-month track), `>= 2` assessments, and `exam_fee_cleared = true`, trainee unlocks the examinable booklet view/print export with module coverage matrix and verification footer hash.

## 4. Goals & Non-Goals

### Goals
- **P0 (Pilot-Ready Department MVP):**
  - Role-based auth (`httpOnly` session cookies, bcrypt hashing, generic login errors, logout/role-change revocation), versioned legal acceptance, rate limiting, and seeded single-polytechnic dataset (1 polytechnic, 3 HEXCO programs: one 6-month + two 12-month, 25 trainees across tiers, 8 host quotas mostly 2–3 seats).
  - Pure domain state machine + unit tests for countdown tiers, application caps (3 vs 5), expiry timers, shortage formula, Week 1 atomic confirmation, weekly logbook locking/hash, and booklet eligibility gates.
  - Vertical slice UIs: Trainee dashboard & 3-channel application form; zero-login Supervisor magic-link screens (`WEEK1_CONFIRM`, `WEEKLY_BATCH`, `QUOTA_RECONFIRM`); Coordinator shortage, CSV import, Week 1 overdue flags, supervisor reassignment, reopen-week, ZIMDEF roster export, and Board Admin audit/security posture view.
  - Print-ready examinable OJET booklet (`@media print` A4) with module coverage matrix and SHA-256 verification footer code.
- **P1 (Operational Polish & Deployment Readiness):**
  - Real email delivery via **Resend** adapter (env-gated, safe skip when unconfigured).
  - Optional server-side **PostHog** product analytics adapter (privacy-sanitized, env-gated, off by default).
  - Public **Terms Of Service**, **EULA**, and **Privacy Policy** pages matching actual pilot behavior.
  - Documented TOTP/WebAuthn 2FA plan (honestly displayed as `Planned` in Admin Security Posture — never a fake toggle).
- **P2 (Post-Pilot Expansion):**
  - Binary server-side PDF generation (only after dependency approval), multi-polytechnic live onboarding, object-storage uploads, and background cron worker for scheduled digests/expiries.

### Non-Goals / Out-Of-Scope Fences
- **No IoT, biometric, GPS geofencing, or hardware integrations.**
- **No external employer password accounts or self-service employer portal.**
- **No microservices, message queues, or Docker/Kubernetes orchestration.**
- **No one-click mass apply.**
- **No fake "enabled" states** for Resend, PostHog, SMS, or 2FA when unconfigured.
- **No unapproved internet package installations.**

## 5. Functional & Security Requirements

### `REQ-001` — Shortage Computation & Intake CSV Import
- **Given** a polytechnic intake with `unplaced_trainees = 9` and `open_verified_seats = 4` for `(program_code, level, province)`,
- **When** the coordinator requests the shortage dashboard,
- **Then** the system returns `shortage = 5` and lists matching verified quotas.
- **Given** a coordinator uploads an intake CSV containing a duplicate `reg_number` or unknown `hexco_code`,
- **When** validation runs,
- **Then** invalid rows are rejected with line-numbered errors without corrupting valid rows (or atomic preview + confirm commit).

### `REQ-002` — Countdown Tier & Application Cap Enforcement
- **Given** `daysUntilStart` is `75`,
- **When** the tier evaluator runs,
- **Then** it returns `OPEN_SEARCH` with `maxActiveApplications = 3`.
- **Given** `daysUntilStart` is `45` and the trainee has `0` interviews across all channels,
- **When** the tier evaluator runs,
- **Then** it returns `COHORT_PUSH` with `maxActiveApplications = 5` (otherwise `3` if an interview already exists).
- **Given** `daysUntilStart` is `20` or `7`,
- **When** the tier evaluator runs,
- **Then** it returns `PRIORITY_QUEUE` or `DIRECT_CLEARING` respectively.
- **Given** a trainee already holds `maxActiveApplications` active applications across `IN_SYSTEM`, `EXTERNAL_PORTAL`, and `PHYSICAL_DROPOFF`,
- **When** they attempt another submission,
- **Then** the server rejects it with `409 Conflict` and a clear cap message.

### `REQ-003` — Course Matching, Cohort Ranking & Job-Hunt Discipline
- **Given** a quota whose `last_confirmed_at` is older than 21 days or whose `status != OPEN` or whose `program_id`/`level` does not match,
- **When** matching runs for a trainee,
- **Then** that quota is excluded.
- **Given** a trainee submits an `IN_SYSTEM` application with a cover note outside `100–150` words or missing CV reference,
- **When** submitted,
- **Then** the API rejects it with `400 Bad Request`.
- **Given** a host declines an application without one of `SKILL_GAP | ROLE_FILLED | LOCATION_MISMATCH | INTERVIEW_PERFORMANCE`,
- **When** submitted,
- **Then** the API rejects it.

### `REQ-004` — Multi-Channel Expiry & Effort Tracking
- **Given** an `IN_SYSTEM` application exceeds 10 business days without host action,
- **When** expiry sweep runs,
- **Then** its status transitions to `EXPIRED`, freeing the trainee's active slot.
- **Given** an `EXTERNAL_PORTAL` application has no check-in past 14 business days,
- **When** evaluated,
- **Then** the UI flags a check-in reminder while keeping the countdown `RUNNING`.
- **Given** a `PHYSICAL_DROPOFF` application logs organization, branch, date submitted, and recipient name (or letter photo reference),
- **When** saved,
- **Then** it counts toward active cap and effort score without pausing the countdown.

### `REQ-005` — Atomic Week 1 Magic-Link Confirmation & ZIMDEF Indemnity
- **Given** an unplaced trainee starts Week 1 with host details and supervisor email,
- **When** Week 1 confirmation is initiated,
- **Then** placement enters `PENDING_HOST_VERIFICATION`, trainee `countdown_state` becomes `PAUSED`, and a SHA-256-hashed `WEEK1_CONFIRM` token valid for 7 days is stored (raw token only returned via configured email adapter or local-pilot explicit copy link banner).
- **Given** a valid, unused, unrevoked `WEEK1_CONFIRM` token and ZIMDEF indemnity checkbox/reference,
- **When** the supervisor confirms Week 1,
- **Then** one Prisma `$transaction` marks the token used, stops countdown (`STOPPED`), sets placement `ACTIVE`, sets trainee `PLACED` (or `SELF_PLACED`), auto-withdraws other open applications, updates host confirmed count and awards `cohort_host_badge = true` when 2–3 trainees confirm under the same program/branch, and appends an `audit_snapshots` row.
- **Given** 7 days pass without confirmation,
- **When** the pause expiry check runs,
- **Then** `countdown_state` reverts to `RUNNING` and the coordinator dashboard flags the overdue record.

### `REQ-006` — Weekly Logbook Lifecycle & Tamper-Proof Lock
- **Given** a `WORKED` entry has `days_attended` in `0..5`, `1–3` HEXCO syllabus tags, and `80–200` word summary,
- **When** saved and submitted,
- **Then** state moves `DRAFT → SUBMITTED`.
- **Given** a non-working week (`APPROVED_LEAVE`, `SICK`, `HOST_DOWNTIME`),
- **When** rendered/submitted,
- **Then** task inputs collapse into one required reason field.
- **Given** a supervisor approves an entry via valid `WEEKLY_BATCH` magic link,
- **When** committed,
- **Then** `approved_hash` (SHA-256 of canonical entry payload), `approved_by_name`, `approved_by_email`, `approved_at`, `approved_ip`, and `approved_user_agent` are persisted, and subsequent trainee edits return `409 Conflict`.
- **Given** a coordinator reopens an `APPROVED` week,
- **When** executed,
- **Then** a snapshot of the prior approved row is written to `audit_snapshots`, state becomes `CHANGES_REQUESTED`, and a fresh supervisor approval is required.
- **Given** a supervisor is reassigned mid-term,
- **When** committed,
- **Then** all unused `magic_tokens` for the previous email get `revoked_at` immediately while previously signed weeks keep their original signer details.

### `REQ-007` — ZIMDEF Eligibility & Examinable Booklet Gates
- **Given** a `FULL_TIME` trainee with `ACTIVE` or `COMPLETED` placement and ZIMDEF indemnity confirmed,
- **When** coordinator exports the ZIMDEF allowance eligibility roster,
- **Then** that trainee appears (while `PART_TIME`, `BLOCK_RELEASE`, or unconfirmed trainees are excluded).
- **Given** a 12-month trainee with `< 8` months elapsed OR `< 2` assessments OR `exam_fee_cleared = false`,
- **When** they request final booklet export,
- **Then** the server denies final export (`403` / `409`) and shows the exact missing gate(s).
- **Given** all gates pass (12-month: 8+ months; 6-month: 26 weeks completed; plus `>= 2` assessments and `exam_fee_cleared = true`),
- **When** requested,
- **Then** the system renders the print-ready examinable booklet with module coverage matrix, signed week hashes, and deterministic booklet verification footer hash.

### `REQ-008` — Auth, Authorization, Legal Consent & Admin Security
- **Given** an unauthenticated user calls any protected API route or dashboard,
- **When** handled,
- **Then** the server returns `401 Unauthorized` (or redirects page routes to `/login`).
- **Given** a `TRAINEE` attempts to call a `COORDINATOR` or `BOARD_ADMIN` route, or read another trainee's logs/applications,
- **When** handled,
- **Then** the server returns `403 Forbidden` (or `404` where hiding existence).
- **Given** a user registers/first signs in without accepting the current `terms_version`,
- **When** submitting legal consent as `false` or missing,
- **Then** the server rejects with `400 Bad Request` and persists `terms_accepted_at` + `terms_version` only when explicitly accepted.
- **Given** repeated login or magic-link requests exceed the rate limit window,
- **When** submitted,
- **Then** the endpoint returns `429 Too Many Requests` without revealing account/token existence.

## 6. Constraints & Assumptions

- Offline-first build using `.dependancies/next-js/` packages only; no external CDN font dependencies required (use clean local/system-safe font stack or bundled fonts).
- MySQL running locally via Laragon (`mysql://root:@127.0.0.1:3306/smart_training`).
- Local uploads (CV, stamped letter, indemnity PDF/image, compressed evidence images) validated by MIME type, extension allowlist, and max byte size, stored outside `public/` and served only through authenticated/scoped download handlers (preventing direct public exposure).
- Zimbabwe public holidays represented via a small configurable constant list (year-keyed) so attended-day calculation is deterministic and testable.

## 7. Definition of Done

Before declaring any vertical slice or the MVP complete:
1. `npm run typecheck` passes with zero errors.
2. `npm run lint` passes with zero errors.
3. `npm test` (Vitest) passes covering all pure domain rules, state transitions, and security/auth edge cases.
4. `npm run build` succeeds cleanly.
5. Manual/automated check verifies key screens at `320px`, `768px`, and `1440px` viewports with all 6 UI states and no ALL-CAPS filenames introduced.
6. Security self-check confirms no secrets/raw tokens in logs or code, every handler checks auth/ownership, and `audit_snapshots` captures sensitive actions.
