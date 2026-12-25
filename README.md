# Munshi (मुंशी) — The Private Ledger & Goal Tracker

> **Your money. Your rules. Your private Google Sheet as the database.**  
> Zero subscriptions · Zero server costs · 100% Data Ownership · Offline-First PWA & Android App.

[![Download APK](https://img.shields.io/badge/Download%20APK-Android-brightgreen?style=for-the-badge&logo=android)](https://github.com/shreyaass/munshi/releases/latest/download/munshi-app-release.apk)
[![Launch Web App](https://img.shields.io/badge/Launch%20App-Cloudflare%20PWA-C8A45C?style=for-the-badge&logo=cloudflare)](https://munshi.shreyaas.workers.dev/)
[![Explore Landing](https://img.shields.io/badge/Landing%20Page-Explore%20Munshi-161A21?style=for-the-badge)](https://munshi.shreyaas.workers.dev/#/landing)
[![Watch Promo](https://img.shields.io/badge/Watch%20Promo-Interactive%203D-99732B?style=for-the-badge&logo=youtube)](https://munshi.shreyaas.workers.dev/promo/)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.0-646CFF.svg)](https://vitejs.dev/)
[![Capacitor](https://img.shields.io/badge/Capacitor-Android-119EFF.svg)](https://capacitorjs.com/)
[![GitHub Actions](https://img.shields.io/github/actions/workflow/status/shreyaass/munshi/build-apk.yml?branch=main&label=Build%20APK)](https://github.com/shreyaass/munshi/actions)
[![Downloads](https://img.shields.io/github/downloads/shreyaass/munshi/total.svg)](https://github.com/shreyaass/munshi/releases)

---

### Quick Links & Downloads

| Resource | Link | Description |
|---|---|---|
| **Android App** | [**Download Signed Munshi APK (`munshi-app-release.apk`)**](https://github.com/shreyaass/munshi/releases/latest/download/munshi-app-release.apk) | Play-Protect-safe signed release Android APK (`v1.2.0`) with `4×3`, `4×2`, `2×2` Home Widgets, `<100ms` Quick-Add overlay, Share-to-Scan ML Kit OCR, live voice pitch waves, `munshi://log` automation deep link, and 9 PM Catch-Up Deck. |
| **Web App / PWA (Cloudflare)** | [**Launch Live Web App (`munshi.shreyaas.workers.dev`)**](https://munshi.shreyaas.workers.dev/) | Primary PWA host for Chrome, Safari (iPhone *Add to Home Screen*), & Desktop (*Install App*). Full root-scope shortcuts (`Expense`, `Income`, `Scan`, `Voice`), Web Share Target, `Ctrl+V` screenshot paste, CSV/XLSX/PDF statement import, and `'n'` quick-add hotkey. |
| **Landing Page** | [**View Landing Showcase (`#/landing`)**](https://munshi.shreyaas.workers.dev/#/landing) | Editorial showcase with interactive feature explorer, iPhone / Android / Desktop cards, and setup triggers. |
| **Interactive Tour** | [**5-Step Guided Setup Tour (`#/tour`)**](https://munshi.shreyaas.workers.dev/#/tour) | Walkthrough with 1-click copy cards for all 3 script files, Google permission guide, and live connection check. |
| **GitHub Pages Mirror** | [**shreyaass.github.io/munshi**](https://shreyaass.github.io/munshi/) | Automatic CI mirror updated alongside every release. |
| **Excel Template** | [**Download `ExpenseManager-template.xlsx`**](https://github.com/shreyaass/munshi/raw/main/sheet/ExpenseManager-template.xlsx) | Optional pre-formatted spreadsheet template (or start blank at `sheets.new`). |
| **Apps Script Backend** | [**View `sheet/AppsScript.gs`**](https://github.com/shreyaass/munshi/blob/main/sheet/AppsScript.gs) | Paste into `Code.gs` — runs privately inside your Google Sheet (`@OnlyCurrentDoc`). |
| **Connection Dialog** | [**View `apps/script/ConnectionInfo.html`**](https://github.com/shreyaass/munshi/blob/main/apps/script/ConnectionInfo.html) | Required HTML file (`ConnectionInfo`) that displays your Access Token & `/exec` URL. |
| **Script Manifest** | [**View `apps/script/appsscript.json`**](https://github.com/shreyaass/munshi/blob/main/apps/script/appsscript.json) | Restricts OAuth scope strictly to the single active spreadsheet (`spreadsheets.currentonly`). |
| **Detailed Sheet Guide** | [**View `sheet/SETUP.md`**](https://github.com/shreyaass/munshi/blob/main/sheet/SETUP.md) | Step-by-step spreadsheet & troubleshooting reference. |
| **Cinematic Promo** | [**Watch Interactive Promo Video**](https://munshi.shreyaas.workers.dev/promo/) | 26-second 3D promotional ad trailer running GSAP 3 and Web Audio engine. |
| **Releases & Checksums** | [**All GitHub Releases**](https://github.com/shreyaass/munshi/releases/latest) | View changelogs, build artifacts, and release notes. |

---

## Cinematic Promo Ad

Watch Munshi's features in action through our 26-second interactive promotional motion experience built with GSAP 3 and Web Audio API:

[![Watch Interactive Promo](https://img.shields.io/badge/Launch_Interactive_Promo-1080p_60fps-C8A45C?style=for-the-badge)](https://munshi.shreyaas.workers.dev/promo/)

> **[Open Promo Video Player (`munshi.shreyaas.workers.dev/promo/`)](https://munshi.shreyaas.workers.dev/promo/)**  
> *Live in browser · Space to pause / resume · R to restart.*

### Video Scenes:
1. **Act 1: The Sovereign Aperture (0:00 - 0:03)** — The Munshi emblem emerges; the inner ledger drops through 3D space and the camera dives through the portal.
2. **Act 2: The Digital Bahi Khata (0:03 - 0:08)** — Concentric golden impact ripples expand as the 3D ledger swings open; credit and debit entries appear with typewriter register chimes.
3. **Act 3: Disciplined Wealth Control (0:08 - 0:15)** — Fluid liquid bucket rises with authentic water filling sound; external master theme toggle flips the screen into Warm Sand light mode with mechanical switch snap.
4. **Act 4: Peer-to-Sheet Architecture (0:15 - 0:20)** — Direct local-first device sync to your personal Google Sheet with high-speed telemetry audio stream.
5. **Act 5: Grand Finale (0:20 - 0:26)** — Triumphant conclusion track, emblem corona, and launch CTA.

---

## For Everyday Users (The Layman's Guide)

### What is Munshi?
Most expense tracker apps force you to store your private bank details, transactions, and life savings on someone else's company servers. If they go out of business or change their pricing, your data is locked behind a paywall.

**Munshi** (Hindi for *Accountant / Bookkeeper*) changes that. It is a handcrafted, dark-brass themed personal ledger (*Kaala Bahi*) that runs directly in your browser or on your Android phone as a native app — but **stores everything inside your own personal Google Sheet**.

### Why you'll love it:
- **100% Private**: Nobody else ever sees your financial numbers — not even us. It talks directly to your private Google account.
- **Works Offline**: Add expenses or transfer money anywhere, even on a plane. The app syncs seamlessly once you're back online.
- **Home-Screen Widgets & Instant Pop-up**: Resize freely across **`4×3`** (with stacked, scrollable rising-water **Goals cards**), **`4×2`**, and **`2×2`** (circular threshold ring + `− / + / Mic / Scan` grid), plus a quick pop-up overlay synced with your Dark/Light theme.
- **SMS Capture, Automation Bridge & 9 PM Catch-Up Deck (Android APK & Web)**: Log payment texts instantly with **Share → Munshi** from Messages, the **Paste SMS** button on the Add screen, or automate background queuing cleanly on Android using **Samsung Modes & Routines / MacroDroid** (`munshi://log?queue=1&text=…`) without triggering Play Protect fraud blocks. Review queued detections anytime in the **Slack-style Catch-Up Deck** (`N left`, `Undo`, swipe or tap `Discard` / `Confirm`) with a calm **9:00 PM Daily Digest** reminder.
- **Upload Bank Statements (CSV, Excel & Password-Locked PDF)**: In **Accounts → Import** or **Settings** on both Mobile (APK/PWA) and Desktop, upload bank `.csv`, `.xlsx`/`.xls`, or `.pdf` statements (including encrypted Indian bank PDFs unlocked locally on-device) with auto-column mapping, automatic duplicate detection, and 1-tap reconciliation.
- **Share, Upload, or Paste Payment Screenshots & SMS**: Hit **Share → Munshi** straight from **Google Pay, PhonePe, Paytm, BHIM, CRED, Amazon Pay**, or bank apps (ML Kit on Android APK / Web Share Target on PWA), upload an image, press `Ctrl+V` / `Cmd+V` on Desktop Web to scan a clipboard screenshot, or use **Paste SMS** — extracts amount, payee, reference ID, and account privately on your device.
- **Record Entries by Speaking (Android & Web)**: Tap **Speak** (inside Add, Quick entry, Home Widget, or Quick Settings tile) and speak naturally (*"Spent 120 on chai from Kotak"*). Live pitch-wave animation + instant pre-fill confirmation popup.
- **PWA Shortcuts & Quick Entry Everywhere**: Install on **iPhone Safari** (*Add to Home Screen*), **Android Chrome**, or **Desktop** for standalone offline use, long-press shortcuts (**Add expense**, **Add income**, **Scan receipt**, **Voice entry**), sidebar **`+ New entry`**, or press `n` anywhere on Desktop.
- **Bahi Reveal & Theme-Aware Loaders**: Custom animated terracotta & brass Kaala Bahi launch reveal, subtle haptic clicks, and a focused post-install Android welcome flowing straight into the guided tour.
- **Fluid Saving Goals**: Visual animated water cards show exactly how close you are to buying that new phone, laptop, or dream vacation.
- **Monthly Spending Guardrails**: Color-shifting daily-safe pacing bar (`Emerald → Amber → Crimson`) keeps you disciplined before you overspend.
- **Dual Themes**: Obsidian Dark & Warm Sand/Copper Light crafted with Fraunces, Inter, and IBM Plex Mono typography.
- **Zero Cost Forever**: Built on free Google Drive and Apps Script quotas (more than enough for a lifetime of expenses).

---

## 5-Minute Setup Guide

Connecting your private Google Sheet takes just a few minutes (or follow the [5-Step Guided Tour](https://munshi.shreyaas.workers.dev/#/tour) with 1-click copy buttons):

1. **Get & Convert the Official Sheet Template**:
   - Download [`ExpenseManager-template.xlsx`](https://github.com/shreyaass/munshi/raw/main/sheet/ExpenseManager-template.xlsx) and upload it to Google Drive.
   - Open it and on the top bar click **File → Save as Google Sheets** (converting from `.xlsx` to a native Google Spreadsheet unlocks **Extensions → Apps Script** in the new tab).
2. **Add the 3 Apps Script Files**:
   In your sheet, open **Extensions → Apps Script** and add these three files:
   - **`Code.gs`**: Select all existing code and replace it with [`sheet/AppsScript.gs`](https://github.com/shreyaass/munshi/blob/main/sheet/AppsScript.gs).
   - **`ConnectionInfo.html`**: Click **+** next to *Files* → **HTML** → name it **`ConnectionInfo`** → replace its contents with [`apps/script/ConnectionInfo.html`](https://github.com/shreyaass/munshi/blob/main/apps/script/ConnectionInfo.html).
   - **`appsscript.json`**: Click **Project Settings** (gear icon) → tick **Show "appsscript.json" manifest file in editor** → go back to *Editor*, open `appsscript.json`, and replace it with [`apps/script/appsscript.json`](https://github.com/shreyaass/munshi/blob/main/apps/script/appsscript.json).
   - Save with `Ctrl+S` (`⌘S` on Mac).
3. **Run Setup (Single-Sheet Permission Only)**:
   - Reload your Google Sheet tab and click **Munshi → 1. Setup / repair sheet** in the top menu.
   - Authorize when prompted (**Review permissions → Advanced → Go to ... (unsafe) → Allow**).
   - *Privacy guarantee*: Because of `@OnlyCurrentDoc` and `spreadsheets.currentonly`, the script can **only access this single spreadsheet** — nothing else in your Google Drive or account.
4. **Deploy as Web App (Copy the `/exec` URL)**:
   - Back in the Apps Script editor, click **Deploy → New deployment**.
   - Select type **Web app** · **Execute as: `Me`** · **Who has access: `Anyone`**.
   - Click **Deploy** and copy the **Web app URL** shown right there — **it must end in `/exec`** (⚠️ never use a `/dev` test URL).
5. **Copy Token & Connect**:
   - Back in your Google Sheet, click **Munshi → 2. Show connection info**.
   - *(Tip)* Paste & **Save** your `/exec` Web App URL inside that dialog so you always have both values together, then copy your **Access Token**.
   - Open [Munshi Web App](https://munshi.shreyaas.workers.dev/) or the [Signed Android APK](https://github.com/shreyaass/munshi/releases/latest/download/munshi-app-release.apk) and paste both values into **Connect**. Done!

---

## Technical Architecture

Munshi is engineered as a **local-first peer-to-cloud reactive system**:

```text
┌────────────────────────────────────────────────────────┐
│             Munshi Client (Web / Android)              │
│                                                        │
│  React 19 · Vite · Tailwind CSS · Web Audio Engine     │
│  Dexie.js (Encrypted IndexedDB Offline-First Outbox)   │
└───────────────────────────┬────────────────────────────┘
                            │
               Direct HTTPS POST (No Middleman)
               Simple CORS POST to avoid preflight
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│            Google Apps Script Web App (API)            │
│                                                        │
│  doPost() · Bearer Token Auth · LockService (Mutex)    │
│  Formula Injection Sanitizer · Schema Validator        │
└───────────────────────────┬────────────────────────────┘
                            │ Sheet Service API
                            ▼
┌────────────────────────────────────────────────────────┐
│               User's Private Google Sheet              │
│                                                        │
│  Accounts · Entries · Goals · Categories · MonthlyCaps │
└────────────────────────────────────────────────────────┘
```

### Key Engineering Principles
- **Integer Arithmetic Everywhere**: Floating-point math is banned. All currency values are strictly stored and computed in integer paise (₹1 = 100 paise) via `@em/core`.
- **CRDT / Outbox Sync Engine**: Every record contains `{ id, updated_at, device_id, deleted }`. Local changes write instantly to IndexedDB with `dirty=1`. Background sync resolves conflicts with deterministic last-write-wins.
- **Web Audio & Haptic Feedback**: Embedded base64 synthesis for near-zero tap latency and offline operation across Web and Android WebView.
- **Mock Backend for Fast Iteration**: Run `npm run dev` and connect with URL `http://localhost:5173/__mock` and token `dev-token` to develop full features without touching Google APIs.

### Project Structure

```text
├── apps/
│   ├── app/               # React 19 + Vite PWA + Capacitor Android wrapper
│   │   ├── android/       # Native Android Studio project (widgets, QuickAdd overlay, ML Kit OCR, speech)
│   │   ├── public/promo/  # Deployed cinematic promo trailer
│   │   ├── src/           # UI components, pages, receipt/voice parsers, widget bridge
│   │   └── capacitor.config.ts
│   └── script/            # Modular Apps Script source files (.gs)
├── packages/
│   └── core/              # Shared ledger math, receipt/voice parsers & unit tests (@em/core)
├── promo/                 # Standalone full-motion promotional ad source
├── sheet/                 # Bundled AppsScript.gs & Excel template generator
├── scripts/               # Icon & asset generation pipelines
└── LICENSE                # MIT Open Source License
```

---

## Developer Quickstart

### Prerequisites
- Node.js 22+ and npm
- Java OpenJDK 21 (only required if compiling Android APK locally)

### Installation & Local Development

```bash
# Clone the repository
git clone https://github.com/shreyaass/munshi.git
cd munshi

# Install dependencies across all workspaces
npm install

# Start development server with built-in mock backend
npm run dev
```

Visit `http://localhost:5173` in your browser.

### Run Tests & Quality Checks

```bash
npm run typecheck    # Strict TypeScript checks across packages
npm test             # Vitest unit test suite (core calculations & sync)
npm run build        # Production PWA build in apps/app/dist
```

### Automated Cloud Builds (GitHub Actions)

Any commit pushed to `main` automatically runs `.github/workflows/build-apk.yml`, which:
1. Builds the production bundle and syncs Capacitor Android assets.
2. Compiles & signs `munshi-app-release.apk` (`debuggable = false`) using Gradle.
3. Automatically publishes the APK as a direct download on the **[Latest GitHub Release](https://github.com/shreyaass/munshi/releases/latest)**.
4. Deploys the interactive web app & promo to **[GitHub Pages](https://shreyaass.github.io/munshi/)** (and Cloudflare Workers deploys to **[munshi.shreyaas.workers.dev](https://munshi.shreyaas.workers.dev/)**).

---

## Security & Privacy Audited
- No analytics trackers or spyware embedded in application code.
- No third-party servers: direct peer-to-cloud communication between your device and Google's servers.
- Stored credentials and tokens are kept in secure client storage and never broadcasted.

---

## License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for more details.

Crafted by [shreyaass](https://github.com/shreyaass).
