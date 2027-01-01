# Smart OJET — Design System & UX Architecture

> **Source Guidelines:** [User Interface And User Experience Design.md](../../.agents-guidelines/User%20Interface%20And%20User%20Experience%20Design.md)  
> **Rule:** Tokens and screen states are defined **before** writing the first screen. All headings, buttons, labels, and badges use **Title Case**.

## 1. UX Engine — Intent Discovery

| Screen / Actor | Primary Goal | Success Outcome | Worst-Case Failure |
| --- | --- | --- | --- |
| **Trainee Home** | See exact countdown days, tier rules, active application cap (`3` or `5`), and next action. | Clear awareness of status (`OPEN_SEARCH` → `DIRECT_CLEARING` or `PLACED`) and 1-tap path to apply or log Week `N`. | Confusing countdown pause or silently hitting the cap after writing a 130-word note. |
| **3-Channel Application Form** | Submit `IN_SYSTEM`, `EXTERNAL_PORTAL`, or `PHYSICAL_DROPOFF` applications with required proof. | Validated submission saved with visible timer & live word counter (`100–150` words). | Losing draft text on validation error or unclear channel difference. |
| **Supervisor Magic-Link Screen** | Confirm Week 1 + ZIMDEF indemnity, or review 2–3 cohort trainees' Friday logs in under 90 seconds with zero login. | Single-screen clear approval or comment loop; unambiguous confirmation receipt. | Expired/revoked token dead-end without explanation or accidental double-approval. |
| **Coordinator Ledger** | Spot trade shortages immediately, chase overdue `PENDING_HOST_VERIFICATION` flags, import CSV, manage reassignments/reopens, export ZIMDEF roster. | Actionable shortage rows, clear filters, reversible reopen flow with mandatory audit note. | Silent CSV overwrite or reopening a signed week without warning about invalidating the signature. |
| **Board Admin Overview** | Inspect cross-polytechnic totals, audit trail, and honest security posture. | Scannable metrics + transparent `Configured` vs `Planned` integration statuses. | Fake "Enabled" security badges. |
| **Examinable Booklet Print View** | Review module coverage matrix, signed weekly entries, and verification hash; print clean A4 PDF. | Crisp A4 pages with zero clipped borders, clear locked/eligible status badge, verifiable footer code. | Missing gates hidden or broken print pagination. |

## 2. Visual Character

**Grounded Academic Ledger & Workshop Logbook.**  
Smart OJET should feel like a crisp, authoritative Zimbabwean polytechnic record — calm cool-slate neutrals, ink-slate typography, disciplined tabular numbers for countdowns and week indices, and **one purposeful accent color** (`#1D4ED8` cobalt blue) reserved for primary actions, active states, and focus rings. Zero neon gradients, zero generic AI purple-blue glassmorphism.

- **Typography:** Self-hosted SF Pro Display (`src/app/fonts/SFProDisplay.otf`, loaded with `next/font/local`) for every heading, brand mark, control, label, and paragraph so desktop and mobile render the same family. The stack falls back to `-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"`, and `system-ui` only if the bundled font fails to load.
- **Numeric Typeface:** Self-hosted JetBrains Mono (`src/app/fonts/JetBrainsMono-Regular.woff2`, loaded with `next/font/local`, exposed as `--font-numeric` / `--font-mono`) with `font-variant-numeric: tabular-nums` for countdown numerals, KPI values, numeric table columns, week indices, programme codes where operationally required, candidate numbers, references, dates, and SHA-256 verification snippets. Zero external CDN font calls or downloads (offline-safe).
- **Identity:** The Tertiary Education Service Council crest (`public/brand/smart-ojet-tertiary-education.png`) is the primary brand mark, rendered inside a white circular medallion with a subtle border so it stays legible in light and dark themes. It appears in the public header/footer, portal sidebar, mobile top bar, magic-link shell, and printable booklet cover.
- **Shape & Finish:** Crisp `1px` borders over heavy drop shadows; `8px` (`--radius-md`) cards and inputs; subtle flat surfaces with clear figure-ground contrast.
- **Public Site Content:** The landing page stays focused on the workflow steps, involved parties (trainees, polytechnics, hosts and supervisors, Tertiary Education Service Council, HEXCO, ZIMDEF), and an FAQ. The footer carries three columns (brand, platform links, access/legal) plus a single copyright line.

## 3. Semantic Design Tokens (3 Layers)

Defined in `src/app/globals.css` as CSS custom properties (`primitives → semantic → component`):

### Color Tokens (Light Mode Default)
- **Surfaces:** `--color-bg: #F5F7FB` · `--color-surface: #FFFFFF` · `--color-surface-muted: #EAF0F7` · `--color-border: #D4DEEA` · `--color-border-strong: #B3C2D4`
- **Ink:** `--color-ink: #142033` · `--color-ink-secondary: #43556D` · `--color-ink-muted: #62748B`
- **Primary Accent (Cobalt Blue):** `--color-primary: #1D4ED8` · `--color-primary-hover: #1E40AF` · `--color-primary-soft: #E6EEFC` · `--color-primary-ink: #FFFFFF`
- **Semantic Status (never rely on color alone — pair with icon + label):**
  - Success / Verified / Approved: `--color-success: #166534` / `--color-success-soft: #E8F5EC`
  - Warning / Cohort Push / Paused: `--color-warning: #92400E` / `--color-warning-soft: #FEF3E2`
  - Danger / Shortage / Error / Missed: `--color-danger: #991B1B` / `--color-danger-soft: #FEEAEA`
  - Info / Priority / External: `--color-info: #0369A1` / `--color-info-soft: #E3F3FC`

### Dark Mode Strategy
Swap semantic tokens via `[data-theme="dark"]` (deep navy-slate `#0B1220` bg, `#111A2B` surface, `#E6EDF7` ink, lifted cobalt `#7AA2FF`) — never CSS `invert()`.

### Spacing, Scale & Motion
- **4 px base scale:** `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 20px`, `--space-6: 24px`, `--space-8: 32px`, `--space-10: 40px`, `--space-12: 48px`, `--space-16: 64px`.
- **Type scale:** `--text-xs: 12px`, `--text-sm: 14px`, `--text-base: 16px`, `--text-lg: 18px`, `--text-xl: 20px`, `--text-2xl: 24px`, `--text-3xl: 30px`, `--text-4xl: 36px`.
- **Motion:** `--ease-enter: cubic-bezier(0.16, 1, 0.3, 1)`, `--ease-exit: cubic-bezier(0.4, 0, 1, 1)`, `--duration-fast: 120ms`, `--duration-normal: 200ms`. Respect `prefers-reduced-motion: reduce`.
- **Touch Feedback:** Interactive controls use `touch-action: manipulation` to remove double-tap zoom delay. `components/Haptics.tsx` adds a light vibration on touch taps, a distinct double pulse for repeated taps on the same control within 450ms, and a 500ms guard against duplicate submit-button taps. Browsers without `navigator.vibrate` ignore it silently.

## 4. Information Hierarchy & Navigation

- **Primary actions** use solid `--color-primary` (at most **one** primary CTA per screen region, e.g., `Submit Week 4`, `Confirm Week 1`).
- **Secondary actions** use outlined `--color-surface` with `--color-border-strong`.
- **Tertiary actions** use quiet text links.
- **Desktop (`>= 1024px`):** Persistent `240px` left sidebar grouped by role + spacious single-column or 12-column content grid (`max-width: 1200px`).
- **Mobile (`< 640px`):** Sticky compact top header + **bottom navigation bar (3–5 tabs max)** with `>= 44px` touch targets; tables collapse into stacked summary cards with key values aligned right.

## 5. Mandatory State Completeness

Every screen and async panel explicitly implements:
1. **Loading:** Geometry-matching skeleton shimmer only when wait exceeds `~300ms`.
2. **Empty (4 kinds):** First-run onboarding card, no-results filter message with `Clear Filters` CTA, empty filtered queue, and clean error recovery state — each with icon + concise human copy + action.
3. **Error:** Inline alert with plain cause and retry action (never raw stack traces or JSON dumps).
4. **Success:** Crisp confirmation banner/receipt (e.g., Week 1 confirmed with timestamp + cohort badge update).
5. **Partial:** Show available data clearly when e.g. placement exists but `assessment_count < 2` or some cohort trainees haven't submitted Friday logs yet.
6. **Offline:** Clear offline indicator banner when `navigator.onLine === false`, preserving form input in component state so trainees never lose written summaries on flaky mobile data.

## 6. Form UX & Six Field States

- External `<label>` **above** every input (never placeholder-as-label).
- Live word counter for constrained fields (`100–150` words cover note; `80–200` words weekly summary).
- Progressive disclosure: switching `work_status` to `APPROVED_LEAVE`, `SICK`, or `HOST_DOWNTIME` collapses syllabus/tools/summary into one clear `Reason` field.
- Switching application `channel` shows only that channel's relevant fields (`IN_SYSTEM`, `EXTERNAL_PORTAL`, `PHYSICAL_DROPOFF`).
- **Six mandatory states on every input:** Default, Focus (`2px` cobalt blue ring + `2px` offset via `:focus-visible`), Error (border + icon + inline message), Success (check icon inside field for verified/valid counts), Disabled (muted surface + explanatory hint), Loading (subtle inline spinner inside button/control).
- Destructive or irreversible actions (Reopen Approved Week, Reassign Supervisor, Confirm Week 1) require explicit confirmation dialogs explaining the audit trail impact.

## 7. Responsive & Accessibility Checklist

- Target breakpoints: `320px`, `375px`, `640px`, `768px`, `1024px`, `1440px`. Zero horizontal overflow at `320px`.
- Touch targets `>= 44px × 44px` on mobile buttons, links, checkboxes, and bottom tabs.
- Never put primary actions behind hover; gate hover styles with `@media (hover: hover)`.
- Focus visible everywhere; never `outline: none` without replacement; focus trap in modals; skip-to-content link; DOM order equals visual order.
- Minimum `4.5:1` contrast for body/secondary text and `3:1` for large text/UI borders.
- Print stylesheet (`@media print`) hides sidebars/nav/buttons and renders clean A4 black-on-white booklet pages with `break-inside: avoid` on weekly entry blocks.

## 8. Sample Copy & Aliases (Title Case, Non-Cliché)

- Example trainees: `Nolwazi Ndlovu`, `Bhekizizwe Khumalo`, `Mateo Salgado`, `Imogen Halstead`, `Sibusisiwe Sibanda`
- Example hosts: `Indaba Ledger`, `Qhawe Foundry`, `Bruma Engineering`, `Alderbrook Supply`, `Kora Fieldworks`, `Mirador Works`
- Example headings & buttons: `Placement Countdown`, `Apply Via External Portal`, `Confirm Week 1`, `Approve Cohort Batch`, `Reopen Approved Week`, `Export Zimdef Roster`, `Print Examinable Booklet`
