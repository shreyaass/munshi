# Munshi Repository Agent Guidelines

## 1. Updating Website Features (`FEATURES.md` Only)
- The interactive feature tiles on the Web Landing page (`apps/app/src/pages/Landing.tsx` & `apps/app/src/components/LandingFeatures.tsx`) are sourced dynamically from **`FEATURES.md`** at the repository root via `apps/app/src/lib/featuresCatalog.ts`.
- Whenever asked to add, rename, rewrite, or reorder features on the website:
  - **Only edit `FEATURES.md`** using the format:
    `## <Number> | <Short Card Label> | icon:<material_icon_name> | anim:<limits|goals|accounts|history|offline|theme|widget|scan|voice|generic>`
  - Do **not** hardcode feature cards inside `Landing.tsx` or modify React UI files unless adding a brand-new custom SVG animation key in `LandingFeatures.tsx`.
- Copy guidelines:
  - Keep titles and descriptions layman-friendly (e.g. "Share or upload payment screenshots", "Log entries by speaking" — avoid internal tech terms like OCR/ML Kit/Tesseract or ambiguous `"Log in"` phrasing).

## 2. Verification, Git Commits & Live Updates
- Never commit or push changes to GitHub unless the user explicitly asks or confirms.
- If the user asks to update features only via `FEATURES.md`, stage and push **only `FEATURES.md`** (alongside any explicit request) without uploading unrelated code files.
- Before pushing any change to `main`, run:
  `npm run typecheck && npm test && npm run build`
- Pushing to `main` triggers `.github/workflows/build-apk.yml`, which automatically deploys the updated Web App / Landing Page to GitHub Pages and builds signed `munshi-app-release.apk`.

## 3. UI Theme, Fonts, SVG Icons & Light/Dark Parity (Mandatory for All Features)
Every new screen, modal, sheet, card, widget, and feature built from here onward MUST strictly match the **Munshi Kaala Bahi** design system defined in `apps/app/src/index.css`:

- **Light + Dark Mode Adaptable (`--color-*` Semantic Tokens Only):**
  - Every page and component must look intentional and maintain legible contrast in both **Obsidian Brass (Dark: `.dark`)** and **Warm Copper (Light: `:root`)**.
  - Always use the semantic theme tokens from `apps/app/src/index.css`:
    - Surfaces & borders: `bg-bg`, `bg-surface`, `bg-raised`, `border-line`
    - Text & accents: `text-text`, `text-muted`, `text-accent`, `bg-accent`, `text-on-accent`
    - Semantic statuses & goals: `text-income`, `text-expense`, `goal-ok` / `goal-ok-soft`, `goal-warn` / `goal-warn-soft`, `goal-low` / `goal-low-soft`
  - Never hardcode raw one-theme colors (such as `bg-white`, `text-black`, `slate-*`, `gray-*`) without semantic token counterparts.

- **Approved Theme Fonts Only:**
  - Use only the three theme font families configured in `apps/app/src/index.css`:
    - **Editorial Headings / Display Titles:** `Fraunces` (`font-display`, weight 500)
    - **UI Copy / Controls / Body:** `Inter` (`font-sans`, default body font)
    - **Numbers, Currency, Dates, Code & Tabular Metrics:** `IBM Plex Mono` (`font-mono`, `.money`, `.tabular`)
  - Do not introduce external or unapproved fonts.

- **SVG Icons Only (Theme-Matched, Never Font Ligatures or Raw Emojis):**
  - Use **only crisp inline `<svg>` icons** (custom theme-matched SVGs or `lucide-react` SVGs with consistent rounded strokes) styled with `currentColor` and theme color tokens (`text-accent`, `text-text`, `text-muted`, `text-income`, `text-expense`) so icons automatically adapt to both Light and Dark themes and work offline.
  - Do **not** use external icon-font ligatures (such as Material Symbols text ligatures) or raw Unicode emojis as UI icons in any new components or pages. *(Keep `FEATURES.md`'s existing `icon:<name>` metadata format intact unless migrating the landing feature catalog itself.)*
  - For branding, use Munshi's official SVG mark (`apps/app/public/icons/logo.svg` / `MunshiLogo`).

## 4. Cross-Platform Feature Parity (Web, PWA & Mobile APK)
- New features — including **Bank Statement Upload & Reconciliation (CSV / XLSX)** — must work cleanly on **both Web/Desktop and Mobile (PWA + Capacitor Android APK)**, not desktop-only.
- Ensure responsive mobile-first layouts, touch-friendly targets, mobile file-picker compatibility inside WebView/PWA, safe-area insets (`.safe-bottom`), and full Light + Dark mode support.
