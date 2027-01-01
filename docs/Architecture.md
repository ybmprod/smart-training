# Smart OJET — Architecture & Database Design

> **Companion Docs:** [Specification.md](Specification.md) · [Design.md](Design.md) · [Agents.md](../Agents.md)

## 1. Architectural Approach

Smart OJET uses a **Modular Monolith with Clean Architecture / DDD Boundaries** inside Next.js App Router (`smart-training/`). Business rules live strictly in pure TypeScript modules under `src/domain/`, completely decoupled from React, Next.js, and Prisma.

```text
smart-training/
├── prisma/
│   ├── schema.prisma              # MySQL schema (custom output → ../src/generated/prisma)
│   └── seed.ts                    # Deterministic pilot seed (Ndebele/Spanish/English/Unique aliases)
├── src/
│   ├── app/                       # Thin Next.js App Router pages & API route handlers
│   │   ├── (public)/              # Landing, login, register, Terms, EULA, Privacy Policy
│   │   ├── (portal)/              # Trainee, Coordinator, Board Admin authenticated views
│   │   ├── magic/[token]/         # Zero-login supervisor confirmation & weekly batch screens
│   │   └── api/                   # Validated REST handlers (auth, ownership, rate limit)
│   ├── domain/                    # Pure business logic (zero framework/DB imports)
│   │   ├── placement/             # CountdownTiers, ApplicationCap, QuotaMatcher, ShortageCalculator
│   │   ├── logbook/               # WeeklyLogStateMachine, EntryContentHasher, BookletEligibility
│   │   ├── tokens/                # MagicTokenCrypto (SHA-256 hash & scope validation)
│   │   └── calendar/              # BusinessDays, ZimbabweHolidays
│   ├── application/               # Use-case services orchestrating domain + Prisma $transaction
│   │   ├── PlacementService.ts
│   │   ├── WeekOneConfirmationService.ts
│   │   ├── WeeklyLogService.ts
│   │   ├── CoordinatorService.ts
│   │   └── AuthService.ts
│   ├── infrastructure/            # Adapters & persistence boundaries
│   │   ├── db/PrismaClient.ts
│   │   ├── auth/SessionToken.ts   # jose HS256 JWT httpOnly cookies + token_version check
│   │   ├── security/RateLimiter.ts
│   │   ├── storage/EvidenceStorage.ts
│   │   ├── email/ResendAdapter.ts # Env-gated; safe skip when RESEND_API_KEY is unset
│   │   └── analytics/PostHogAdapter.ts # Env-gated; server-side sanitized capture only
│   ├── components/                # Focused UI components (<200 lines) following Design.md tokens
│   └── generated/prisma/          # Generated Prisma client (gitignored, stays inside project)
└── tests/                         # Vitest unit & integration specs named after REQ-00x
```

## 2. Bounded Contexts

| Context | Owns | Key Invariants |
| --- | --- | --- |
| **Placement Engine** | `intakes`, `programs`, `polytechnics`, `trainee_profiles`, `host_orgs`, `cohort_quotas`, `applications` | Shortage formula, 90→0 day tiers, 3/5 cap, 10/14-day timers, cohort priority ranking. |
| **Logbook & Compliance** | `placements`, `weekly_logs`, `audit_snapshots` | Atomic Week 1 confirmation, immutable signed weeks, SHA-256 hash chain, ZIMDEF & exam gates. |
| **Magic-Link Access** | `magic_tokens` | Zero-login scoped access, CSPRNG token hashed at rest, expiry/single-use/revocation checks. |
| **Identity, Legal & Audit** | `users`, `audit_snapshots`, rate limiter | Role-based auth, `token_version` revocation, legal version acceptance, append-only audit log. |

## 3. Relational Schema (MySQL / Prisma)

Reconciled from the PDF's 12 tables for **MySQL** compatibility and workspace security rules:

- **`polytechnics`**: `id`, `name`, `province`, `city`, `created_at`
- **`intakes`**: `id`, `label`, `start_date`, `status` (`DRAFT | OPEN | IN_PROGRESS | CLOSED`)
- **`programs`**: `id`, `hexco_code` (UNIQUE), `title`, `level` (`NF | NC | ND | HND`), `ojet_duration_months` (`6 | 12`), `modules_json`
- **`users`**: `id`, `email` (UNIQUE), `full_name`, `password_hash`, `role` (`TRAINEE | COORDINATOR | BOARD_ADMIN`), `polytechnic_id` (nullable for board admins), `token_version` (int, default `1`, bumped on logout/role change), `terms_accepted_at`, `terms_version`, `created_at`
- **`trainee_profiles`**: `user_id` (PK, FK→`users`), `reg_number` (UNIQUE), `program_id`, `intake_id`, `study_mode` (`FULL_TIME | PART_TIME | BLOCK_RELEASE`), `preferred_city`, `province`, `relocation_scope` (`SAME_CITY | PROVINCE | ANYWHERE`), `placement_status` (`UNPLACED | PENDING_VERIFICATION | PLACED | SELF_PLACED`), `countdown_state` (`RUNNING | PAUSED | STOPPED`), `countdown_paused_at`, `exam_fee_cleared` (bool), `cv_url`
- **`host_orgs`**: `id`, `canonical_name`, `branch_city`, `province`, `verified` (bool), `cohort_host_badge` (bool), `avg_response_business_days` (float, nullable)
- **`cohort_quotas`**: `id`, `host_org_id`, `program_id`, `intake_id`, `total_seats` (`1..3`, default `2`), `confirmed_seats` (default `0`), `supervisor_name`, `supervisor_email`, `last_confirmed_at`, `status` (`OPEN | FULL | PAUSED`)
- **`applications`**: `id`, `trainee_id`, `host_org_id` (nullable), `quota_id` (nullable), `channel` (`IN_SYSTEM | EXTERNAL_PORTAL | PHYSICAL_DROPOFF`), `org_name_raw`, `branch_city_raw`, `external_ref`, `recipient_name`, `submitted_date`, `cover_note` (`@db.Text`), `evidence_url`, `status`, `submitted_at`, `expires_at`, `last_checked_in_at`, `decline_reason` (nullable)
- **`placements`**: `id`, `trainee_id` (UNIQUE), `host_org_id`, `quota_id` (nullable), `source_channel`, `supervisor_name`, `supervisor_email`, `zimdef_indemnity_url`, `zimdef_indemnity_confirmed_at`, `start_date`, `status` (`PENDING_HOST_VERIFICATION | ACTIVE | TERMINATED_HOST | COMPLETED`), `confirmed_at`, `assessment_count` (default `0`)
- **`magic_tokens`**: `id`, `token_hash` (UNIQUE, SHA-256 hex), `scope` (`QUOTA_RECONFIRM | WEEK1_CONFIRM | WEEKLY_BATCH`), `target_ref_id`, `supervisor_email`, `expires_at`, `used_at` (nullable), `revoked_at` (nullable), `created_at`
- **`weekly_logs`**: `id`, `placement_id`, `week_number` (UNIQUE with `placement_id`), `start_date`, `end_date`, `work_status`, `days_attended` (`0..5`), `module_tags_json`, `summary` (`@db.Text`), `tools_used` (`@db.Text`), `lesson_learned` (`@db.Text`), `evidence_urls_json`, `state`, `supervisor_comment`, `approved_hash`, `approved_by_name`, `approved_by_email`, `approved_at`, `approved_ip`, `approved_user_agent`
- **`audit_snapshots`**: `id`, `entity_type`, `entity_id`, `action`, `payload_json`, `actor_label`, `actor_user_id` (nullable), `outcome` (`SUCCESS | DENIED`), `created_at`

> **Note on MySQL constraints:** Prisma enforces uniqueness/indexes at the DB layer and domain invariants (`total_seats` 1–3, `days_attended` 0–5, word counts 100–150 / 80–200) are enforced deterministically in `src/domain/` + Zod validators **and** inside transaction services (defense in depth).

## 4. Key Indexes & Atomic Transactions

### Indexes
- `trainee_profiles(program_id, province, placement_status)` — live shortage query
- `cohort_quotas(program_id, intake_id, status, last_confirmed_at)` — eligibility filtering
- `applications(trainee_id, status, channel)` — active cap check & auto-withdrawal
- `applications(status, expires_at)` — expiry sweep
- `magic_tokens(supervisor_email, scope, revoked_at, used_at)` — revocation on reassignment
- `weekly_logs(placement_id, state)` — Friday batch lookup & eligibility matrix
- `audit_snapshots(entity_type, entity_id, created_at)` — admin & reopen history

### Atomic Week 1 Confirmation (`prisma.$transaction`)
1. Lock/read `magic_tokens` by `sha256(rawToken)` verifying `scope = WEEK1_CONFIRM`, `used_at IS NULL`, `revoked_at IS NULL`, `expires_at > now`.
2. Mark token `used_at = now` with conditional `updateMany` (`where: { id, used_at: null, revoked_at: null }`, assert `count === 1` to prevent double-submit race).
3. Update `placements`: `status = ACTIVE`, `confirmed_at = now`, `zimdef_indemnity_confirmed_at = now`, `zimdef_indemnity_url`.
4. Update `trainee_profiles`: `countdown_state = STOPPED`, `placement_status = PLACED` (if `IN_SYSTEM`) or `SELF_PLACED` (otherwise).
5. Auto-withdraw all trainee's other `applications` in `OPEN | INTERVIEW | OFFERED` (`status = WITHDRAWN`).
6. Count confirmed placements under same `(host_org_id, program_id)` branch; increment `cohort_quotas.confirmed_seats` (setting `FULL` if `confirmed_seats >= total_seats`) and award `host_orgs.cohort_host_badge = true` when `confirmedCount >= 2`.
7. Insert append-only `audit_snapshots` row (`action = WEEK1_CONFIRMED`).

## 5. Security & Defense-in-Depth

- **Authentication:** `bcryptjs` password hashing (cost 12); signed `httpOnly`, `SameSite=Lax` (`Secure` on HTTPS) session cookie via `jose`; shorter TTL for `COORDINATOR`/`BOARD_ADMIN` (4 h) than `TRAINEE` (24 h); `token_version` re-checked on every request so logout/role change revokes active sessions immediately.
- **Authorization:** Every API handler and server action calls a central guard (`requireSession`, `requireRole`, ownership check scoped by `user_id` or `polytechnic_id`).
- **Admin accounts:** Seeded/invited only — `/register` only creates `TRAINEE` accounts and rejects any submitted `role` field.
- **Headers (`next.config.ts`):** `Content-Security-Policy`, `X-Frame-Options: DENY` / `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, HSTS gated by `ENABLE_HSTS="true"`.
- **Rate Limiting:** In-memory sliding window limiter keyed by IP + action on `/api/auth/login`, `/api/auth/register`, `/api/magic/*`, and CSV/upload routes.
- **Upload Safety:** Validate MIME + magic-byte prefix + max size (`5 MB` PDF/image), store in non-public local directory (`./storage/`), randomize filenames with UUIDs, serve only through authorized handlers with `Content-Disposition: attachment` or safe image types.
- **Canonical Entry Hash:** `approved_hash = sha256(JSON.stringify({ placementId, weekNumber, startDate, endDate, workStatus, daysAttended, moduleTagsSorted, summary, toolsUsed, lessonLearned, evidenceUrlsSorted }))` so any tampering breaks verification immediately.

## 6. Local-First Adapters (Honest Status, Zero Fake Integrations)

| Capability | Env Gate | Local Default | Failure Mode |
| --- | --- | --- | --- |
| **Resend Email** | `RESEND_API_KEY`, `EMAIL_FROM` | Disabled — safe skip; logs opaque event type only (never recipient or raw token). In local pilot, coordinator/trainee sees a clear "Local Pilot Mode" banner with one-time copyable magic link preview only when created. | 5s timeout; never rolls back DB transactions if email send fails. |
| **PostHog Analytics** | `POSTHOG_API_KEY`, `POSTHOG_HOST` | Disabled — zero network calls. | Strips PII/emails/notes; opaque `userId` only; failures swallowed. |
| **2FA (TOTP/WebAuthn)** | Deferred to P1 prod launch | Not enabled — shown truthfully as `Planned` on Board Admin Security Posture panel. | No fake toggle. |
| **Binary PDF Export** | Deferred pending package approval | Print-ready `@media print` A4 HTML/CSS booklet with verification footer hash. | Zero unapproved packages. |

## 7. Trade-Offs & Failure Modes

- **Single MySQL instance vs PostgreSQL:** Matches existing workspace setup cleanly; complex `CHECK` constraints live in TypeScript/Zod + `$transaction` rather than PG triggers. Mitigated by strict Vitest coverage.
- **In-memory rate limiter:** Perfect for single-node pilot; documented to swap for Redis before multi-instance deployment.
- **Local file storage:** Zero external bucket setup for pilot; abstracted behind `EvidenceStorage.ts` so S3/R2 swaps cleanly later.
