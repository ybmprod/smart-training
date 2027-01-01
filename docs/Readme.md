# Smart On Job Education Training (Smart OJET) (`smart-training`)

Pure web-based HEXCO placement ledger and digital logbook for government polytechnics, built inside `smart-training/` following the workspace guidelines in `../.agents.md` and `../.agents-guidelines/`.

Project overview and preview screenshots are in the root [README.md](../README.md).

## Documentation

- [Agents.md](../Agents.md) — project rules, canonical enums, state invariants, magic-link rules, security self-check.
- [Specification.md](Specification.md) — executable spec, PDF blueprint corrections, `REQ-001…` acceptance criteria, non-goals, Definition of Done.
- [Architecture.md](Architecture.md) — Clean Architecture/DDD layout, MySQL/Prisma schema, atomic Week 1 transaction, security & local-first adapters.
- [Design.md](Design.md) — UX Engine reasoning, semantic tokens, Visual Character, state completeness, responsive & print rules.
- [Smart On Job Education Training Module.pdf](Smart%20On%20Job%20Education%20Training%20Module.pdf) — original source blueprint.

## Offline Setup (Using `.dependancies/next-js`)

> **Never run `npm install` or modify `../.dependancies/`.**

```powershell
$project = "D:\162\Documentaries\WebsiteDevelopment\L\Laragon\www\smart-training"
$shared  = "D:\162\Documentaries\WebsiteDevelopment\L\Laragon\www\.dependancies\next-js"

Copy-Item "$shared\package.json","$shared\package-lock.json","$shared\tsconfig.json","$shared\next.config.ts","$shared\next-env.d.ts","$shared\eslint.config.mjs","$shared\vitest.config.ts" -Destination $project
New-Item -ItemType Junction -Path "$project\node_modules" -Target "$shared\node_modules"
```

After updating `"name": "smart-training"` in `package.json`, configuring `.env` (from `.env.example`), and setting `output = "../src/generated/prisma"` in `prisma/schema.prisma`:

```powershell
Set-Location D:\162\Documentaries\WebsiteDevelopment\L\Laragon\www\smart-training
npx --no-install prisma generate
npx --no-install prisma db push
npx --no-install tsx prisma\seed.ts
npm run dev
```

## Standard Commands

- **Typecheck:** `npm run typecheck`
- **Lint:** `npm run lint`
- **Tests:** `npm test`
- **Production build:** `npm run build`
- **Dev server:** `npm run dev`

## Vertical Slice Build Tracker

- [x] Reconcile source PDF blueprint with workspace main rules (`Agents.md`, `docs/`)
- [x] Step 1 — Link `.dependancies/next-js/`, scaffold configs, `.env.example`, and `prisma/schema.prisma` (MySQL) + seed data
- [x] Step 2 — Pure domain state machines (`src/domain/`) + Vitest unit tests
- [x] Step 3 — Auth, legal consent, security headers, rate limiter, local-first adapters, and core application services
- [x] Step 4 — UI slices: Trainee countdown & 3-channel applications, Supervisor zero-login magic-link screens, Coordinator ledger & ZIMDEF roster, Board Admin security posture
- [x] Step 5 — Print-ready examinable A4 booklet + final security & responsive verification pass

## Verification Snapshot (2026-12-31, Re-Verified 2027-01-01)

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm test` — 9 test files, 86 tests passed (countdown tiers, business-day calendar, quota matching/shortage/spillover, weekly log state machine and canonical hashing, booklet gates, magic-token crypto, priority queue, intake roster CSV parsing, session tokens, password hashing, rate limiter, runtime config, Zod input schemas).
- `npm run build` — passed; all app routes build as dynamic server routes. The two Turbopack tracing warnings (Prisma generated client and `dotenv` dynamic filesystem access) are benign and come from generated/dependency code; the build exits `0`.
- Live smoke checks — coordinator/admin/trainee dashboards, CSV import with single-use temporary credentials, legal consent, quota reconfirmation and weekly batch magic links (single-use/state locking), approved-week reopen, ZIMDEF export, role redirects, API 401/403 enforcement, and security headers all verified against local MySQL.
- **Re-verification (2027-01-01, after the final `next.config.ts` / `globals.css` / `Design.md` edits):** typecheck, lint, Vitest (86/86), and production build all passed again. Live dev smoke checks confirmed: public pages (`/`, `/login`, `/register`, `/terms`, `/privacy`, `/eula`, `/magic/<invalid>`) return `200`; anonymous `/coordinator` redirects `307` to `/login`; anonymous `/api/coordinator/zimdef` returns `401`; coordinator can open all `/coordinator/*` pages and is redirected away from `/trainee` and `/admin`; trainee can open all `/trainee/*` pages and is redirected away from `/coordinator` and `/admin`; Board Admin can open `/admin` and receives `403` on coordinator-only ZIMDEF export; security headers (CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`) are present on responses. The seed was re-run afterward to restore the deterministic pilot dataset.

### Notes For Local Pilot Operation

- Run the pilot on `npm run dev` (or behind HTTPS) when you need Local Pilot Mode previews: `isLocalPilotMode()` deliberately returns `false` in production builds so raw magic links and temporary passwords are never exposed in production responses.
- Session cookies are `httpOnly` and `SameSite=Lax`; `Secure` is set automatically when `APP_URL` starts with `https://` (override with `COOKIE_SECURE` if needed).
- `next.config.ts` sets `turbopack.root` to the shared Laragon `www` directory so Turbopack can resolve packages through the `node_modules` junction into `.dependancies/next-js`. `cacheComponents` stays off because authenticated pages are dynamic per request.
- Re-running `npx --no-install tsx prisma/seed.ts` refreshes the seeded approved week hash and host quota freshness dates to match the current canonical hash function.
