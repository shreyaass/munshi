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
- Pushing to `main` triggers `.github/workflows/build-apk.yml`, which automatically deploys the updated Web App / Landing Page to GitHub Pages and builds `munshi-app-debug.apk`.
