# Future Scope — Zero-Cost Smart Transaction Capture

This document tracks Munshi's upcoming automation & convenience features. Every feature here must honor two hard constraints:

1. **₹0 Cost Forever**: No paid OCR cloud APIs, no LLM API keys, no hosted intermediary backend, and no paid Account Aggregator fees.
2. **100% Privacy-First**: All image OCR, text parsing, account matching, and duplicate detection run **locally on-device**. Data only leaves the device when synced directly to the user's own private Google Sheet.

---

## Phase 1 — Share / Upload Payment Screenshot & Quick Paste (`Implemented — v1.2`)

**Goal:** Right after paying via GPay, PhonePe, Paytm, BHIM, or any bank app (e.g., IPPB, SBI, HDFC, Kotak), the user taps **Share → Munshi** (on Android APK / installed PWA) or uploads/pastes in **Web/Desktop** (`Add` / `AddModal`), and Munshi opens pre-filled for a **human-confirmed 1-tap Save**.

### 1. Real-World Receipt Variants Analyzed

| Source | Layout & Keys Observed | Extracted Fields |
| :--- | :--- | :--- |
| **GPay (Paid)** | `₹2,907` · `Paid to` → `SARVESH VIDYANAND GADHAVE` · `Banking name: ...` · `26 November 2026, 2:53 pm` | `direction: expense`, `amountPaise: 290700`, `payee: SARVESH VIDYANAND GADHAVE`, `date: 2026-11-26` *(no bank shown → default account)* |
| **GPay (Received / Detail)** | `From SHREYAS VISHVANATH DHAVALE` · `₹1,000` · note chip `Kharcha` · `27 Nov 2026, 12:26 pm` · `Kotak Mahindra Bank 0510` · `UPI transaction ID 633111085986` · `To:` / `From:` | `direction: income` *(or self-transfer check)*, `amountPaise: 100000`, `payee: SHREYAS VISHVANATH DHAVALE`, `notes: Kharcha · UPI 633111085986`, `accountHint: Kotak / 0510`, `date: 2026-11-27` |
| **Bank App (e.g., India Post Payments Bank)** | `Transaction Successful` · `Date: 13 Aug 2026 10:36 PM` · `Amount` → `₹ 10,000.00` · `Debit Account` → `Savings A/C: XXXXXX6613` · `Beneficiary Name` *(OCR may read `Benef ciary`)* → `SARVESH VIDYANAND GADHAVE` · `Beneficiary BHIM UPI ID` · `Ref No:- 622591677085` | `direction: expense`, `amountPaise: 1000000`, `payee: SARVESH VIDYANAND GADHAVE`, `accountHint: India Post / 6613`, `utr: 622591677085`, `date: 2026-08-13` |

### 2. How Different Bank Keys & Layouts Are Solved (`@em/core` Hybrid Parser)

Instead of fragile per-bank hardcoding (`if gpay ... else if ippb ...`), `packages/core/src/receiptParser.ts` uses a **3-Layer Hybrid Pipeline**:

1. **Layer 1 — Key-Alias Normalization & Stacked Line Scanner**
   - Normalizes OCR artifacts (collapsed spaces, missing `i` in `Benef ciary` via fuzzy regex `/benef.?ciary/i`, `Rs.`/`INR`/`₹` variants).
   - Scans both **inline** (`Date: 13 Aug 2026 10:36 PM`, `Ref No:- 622591677085`) and **label-above-value** stacked blocks (`Paid to` → next line, `Amount` → next line `₹ 10,000.00`).
   - Canonical alias groups:
     - **Expense signals**: `Paid to`, `Paid`, `Debit Account`, `Debited`, `Beneficiary Name`, `Sent to`, `Payment to`, `Merchant`
     - **Income signals**: `Received from`, `Credit Account`, `Credited`, `Sender Name`, `Remitter`, header `From <NAME>` (when `Debit Account` / `Paid to` is absent)
     - **Payee aliases**: `Paid to`, `Beneficiary Name`, `Merchant`, `Received from`, `To` / `From` (skipping masked `@upi` handle lines unless no display name exists)
     - **Account matching**: Matches masked last-4 digits (`0510`, `XXXXXX6613` → `6613`) and bank names (`Kotak`, `India Post`, `HDFC`, `SBI`, `ICICI`, `Axis`) against the user's configured `Accounts` (`bank_name` + `last4`).
     - **Reference / Dedupe key**: Extracts 12-digit UPI UTR / Ref (`UPI transaction ID`, `Ref No`, `UTR`) to warn if the screenshot was already logged.
2. **Layer 2 — Smart Fallbacks (For Unseen Banks)**
   - If a bank uses unfamiliar labels:
     - Currency amount regex (`₹`, `Rs`, `INR`) ignoring 12-digit UTRs and 4-digit account suffixes.
     - Universal date regex (`DD MMM YYYY`, `DD MMMM YYYY`, `DD/MM/YYYY`, `YYYY-MM-DD`).
     - Fallback counterparty heuristic (prominent name line near amount or payee section).
3. **Layer 3 — Human-in-the-Loop Pre-Fill & Local Category Memory**
   - Never silently writes unverified OCR output directly to Google Sheets.
   - Always opens `Add` / `AddModal` pre-filled with a **"Scanned from receipt — review & Save"** pill, defaulting unmatched accounts cleanly and remembering local `payee -> categoryId` preferences in IndexedDB (`db.meta`) for repeat merchants.

### 3. Platform Delivery (All Free & On-Device)

- **Android APK (Capacitor 8) — Widgets, Voice & Share (`Implemented`)**:
  - **4×2 Home-Screen Widget + Quick Settings Tile**: `MunshiWidgetProvider` + `MunshiQuickTileService` mirror the exact in-app resolved theme (`Obsidian Dark` vs `Warm Copper Light`), monthly limit left, safe/day, today's spend, **`− Expense`**, **`+ Income`**, **`⊡ Scan`**, **`🎙` Voice**, and top category chips via `MunshiWidgetPlugin`, opening the `<100ms` translucent `QuickAddActivity` floating confirmation popup (Category, Bank, Amount, Remark, native ML Kit `⊡ Scan`, and `en-IN` `RecognizerIntent` voice dictation parsed via `NativeVoiceParser`).
  - **Share & Gallery ML Kit OCR**: `ACTION_SEND` (`image/*` & `text/plain`) + `pickAndScanImage()` in `ShareReceiverPlugin` (`com.google.mlkit:text-recognition:16.0.1`).
- **PWA / Web (`Implemented`)**:
  - **`🎙️ Speak` / `Scan Screenshot` / `Paste SMS`** inside `Add` & `AddModal` (Web Speech API `en-IN` + `@em/core` `parseVoiceText()`, lazy WASM `tesseract.js` on web, native `RecognizerIntent` + ML Kit inside APK).
  - PWA Service Worker (`sw.js`) + `share_target` + 4 app shortcuts (`Add expense`, `Add income`, `Scan receipt`, `Voice entry`) in `manifest.webmanifest`, plus global desktop `'n'` quick-add keyboard shortcut in `Layout.tsx`.

---

## Phase 2 — Opt-in Hands-Free Android Capture (`NotificationListenerService` / SMS) (`Implemented`)

**Goal:** Eliminate even the 2-tap screenshot share for Android APK users without interrupting active phone use.

- Added opt-in Android `MunshiNotificationListener` scoped strictly to payment apps (GPay, PhonePe, Paytm, BHIM, CRED, banks) and SMS/Messages notifications (`POST_NOTIFICATIONS` + 2-step Android 13+ Restricted Settings guide in `Settings`).
- Quiet instant Android notification with exact thumb-ergonomic action bar (**`Ignore`** left · **`Edit`** middle · **`Confirm ₹X`** right), smart UPI + SMS 5-minute/UTR merge, OTP/promo filtering (`@em/core` `autoCapture.ts`), and **9:00 PM Daily Check-In Digest** when pending items remain.
- Built Slack-inspired **`CatchUpDeckModal`** (`N left`, `Undo`, inline editing, swipe + animated **`Discard`** / **`Confirm`** SVG buttons) triggered from notifications, the 9 PM digest, or the `Dashboard` **"Pending Review"** strip.

---

## Phase 3 — Month-End Bank Statement Import (Reconciliation) (`Implemented`)

- Client-side **CSV / XLSX / PDF Statement Importer** (`StatementImportSheet.tsx` + `statementReader.ts` + `@em/core` `statement.ts` & `pdfTable.ts`) available on **both Mobile App (Android APK / PWA) and Web/Desktop** (`Accounts` / `Settings`), adhering strictly to Munshi's Light + Dark theme tokens, approved fonts (`Fraunces`, `Inter`, `IBM Plex Mono`), and theme-matched SVG icons.
- Strict client-side file-size, magic-byte, and binary validation + native coordinate table reconstruction & password unlock prompt for password-protected Indian bank PDFs (`pdfjs-dist`, 100% offline).
- Mobile-friendly file picker (`<input type="file">`) + responsive card-based preview and review layout so mobile users can upload statements directly from their phone just as easily as desktop users.
- Interactive column mapper (`Date`, `Narration`, `Debit`, `Credit`) + automatic duplicate check against existing rows (`same date + exact amount`) so users can reconcile cash/card gaps missed during the week.
