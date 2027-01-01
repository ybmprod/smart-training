# Smart On Job Education Training (Smart OJET)

**Placement Ledger & Digital Logbook for Zimbabwean Government Polytechnics**

Smart OJET is a full-stack, web-based On-Job Education Training (OJET) platform that manages the complete industrial attachment lifecycle for polytechnic trainees: countdown-aware placement search, three-channel applications, supervisor confirmation, weekly logbook approval, ZIMDEF allowance reporting, and a print-ready examinable booklet.

---

## Preview Screenshots

### Public Website

#### Landing Page (Desktop)
![Smart OJET landing page hero on desktop](PreviewScreenshots/LandingHeroDesktop.png)

#### Landing Page (Full Length)
![Smart OJET full landing page](PreviewScreenshots/LandingPageFullDesktop.png)

#### Landing Page (Mobile)
<img src="PreviewScreenshots/LandingMobile.png" alt="Smart OJET landing page on mobile" width="390" />

### Sign In & Registration

#### Sign In
![Smart OJET sign in page](PreviewScreenshots/LoginDesktop.png)

#### Trainee Registration (Desktop)
![Smart OJET trainee registration on desktop](PreviewScreenshots/RegisterDesktop.png)

#### Trainee Registration (Mobile)
<img src="PreviewScreenshots/RegisterMobile.png" alt="Smart OJET trainee registration on mobile" width="390" />

### Trainee Portal

#### Trainee Home (Desktop)
![Trainee home dashboard on desktop](PreviewScreenshots/TraineeHomeDesktop.png)

#### Trainee Home (Mobile)
<img src="PreviewScreenshots/TraineeHomeMobile.png" alt="Trainee home dashboard on mobile" width="390" />

#### Weekly Logbook
![Trainee weekly logbook](PreviewScreenshots/TraineeLogbookDesktop.png)

#### Examinable Booklet
![Trainee examinable booklet preview](PreviewScreenshots/TraineeBookletDesktop.png)

### Coordinator Portal

#### Coordinator Ledger Overview
![Coordinator ledger overview](PreviewScreenshots/CoordinatorOverviewDesktop.png)

#### Intake Roster Import
![Coordinator intake roster CSV import](PreviewScreenshots/CoordinatorImportDesktop.png)

#### ZIMDEF Roster & Export
![Coordinator ZIMDEF roster and export](PreviewScreenshots/CoordinatorZimdefDesktop.png)

### Board Administration

#### Board Admin Overview
![Board admin oversight dashboard](PreviewScreenshots/BoardAdminOverviewDesktop.png)

---

## Core Capabilities

- **Trainee Placement Search:** Live countdown tiers (`OPEN_SEARCH`, `COHORT_PUSH`, `PRIORITY_QUEUE`, `DIRECT_CLEARING`), active application caps (`3` or `5`), and verified quota visibility.
- **Three Application Channels:** In-system, external portal, and physical drop-off applications tracked with proof, expiry timers, check-ins, and withdrawals.
- **Zero-Login Supervisor Magic Links:** Supervisors confirm quota availability, Week 1 indemnity/placement, and weekly logbook batches through scoped, hashed, single-use, expiring links.
- **Atomic Week 1 Confirmation:** One transaction stops the countdown, activates the placement, withdraws competing applications, updates host quota confidence, and records an audit snapshot.
- **Weekly Logbook & Immutable Approvals:** Structured weekly entries with supervisor review, SHA-256 approval hashes, locked approved weeks, and audited coordinator reopen-with-reapproval.
- **Examinable Booklet:** Print-ready A4 booklet with module coverage, signed weekly entries, verification hashes, and eligibility gates (`8 months` for 12-month track / completion for 6-month track, `2+` assessments, cleared exam fee).
- **Coordinator Operations:** CSV intake roster import with row-level validation, shortage and spillover monitoring, placement and quota administration, logbook oversight, and ZIMDEF CSV export.
- **Board Administration:** Read-only national placement totals, programme/province shortage pressure, live security posture, and an append-only audit trail.
- **Legal & Security:** Versioned terms/privacy/EULA consent, role-based guards on every route, Zod validation, bcrypt password hashing, rate limiting, and strict security headers/CSP.
- **Touch & Mobile UX:** Responsive mobile layouts, local HTTPS support for phone testing, and haptic feedback with duplicate-tap protection.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `5.9.3` |
| Styling | Tailwind CSS `4.3.3`, custom design tokens and self-hosted fonts |
| Database | MySQL via Prisma `6.19.3` |
| Validation & Auth | Zod `4.6.7`, `jose`, `bcryptjs` |
| Icons | `lucide-react` |
| Testing | Vitest `5.1.2` (`9` test files, `86` tests) |
| Linting | ESLint `10` |

No external CDN calls are used at runtime; fonts, brand assets, and scripts are self-hosted.

---

## Project Structure

```text
smart-training/
├─ prisma/                 # MySQL schema and deterministic pilot seed
├─ public/                 # Self-hosted brand assets
├─ src/
│  ├─ app/                 # Next.js App Router pages and API routes
│  ├─ application/         # Use-case services and validation schemas
│  ├─ components/          # UI workspaces, forms, navigation, haptics
│  ├─ domain/              # Pure business rules and state machines
│  ├─ infrastructure/      # Prisma, auth, email, analytics, config adapters
│  └─ generated/           # Prisma client (generated by `prisma generate`)
├─ tests/                  # Vitest unit and integration tests
├─ docs/                   # Specification, Architecture, Design, Readme
├─ PreviewScreenshots/     # Application preview screenshots
└─ README.md
```

---

## Getting Started

### Prerequisites

- Node.js `24+`
- MySQL `8+` (Laragon or any MySQL server)
- npm

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your local environment file
cp .env.example .env
# Edit DATABASE_URL, AUTH_SECRET, and APP_URL for your environment

# 3. Generate the Prisma client and create the schema
npx prisma generate
npx prisma db push

# 4. Seed the deterministic pilot dataset
npx tsx prisma/seed.ts

# 5. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For the offline Laragon workspace workflow using the shared `.dependancies/next-js` packages, see [docs/Readme.md](docs/Readme.md).

### Pilot Seed Accounts

All seeded accounts use the local pilot password `PilotLedger#2026`.

| Role | Email |
| --- | --- |
| Coordinator | `lucia.paredes@example.test` |
| Board Admin | `mandlakhe.nyoni@example.test` |
| Trainee | `thokozani.dlodlo@example.test` |

> These credentials are for local pilot evaluation only. Set a strong `SEED_DEFAULT_PASSWORD` and replace all seed data before any real deployment.

---

## Verification

- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm test` — `9` test files, `86` tests passed
- `npm run build` — production build passed
- Live smoke checks — public pages, role redirects, authenticated portals, supervisor magic links, CSV import, ZIMDEF export, and security headers verified against local MySQL.

---

## Documentation

- [docs/Specification.md](docs/Specification.md) — acceptance criteria, scope, and non-goals
- [docs/Architecture.md](docs/Architecture.md) — Clean Architecture/DDD layout, schema, transactions, and security
- [docs/Design.md](docs/Design.md) — design system, responsive rules, states, print layout, and touch feedback
- [docs/Readme.md](docs/Readme.md) — offline setup commands and build tracker
- [Agents.md](Agents.md) — project rules, canonical enums, invariants, and security self-check
