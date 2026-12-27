---
tags:
  - munshi
  - revamp
  - agenda
updated: 2026-12-26
status: active
---

# Munshi Revamp — Agenda & Roadmap

Linked log: [[REVAMP_LOG]] · Design system: [[DESIGN]]

## Delivery Pipeline (Strict Order)
- [x] **Phase 1: Interactive Mockups** — Simple, clickable prototypes with Kaala Bahi colors + tactile, bouncy "alive" motion (inspired by *softhourplanner.app* / koi pond planners)
- [x] **Phase 2: User Go-Ahead** — Review, tweak motion/layout, lock design decisions (`mockup-1-dashboard-add.html` v11 approved; local rollback point created at `rollback/pre-revamp` / tag `pre-revamp-rollback`)
- [x] **Phase 3: Local Build & Parity Check** — Implement across App (`apps/app`), Landing Page, PWA, and Capacitor Android (`npm run typecheck && npm test && npm run build`)
- [ ] **Phase 4: GitHub & Cloudflare** — Push to `main` (GitHub Pages + APK workflow) and deploy/verify on Cloudflare

---

## Scope & Sequencing

### Part A — Full UI Revamp (First)
1. **Design Language & Motion System**
   - Keep **Munshi Kaala Bahi** colors (`Obsidian Brass` dark + `Warm Copper` light) and fonts (`Fraunces`, `Inter`, `IBM Plex Mono`).
   - Add reactive micro-interactions: spring bounces, tactile card/button feedback, fluid transitions, and pond/water-inspired calm responsiveness (goal water states, ripples, living feedback).
2. **Core App (`apps/app`)**
   - Dashboard, Quick Add, History, Goals, Accounts, Connect, Settings, Onboarding, Tour.
3. **Landing Page (`Landing.tsx` + `LandingFeatures.tsx`)**
   - Match the revamped interactive feel while keeping `FEATURES.md` as the dynamic feature source.
4. **PWA & Mobile Polish**
   - Install prompt, offline indicator, safe-area feel, touch haptics/bounce parity.

### Part B — New Features (After Revamp)
- [ ] *(To be collected and prioritized once UI revamp mockups are approved)*

---

## Active Discussion Queue
- [x] Pick mockup method: **Direct interactive HTML/Motion** (`D-010`)
- [x] Answer 4 quick style & motion questions (`D-008`, `D-009`, `D-010`)
- [x] Build Mockup #1 (**Dashboard + Floating Nav + Quick Add Sheet**) → `mockup-1-dashboard-add.html`
- [x] Build & review Mockup #1 v11 (**Dashboard + Liquid-Glass Dock + Modals + Plain Glass Buttons + HyperOS Spring**) → `mockup-1-dashboard-add.html`
- [x] Review & approve Mockup #1 v11
- [x] Phase 3: Local implementation (`apps/app`) — enhance existing components *in place* without rewriting logic (`D-019`, `D-040`)
- [ ] User tests live local preview in browser before any GitHub / Cloudflare push (`D-003`)
- ~~**In-Between Time-of-Day Theme Mockups**~~ — **Scratched** by user (`D-041`); keep Light + Dark manual switch only
- [x] **Polar Area Chart (`Where it went` toggle)** — Interactive SVG polar area chart (`Bars | Polar`) in `Dashboard.tsx` using Kaala Bahi semantic tokens (`D-042`)
- [x] **Android SMS Auto-Capture Guide (`docs/ANDROID_AUTO_CAPTURE.md` + `/landing?guide=automation`)** — GitHub Markdown guide + short clickable modal guide on Landing linked from Settings (`D-046`)
- [x] **Event-Only Sync (`SyncProvider.tsx`)** — Dropped unnecessary 60s timer (`D-047`)
- [x] **Dashboard Bell Inbox, Salary Cycle & Spend Today KPI + Dynamic Status Tiers** — Added Bell Inbox + badge, `#salary` settings, `Spend Today` KPI card (`ok` / `warn` / `critical`), and 20% edge swipe hints (`D-048`, `D-050`)
- [x] **Single-File Notifications Catalog (`NOTIFICATIONS.md`)** — Consolidated all EN/Hinglish/Marathi copy, timings, emojis & gender-neutral viral memes into `NOTIFICATIONS.md` + `notificationsCatalog.ts` (`D-049`)
- [x] **2-Ring Interactive Sunburst Chart (`SunburstChart.tsx`)** — Replaced Polar chart with `Inner cats: 6 | 10 | All` + `Pick` filter, `Items / cat: 10 | 30 | 50`, inline `%` tags, and single-category zoom (`D-051`)
- [x] **Opening Ledger Splash & Page-Flip Sync Loader (`Logo.tsx`)** — Overhead Bahi cover -> 5 curved wave-flipping illustrated pages -> zoom into Dashboard across Web, PWA & Android APK (`D-052`)
- [x] **Settings GitHub Link & Guided Issue Reporter (`ReportIssueModal.tsx`)** — 3-step `Bug / UI / Feature / Android` reporter with screenshot attach/paste + auto-environment pre-filling `shreyaass/munshi/issues/new` (`D-053`)
- [x] **3-Viewport QA Sweep (`390x844`, `768x1024`, `1280x800`)** — Fixed header glass banding, balanced Settings columns, Tablet Sunburst chips, modal spacing & mobile Landing footer (`D-054`)
- [ ] **Declutter Web Landing (`Landing.tsx`) & Refresh `FEATURES.md`** — Remove duplicate `LiveLedgerPreview`, condense Privacy wall, highlight new charts/alerts/glass UI (awaiting final go-ahead)
- [ ] **Aesthetic Calendar View for History** — Daily spent / received calendar heatmap + day ledger sheet inside History (`D-043`) — awaiting confirmation on `Calendar | List` vs replace

## New Feature Ideas Logged
- [ ] **"Remember what you're saving for" (`why` note on Goals + Dynamic Emergency Runway)** — auto-suggests `Target ÷ Monthly limit` months of peace of mind for Emergency Funds, and surfaces personal `Why` on Goal cards, `GoalDetailModal`, and Monthly Limit warnings (`D-017`, `D-028`)
- [ ] **Water Droplet & Full-Body Liquid Animations** — Goal contribute = droplet lands & spreads on GoalCard; Income = droplet spreads on `Total balance` / `Received`; Expense = droplet leaves `Total balance` & bursts into `Spent this month`; full-body water shimmer under untouched top waves (`D-025`, `D-026`)
- [ ] **Expandable `Where it went` & `Recent entries`** — `Where it went` open by default; both independently collapsible/expandable (`D-027`)
- [ ] **Playful Situation-Based Notifications (PWA + Android APK, `D-024`)**:
  1. *No entries today* (evening 4-tap check-in)
  2. *Not saving toward any goal / goal stalled* (surfaces `Why`)
  3. *Saving to some goals, skipping others* (gentle nudge for neglected goal)
  4. *Contributed to a goal* (splash celebration + % milestone)
  5. *Approaching / over Monthly limit* (pace heat check + `Why` anchor)
  6. *Under-limit surplus near month end* (suggest pouring leftover into #1 goal)
  7. *Payday / income landed* (1-tap goal split suggestion)
  8. *Pending auto-captured entries / Month-end close*
