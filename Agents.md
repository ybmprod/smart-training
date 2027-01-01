# Smart OJET (`smart-training`) — Agent Rules

This file governs all AI and human contributors inside `smart-training/`. It extends and stays subordinate to the workspace guidelines at:

- `D:\162\Documentaries\WebsiteDevelopment\L\Laragon\www\.agents.md`
- `D:\162\Documentaries\WebsiteDevelopment\L\Laragon\www\.agents-guidelines\Security Functionality Specifications And Architecture Design.md`
- `D:\162\Documentaries\WebsiteDevelopment\L\Laragon\www\.agents-guidelines\User Interface And User Experience Design.md`

When the source PDF ([Smart On Job Education Training Module.pdf](docs/Smart%20On%20Job%20Education%20Training%20Module.pdf)) conflicts with workspace rules, **the workspace rules and these corrected docs win**.

## Local Project Truth

- **Folder:** `smart-training/`
- **Stack (offline-linked from `.dependancies/next-js/`):** Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `4.3.3`, Prisma `6.19.3`, `bcryptjs`, `jose`, `zod` `4.6.7`, `lucide-react`, Vitest `5.1.2`, ESLint `10.17.0`.
- **Database:** MySQL (matching Laragon siblings `micro-relevance` and `license-management`), accessed via Prisma `6.19.3` with `output = "../src/generated/prisma"` inside `prisma/schema.prisma`.
- **Do not run `npm install` or download packages** (e.g., Drizzle, `pdfkit`, Puppeteer) without explicit user approval. Always invoke `npx` with `--no-install`.
- **Keep `.dependancies/` read-only.** Link `smart-training/node_modules` via directory junction to `.dependancies/next-js/node_modules`.
- **Documentation map:**
  - `docs/Specification.md` — executable contract, `REQ-001…` Given/When/Then criteria, non-goals, PDF reconciliation.
  - `docs/Architecture.md` — Clean Architecture/DDD layout, MySQL/Prisma schema, transactions, security & local-first adapters.
  - `docs/Design.md` — UX Engine reasoning, semantic tokens, Visual Character, states, responsive rules.
  - `docs/Readme.md` — setup commands and vertical slice build tracker.

## Domain Enums (Canonical)

Use these exact enums consistently across Prisma, domain modules, Zod validators, and tests:

- `UserRole`: `TRAINEE | COORDINATOR | BOARD_ADMIN`
- `HexcoLevel`: `NF | NC | ND | HND`
- `StudyMode`: `FULL_TIME | PART_TIME | BLOCK_RELEASE`
- `RelocationScope`: `SAME_CITY | PROVINCE | ANYWHERE`
- `PlacementStatus`: `UNPLACED | PENDING_VERIFICATION | PLACED | SELF_PLACED`
- `CountdownState`: `RUNNING | PAUSED | STOPPED`
- `CountdownTier`: `OPEN_SEARCH | COHORT_PUSH | PRIORITY_QUEUE | DIRECT_CLEARING`
- `QuotaStatus`: `OPEN | FULL | PAUSED`
- `ApplicationChannel`: `IN_SYSTEM | EXTERNAL_PORTAL | PHYSICAL_DROPOFF`
- `ApplicationStatus`: `OPEN | INTERVIEW | OFFERED | DECLINED | EXPIRED | WITHDRAWN | ACCEPTED`
- `DeclineReason`: `SKILL_GAP | ROLE_FILLED | LOCATION_MISMATCH | INTERVIEW_PERFORMANCE`
- `PlacementRecordStatus`: `PENDING_HOST_VERIFICATION | ACTIVE | TERMINATED_HOST | COMPLETED`
- `MagicTokenScope`: `QUOTA_RECONFIRM | WEEK1_CONFIRM | WEEKLY_BATCH`
- `WorkStatus`: `WORKED | APPROVED_LEAVE | SICK | HOST_DOWNTIME`
- `WeeklyLogState`: `DRAFT | SUBMITTED | CHANGES_REQUESTED | APPROVED | MISSED`
- `IntakeStatus`: `DRAFT | OPEN | IN_PROGRESS | CLOSED`

## Core State Transitions & Business Invariants

1. **Countdown Tiers (days before intake `start_date`):**
   - `90–61`: `OPEN_SEARCH` — max `3` active applications.
   - `60–31`: `COHORT_PUSH` — host nudge to bundle 2–3 seats; trainees with `0` interviews unlock max `5` active applications.
   - `30–15`: `PRIORITY_QUEUE` — sort by longest wait + verified effort score; surface spillover seats.
   - `14–0`: `DIRECT_CLEARING` — route directly to open verified seats.
2. **Active Application Cap:** All 3 channels (`IN_SYSTEM`, `EXTERNAL_PORTAL`, `PHYSICAL_DROPOFF`) count toward the trainee's `3` (or `5`) active cap.
3. **Expiry Timers:** `IN_SYSTEM` = 10 business days; `EXTERNAL_PORTAL` check-in = 14 business days; `cohort_quotas` stale past 21 days unconfirmed; `PENDING_HOST_VERIFICATION` Week 1 pause = 7 calendar days.
4. **Atomic Week 1 Confirmation:** Confirming Week 1 via magic link runs inside one Prisma `$transaction`:
   - Stops trainee countdown permanently (`STOPPED`).
   - Sets trainee `placement_status` to `PLACED` (in-system) or `SELF_PLACED` (external/physical) and placement record `ACTIVE`, saving `zimdef_indemnity_url` / confirmation metadata.
   - Auto-withdraws all other open applications for that trainee.
   - Increments host verified confirmed count and sets `cohort_host_badge = true` when 2–3 trainees confirm under the same program/branch.
   - Writes an `audit_snapshots` row.
5. **Weekly Logbook Immutability:**
   - Allowed states: `DRAFT → SUBMITTED → CHANGES_REQUESTED → SUBMITTED → APPROVED` (or `MISSED` past cutoff).
   - `APPROVED` rows are read-only and store `approved_hash` (SHA-256 of canonical entry content), `approved_by_name`, `approved_by_email`, `approved_at`, `approved_ip`, `approved_user_agent`.
   - Only `COORDINATOR` or `BOARD_ADMIN` can reopen an `APPROVED` week; doing so **must** snapshot the prior row in `audit_snapshots` first and requires a fresh supervisor magic-link approval.
6. **Supervisor Reassignment:** Immediately sets `revoked_at` on all unused `magic_tokens` belonging to the previous supervisor email while leaving earlier signed weeks intact.
7. **Eligibility & PDF Booklet Gates:**
   - 12-month track (52 weeks): eligible after 8 months + `>= 2` assessments + `exam_fee_cleared`.
   - 6-month track (26 weeks): eligible on completion + `>= 2` assessments + `exam_fee_cleared`.

## Zero-Login Magic-Link Rules

- Employers/supervisors do **not** create password accounts.
- Generate tokens with CSPRNG (`crypto.randomBytes(32).toString("base64url")`), store **only** the SHA-256 hash in `magic_tokens.token_hash`.
- Enforce `scope`, `target_ref_id`, `expires_at` (7 days default), `used_at IS NULL`, and `revoked_at IS NULL` atomically on every read/submit.
- Rate-limit magic-link endpoints and return generic errors for invalid/expired/revoked tokens.
- Never log raw magic tokens, passwords, or email addresses.

## Naming, Aliases & Code Rules

- **PascalCase / TitleCase files and folders** (no ALL-CAPS names except required framework/tool conventions).
- **Title Case UI copy** for headings, buttons, labels, and badges (e.g., `Confirm Week 1`, not `CONFIRM WEEK 1`).
- **Seed & example aliases:** Use Ndebele, Spanish, English (less common), or unique invented aliases with safe domains like `example.test`. Never use `John Doe`, `Jane Doe`, `Alice`, `Bob`, `Acme Corp`, `Foo`, `Bar`, or `Test User`.
- **Clean boundaries:** Pure domain logic in `src/domain/` with zero React/Next/Prisma imports. Keep files focused (`< 200` lines preferred) and functions concise (`< 50` lines preferred, max nesting depth 3). Avoid generic `utils`/`helpers`/`common` names.

## Security Self-Check (Every Task)

1. Does every API route / server action enforce authentication, role, and caller-ownership checks on the data path (never relying on UI or middleware alone)?
2. Are all inputs validated with Zod and queries parameterized via Prisma?
3. Are secrets, raw tokens, and PII absent from code, responses, and logs?
4. Are sensitive/admin actions recorded in `audit_snapshots` (append-only) and rate-limited?
5. Do unit/integration tests cover both happy paths and security/edge-case acceptance criteria?
