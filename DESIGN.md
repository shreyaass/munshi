---
tags:
  - munshi
  - design-system
  - kaala-bahi
updated: 2026-12-26
status: active
---

# Munshi Kaala Bahi — Revamp Design System (`DESIGN.md`)

Linked planning: [[REVAMP_AGENDA]] · [[REVAMP_LOG]]

This document is the single source of truth for all Munshi UI mockups and Phase 3 production components across Web, PWA, and Capacitor Android.

---

## 1. Color Tokens (Light & Dark Parity)

| Role | Warm Copper (`:root` Light) | Obsidian Brass (`.dark`) |
| --- | --- | --- |
| Page Canvas (`--bg`) | `#EFEDE8` | `#0D0F12` |
| Card Surface (`--surface`) | `#FFFFFF` | `#15181D` |
| Raised Control (`--raised`) | `#F6F4EF` | `#1E232A` |
| Hairline Border (`--line`) | `#DDD9CF` | `#2C323B` |
| Primary Text (`--text`) | `#14171B` | `#E9E6DF` |
| Muted Text (`--muted`) | `#5F6670` | `#9AA1AB` |
| Brand Accent (`--accent`) | `#A95F32` | `#C8A45C` |
| On Accent (`--on-accent`) | `#FFFFFF` | `#0D0F12` |
| Income (`--income`) | `#2F7A57` | `#6FB38F` |
| Expense (`--expense`) | `#B4482C` | `#E8876C` |

---

## 2. Typography & Iconography
- **Display Titles:** `Fraunces` (`font-display`, weight `500`)
- **UI & Body:** `Inter` (`font-sans`)
- **Numbers, Currency, Dates, Badges:** `IBM Plex Mono` (`font-mono`, `.money`, `.tabular`)
- **Icons:** Inline `<svg>` only (`currentColor`, `stroke-linecap="round"`, `stroke-linejoin="round"`). No font ligatures or raw Unicode emojis as UI chrome.
- **Brand Mark:** Official copper-and-brass ledger mark from `apps/app/public/icons/logo.svg`.

---

## 3. Unified Liquid-Glass Surface System
Every interactive surface shares the same **frosted liquid-glass language** tuned per theme:

1. **Floating Dock & Pill (`.glass-dock`, `.glass-pill`):**
   - `backdrop-filter: blur(26px) saturate(185%)`
   - Infused with subtle **Warm Copper** (`rgba(169, 95, 50, 0.16)`) or **Obsidian Brass** (`rgba(200, 164, 92, 0.14)`) liquid wash + specular top edge (`inset 0 1.5px 0`) + slow living ambient glint.
   - Bottom frosted scrim (`.dock-bottom-scrim`) blurs content scrolling behind, below, and sideways of the dock & `+` FAB.
2. **Primary Liquid-Glass Action (`.glass-fab`):**
   - Used for `+` FAB and primary sheet submit buttons (`Save monthly limit`, `Record Contribution`, `Save Expense/Income`).
   - Copper (Light) / Brass (Dark) luminous gradient + specular glass rim + ambient sheen.
3. **Secondary Plain-Glass Controls (`.glass-control`):**
   - **Plain neutral clear frosted glass** (NO golden or copper tint) with diagonal glass reflection/shine and a **single crisp hairline border** (no `inset` top shadow that creates a double-border look).
   - **Applied uniformly to ALL interactive buttons, chips, and icon controls**:
     - Header: `SYNCED` pill, `Sun/Moon` theme toggle, `Settings` gear
     - Dashboard quick actions: `Add category`, `New goal`, `Close month`
     - Card controls: `Edit` pill on `Monthly limit`, `View all →` pill on `Goals`, circular chevron buttons on `Where it went` & `Recent entries`
     - Popups: `✕` close buttons, `Done` keyboard button, `Speak / Scan receipt / Paste SMS` pills, `Sync runway`, `Quick presets`, `Linked accounts` chips.

---

## 4. Motion, Physics & Audio Grammar
All motion respects `prefers-reduced-motion: reduce`.

| Interaction | Behavior |
| --- | --- |
| **Tactile Press & Ripple** | Spring squash (`scale 0.92`–`0.972`) + theme-aware radial pointer ripple + outer shockwave ring + subtle Web Audio tick/drop/stamp sound. |
| **Dock Tab Switch** | **Amoeba Liquid Pill:** pill pinches toward travel direction, stretches across the glass dock with a specular sweep, lands with elastic jelly bounce; **HyperOS Rebound Content:** horizontal `x` spring physics (`stiffness: 300, damping: 20, mass: 1` via `framer-motion`) creating a snappy slide with ~5–8% overshoot before settling. |
| **Theme Switch** | **Circular Theme Bloom (`1050ms`):** radial wavefront + Copper/Brass halo expands from the toggle button while the icon spin-morphs (Sun ⇄ Moon). |
| **Goal Water Cards** | Keep `GoalsCarousel` (`80%` centered snap, side-peek scale, dots) & top `FluidWaterLayer` waves **100% untouched**; add subtle full-body water caustics + rising micro-bubbles underneath; high-contrast readable `Why` pill (*"Remember what you're saving for"*). |
| **Money Orbs** | **Distinct sphere colors:** Income = **Emerald** (lands & spreads on `Total balance` / `Received`); Expense = **Terracotta/Coral** (lifts from `Total balance` via short side arc directly into `Spent this month` without crossing `Monthly limit`); Goal = **Copper/Brass** (or Emerald for Emergency Fund) pouring into the target `GoalCard`. |
| **Monthly Limit Bar** | `SegmentedLimitBar` arches symmetrically (normal `18px` at both ends, `26px` middle bulge) and ripples around center on updates. |
| **Opening Ledger Splash & Sync Loader** | `MunshiStartupSplash` (3.2s overhead stitched Bahi cover hold -> 5 curved wave-flipping illustrated pages -> zoom into live app) + looping page-flip `MunshiLoader` (`Logo.tsx` & `apps/app/public/icons/munshi-ledger-splash.svg`). |
| **2-Ring Sunburst Chart** | `SunburstChart.tsx` (`1 · Kaala Bahi Mix` + `A · Classic Crisp`) with crisp monospace `%` inner indicators, `Inner cats: 6 \| 10 \| All` + `Pick` selector, and `Items / cat: 10 \| 30 \| 50` outer breakdowns. |

---

## 5. Cross-Platform & Accessibility Rules
- **Single-File Content Sources:** Website features live in `FEATURES.md`; all multilingual notification rules/timings (`EN` / Hinglish / Marathi) live in `NOTIFICATIONS.md`.
- **Preservation First:** Keep existing workflows, labels (`Monthly limit`, `Saved for goals`), exact numeric inputs (no coarse 1,000-step sliders), and full modal details intact.
- **Support & Issue Reporting:** `Settings` includes 1-tap `shreyaass/munshi` repository access and guided 3-step `ReportIssueModal` across Web, PWA, and Android APK.
- **No Hidden Inputs on Mobile:** Primary amount inputs live near the top of bottom sheets; real implementation binds `window.visualViewport` + Capacitor Keyboard insets + `scrollIntoView({ block: 'center' })`.
- **Zero Cutoff Text:** System labels never truncate (`11px` quick actions, `10px` dock labels, monospace `%` in Sunburst); overflowing user titles reveal full text on tap.
- **Expandable Panels:** `Where it went` (open by default) and `Recent entries` (collapsible on mobile, open on tablet/desktop) toggle independently.
