# Android SMS & Payment Screenshot Auto-Capture Guide

Munshi keeps all parsing **100% offline on your device** — no Google Play Restricted SMS permissions, zero Play-Protect warnings, and nothing leaves your phone except straight into your own Google Sheet.

```mermaid
flowchart LR
  A["UPI / Bank Alert\nor Screenshot"] --> B{"Choose Trigger"}
  B -->|Instant Manual| C["Share Sheet → Munshi"]
  B -->|Hands-Free SMS| D["Samsung Routines\nor MacroDroid"]
  C --> E["Munshi Catch-Up Queue\n(Offline Parser)"]
  D --> E
  E --> F["1-Tap Approve\nor Swipe Skip"]
```

---

## Method 1 · Zero-Setup Share (Works on Any Android Phone)

1. Open any **GPay / PhonePe / Paytm payment receipt** or highlight a **bank SMS**.
2. Tap **Share → Munshi**.
3. Munshi automatically extracts **Amount**, **Merchant / Payee**, **Account**, and **Category**, and opens Quick Add pre-filled (or queues it for review).

> *Optional screenshot slot:* Add your phone Share Sheet screenshot here (`docs/images/share-munshi.png`) if publishing screenshots later.

---

## Method 2 · Hands-Free Background Queue (Samsung Modes & Routines)

Best for **Samsung Galaxy** phones (no extra app needed):

1. Open **Settings → Modes and Routines → Routines → `+`**.
2. **If (Trigger):** **Notification received** → Pick your Banking / Messages / SMS app → Filter keywords like `debited`, `credited`, `paid`, `UPI`.
3. **Then (Action):** Choose **Open webpage** / **Open link** and paste:
   ```text
   munshi://log?queue=1&text=[Notification text]
   ```
   *(Copy this exact URI directly from **Munshi → Settings → Automation → Copy URI**.)*
4. Tap **Done**. From now on, alerts queue silently in your **Catch-Up Deck** and ask once at **9:00 PM** (or live) for 1-tap approval.

---

## Method 3 · Hands-Free on Any Android (MacroDroid)

1. Install **MacroDroid** (free) → tap **Add Macro**.
2. **Trigger:** *Device Events → Notification → Notification Received* → select SMS / Google Messages / Banking apps.
3. **Action:** *Applications → Open Website / HTTP GET* → set URL to:
   ```text
   munshi://log?queue=1&text={notification}
   ```
   Enable **URL Encode** so spaces and `₹` symbols pass cleanly.
4. Save the macro. Every incoming bank alert lands in Munshi's **Catch-Up Deck** for fast swipe review.
