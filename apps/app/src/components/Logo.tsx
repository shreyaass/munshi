import { useEffect, useId, useState, type SVGProps } from 'react';

export interface LogoProps extends SVGProps<SVGSVGElement> {
  /** 'static' for compact nav marks, 'reveal' for one-shot Bahi Reveal, 'loop' for themed loaders. */
  mode?: 'static' | 'reveal' | 'loop';
}

export function Logo({
  className = 'h-9 w-9 shrink-0',
  mode = 'static',
  ...props
}: LogoProps) {
  const auraGradId = `munshi-aura-${useId().replace(/:/g, '')}`;
  const modeClass =
    mode === 'reveal'
      ? 'munshi-logo-reveal'
      : mode === 'loop'
        ? 'munshi-logo-loop'
        : '';

  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      role="img"
      aria-label="Munshi logo"
      className={`${className} ${modeClass}`.trim()}
      {...props}
    >
      {mode !== 'static' && (
        <>
          <defs>
            <radialGradient id={auraGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.48" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle className="munshi-logo-aura" cx="50" cy="50" r="46" fill={`url(#${auraGradId})`} />
        </>
      )}
      {/* Terracotta Bahi Cover */}
      <rect className="munshi-logo-cover" x="24" y="20" width="52" height="60" rx="5" fill="#A95F32" />
      {/* Brass Gold Spine */}
      <path
        className="munshi-logo-spine"
        d="M29 20H35V80H29A5 5 0 0 1 24 75V25A5 5 0 0 1 29 20Z"
        fill="#C8A45C"
      />
      {/* Traditional Arch */}
      <g transform="translate(57 52) scale(.5) translate(-50 -47)">
        <path
          className="munshi-logo-arch"
          d="M28 80V46C28 34 38 28 44 24C47 22 49 20 50 14C51 20 53 22 56 24C62 28 72 34 72 46V80"
          fill="none"
          stroke="#C8A45C"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      {/* Bookmark Ribbon */}
      <path className="munshi-logo-ribbon" d="M62 80V91L66 87L70 91V80Z" fill="#C8A45C" />
    </svg>
  );
}

/** Shared Stitched Terracotta & Gold Cover SVG used across Ledger splash & sync loaders. */
function BahiFrontCoverSvg({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <rect x="24" y="20" width="52" height="60" rx="5" fill="#A95F32" />
      <path d="M29 20H35V80H29A5 5 0 0 1 24 75V25A5 5 0 0 1 29 20Z" fill="#C8A45C" />
      <line x1="26" y1="29" x2="33" y2="29" stroke="#8C4A24" strokeOpacity="0.35" strokeWidth="1" />
      <line x1="26" y1="71" x2="33" y2="71" stroke="#8C4A24" strokeOpacity="0.35" strokeWidth="1" />
      <rect x="38" y="25" width="33" height="50" rx="2.5" stroke="#C8A45C" strokeOpacity="0.32" strokeWidth="0.8" />
      <g transform="translate(57 52) scale(.5) translate(-50 -47)">
        <path
          d="M28 80V46C28 34 38 28 44 24C47 22 49 20 50 14C51 20 53 22 56 24C62 28 72 34 72 46V80"
          stroke="#C8A45C"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

interface MunshiLoaderProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

/**
 * Kaala Bahi theme-matched loading state featuring the mini open Munshi Bahi
 * smoothly flipping ivory ledger pages while syncing.
 */
export function MunshiLoader({
  title = 'Opening Munshi…',
  subtitle = 'Syncing your Google Sheet',
  compact = false,
}: MunshiLoaderProps) {
  return (
    <div
      className={`flex w-full flex-col items-center justify-center gap-4 bg-bg px-6 text-text select-none ${
        compact ? 'min-h-[55vh] rounded-3xl' : 'min-h-dvh'
      }`}
    >
      <div className="relative flex items-center justify-center munshi-ledger-scene">
        <div className="pointer-events-none absolute h-24 w-24 rounded-full bg-accent/15 blur-2xl" />
        <div className={`relative munshi-ledger-scene ${compact ? 'h-16 w-16' : 'h-20 w-20'}`}>
          {/* Open cream base + left open cover */}
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" fill="none">
            <rect x="23" y="19" width="54" height="62" rx="5.5" fill="#7D411E" />
            <rect x="26" y="21" width="50" height="58" rx="3" fill="#E4D9C5" />
            <rect x="26" y="21.5" width="48" height="57" rx="2.5" fill="#FDF8EE" />
            <line x1="34" y1="36" x2="66" y2="36" stroke="#A95F32" strokeOpacity="0.24" strokeWidth="1.4" />
            <line x1="34" y1="46" x2="62" y2="46" stroke="#A95F32" strokeOpacity="0.24" strokeWidth="1.4" />
            <line x1="34" y1="56" x2="64" y2="56" stroke="#A95F32" strokeOpacity="0.24" strokeWidth="1.4" />
            <path d="M62 80V91L66 87L70 91V80Z" fill="#C8A45C" />
          </svg>
          {/* Flipping ivory pages */}
          <svg className="munshi-spine-hinge munshi-loader-pg-b absolute inset-0 h-full w-full" viewBox="0 0 100 100" fill="none">
            <rect x="26" y="21.5" width="48" height="57" rx="2.5" fill="#FAF2E4" stroke="#C8A45C" strokeOpacity="0.45" strokeWidth="0.7" />
          </svg>
          <svg className="munshi-spine-hinge munshi-loader-pg-a absolute inset-0 h-full w-full" viewBox="0 0 100 100" fill="none">
            <rect x="26" y="21.5" width="48" height="57" rx="2.5" fill="#FFFDF8" stroke="#C8A45C" strokeOpacity="0.5" strokeWidth="0.7" />
          </svg>
          {/* Slightly hinged-open Bahi cover on spine */}
          <div
            className="munshi-spine-hinge absolute inset-0 h-full w-full"
            style={{ transform: 'rotateY(-128deg)' }}
          >
            <BahiFrontCoverSvg className="h-full w-full" />
          </div>
        </div>
      </div>

      <div className="text-center space-y-1.5">
        <p className="font-display text-lg font-medium text-text tracking-tight">{title}</p>
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">{subtitle}</p>
      </div>

      <div className="h-[3px] w-36 overflow-hidden rounded-full bg-line/70">
        <div className="munshi-ink-rail h-full w-16 rounded-full bg-gradient-to-r from-transparent via-accent to-transparent" />
      </div>
    </div>
  );
}

const BOOT_KEY = 'munshi.boot_seen';

/**
 * Cold-launch 3.2s Opening Ledger animation across Web, PWA, and Android APK:
 * 1. Holds centered on official Munshi Bahi cover so brand registers clearly.
 * 2. Swings leather cover open and wave-flips 5 illustrated ledger sheets.
 * 3. Smoothly dives into the open page straight into the live app.
 * Skipped automatically on quick-action / Share intents and reduced-motion setups.
 */
export function MunshiStartupSplash() {
  const [phase, setPhase] = useState<'show' | 'fade' | 'done'>(() => {
    if (typeof window === 'undefined') return 'done';
    try {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const hashAndSearch = `${window.location.search}${window.location.hash}`;
      const isQuickIntent =
        hashAndSearch.includes('shared=') ||
        hashAndSearch.includes('action=') ||
        hashAndSearch.includes('direction=');
      if (reduced || isQuickIntent || sessionStorage.getItem(BOOT_KEY) === '1') {
        return 'done';
      }
      sessionStorage.setItem(BOOT_KEY, '1');
      return 'show';
    } catch {
      return 'done';
    }
  });

  useEffect(() => {
    if (phase !== 'show') return;
    const fadeTimer = window.setTimeout(() => setPhase('fade'), 2850);
    const doneTimer = window.setTimeout(() => setPhase('done'), 3220);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-bg text-text overflow-hidden transition-opacity duration-350 ${
        phase === 'fade' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="pointer-events-none absolute h-64 w-64 rounded-full bg-accent/15 blur-3xl" />

      <div className="munshi-ledger-splash-cam munshi-ledger-scene relative z-10 flex flex-col items-center justify-center pointer-events-none">
        <div className="relative h-40 w-40 munshi-ledger-scene flex items-center justify-center">
          {/* Base Open Sheet (Balances & Totals Sketch) */}
          <svg className="absolute inset-0 h-full w-full drop-shadow-2xl" viewBox="0 0 100 100" fill="none">
            <defs>
              <linearGradient id="munshi-spine-gutter" x1="25" y1="50" x2="38" y2="50" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#A95F32" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#A95F32" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect x="23" y="19" width="54" height="62" rx="5.5" fill="#7D411E" />
            <rect x="26" y="21" width="50" height="58" rx="3" fill="#E4D9C5" />
            <rect x="26" y="21.5" width="48" height="57" rx="2.5" fill="#FDF8EE" />
            <rect x="26" y="21.5" width="12" height="57" fill="url(#munshi-spine-gutter)" />
            <text x="33" y="30" fill="#A95F32" fontSize="4.4" fontFamily="monospace" fontWeight="700" opacity="0.8">BALANCES</text>
            <rect x="33" y="33" width="34" height="7" rx="1.5" fill="#A95F32" fillOpacity="0.12" />
            <rect x="33" y="43" width="15" height="12" rx="1.5" fill="#6FB38F" fillOpacity="0.22" />
            <rect x="52" y="43" width="15" height="12" rx="1.5" fill="#C8A45C" fillOpacity="0.25" />
            <line x1="33" y1="62" x2="67" y2="62" stroke="#A95F32" strokeOpacity="0.28" strokeWidth="1.2" />
            <line x1="33" y1="67" x2="58" y2="67" stroke="#A95F32" strokeOpacity="0.28" strokeWidth="1.2" />
            <path d="M62 80V91L66 87L70 91V80Z" fill="#C8A45C" />
          </svg>

          {/* Page 5 (History Calendar Dots) */}
          <svg className="munshi-spine-hinge munshi-ledger-pg-5 absolute inset-0 h-full w-full" viewBox="0 0 100 100" fill="none">
            <rect x="26" y="21.5" width="48" height="57" rx="2.5" fill="#FAF2E4" stroke="#C8A45C" strokeOpacity="0.4" strokeWidth="0.6" />
            <text x="33" y="30" fill="#A95F32" fontSize="4.2" fontFamily="monospace" fontWeight="700" opacity="0.75">HISTORY</text>
            <circle cx="37" cy="39" r="2.2" fill="#6FB38F" opacity="0.7" />
            <circle cx="45" cy="39" r="2.2" fill="#E8876C" opacity="0.7" />
            <circle cx="53" cy="39" r="2.2" fill="#C8A45C" opacity="0.7" />
            <circle cx="61" cy="39" r="2.2" fill="#6FB38F" opacity="0.7" />
            <circle cx="37" cy="48" r="2.2" fill="#C8A45C" opacity="0.7" />
            <circle cx="45" cy="48" r="2.2" fill="#6FB38F" opacity="0.7" />
            <circle cx="53" cy="48" r="2.2" fill="#E8876C" opacity="0.7" />
            <line x1="33" y1="60" x2="65" y2="60" stroke="#A95F32" strokeOpacity="0.22" strokeWidth="1.2" />
          </svg>

          {/* Page 4 (Sunburst Categories Ring) */}
          <svg className="munshi-spine-hinge munshi-ledger-pg-4 absolute inset-0 h-full w-full" viewBox="0 0 100 100" fill="none">
            <rect x="26" y="21.5" width="48" height="57" rx="2.5" fill="#FCF6EA" stroke="#C8A45C" strokeOpacity="0.4" strokeWidth="0.6" />
            <text x="33" y="30" fill="#A95F32" fontSize="4.2" fontFamily="monospace" fontWeight="700" opacity="0.75">CATEGORIES</text>
            <circle cx="50" cy="50" r="12" stroke="#C8A45C" strokeWidth="4" strokeDasharray="28 48" opacity="0.8" />
            <circle cx="50" cy="50" r="12" stroke="#6FB38F" strokeWidth="4" strokeDasharray="20 56" strokeDashoffset="-30" opacity="0.8" />
            <circle cx="50" cy="50" r="12" stroke="#D1784B" strokeWidth="4" strokeDasharray="16 60" strokeDashoffset="-52" opacity="0.8" />
            <circle cx="50" cy="50" r="6" fill="#FDF8EE" />
          </svg>

          {/* Page 3 (Goal Water Waves) */}
          <svg className="munshi-spine-hinge munshi-ledger-pg-3 absolute inset-0 h-full w-full" viewBox="0 0 100 100" fill="none">
            <rect x="26" y="21.5" width="48" height="57" rx="2.5" fill="#FAF2E4" stroke="#C8A45C" strokeOpacity="0.4" strokeWidth="0.6" />
            <text x="33" y="30" fill="#A95F32" fontSize="4.2" fontFamily="monospace" fontWeight="700" opacity="0.75">GOALS WAVE</text>
            <rect x="33" y="35" width="34" height="28" rx="3" fill="#EFE6D5" stroke="#C8A45C" strokeOpacity="0.45" strokeWidth="0.8" />
            <path d="M33,49 Q41,45 50,49 T67,49 L67,63 L33,63 Z" fill="#6FB38F" fillOpacity="0.45" />
            <path d="M33,52 Q42,55 50,51 T67,52 L67,63 L33,63 Z" fill="#C8A45C" fillOpacity="0.4" />
          </svg>

          {/* Page 2 (Monthly Cap Ruler) */}
          <svg className="munshi-spine-hinge munshi-ledger-pg-2 absolute inset-0 h-full w-full" viewBox="0 0 100 100" fill="none">
            <rect x="26" y="21.5" width="48" height="57" rx="2.5" fill="#FDF8EE" stroke="#C8A45C" strokeOpacity="0.45" strokeWidth="0.6" />
            <text x="33" y="30" fill="#A95F32" fontSize="4.2" fontFamily="monospace" fontWeight="700" opacity="0.75">MONTHLY CAP</text>
            <text x="33" y="41" fill="#14171B" fontSize="7" fontFamily="monospace" fontWeight="700" opacity="0.8">₹24,850</text>
            <line x1="34" y1="50" x2="34" y2="57" stroke="#6FB38F" strokeWidth="2" strokeLinecap="round" />
            <line x1="39" y1="50" x2="39" y2="57" stroke="#6FB38F" strokeWidth="2" strokeLinecap="round" />
            <line x1="44" y1="50" x2="44" y2="57" stroke="#6FB38F" strokeWidth="2" strokeLinecap="round" />
            <line x1="49" y1="50" x2="49" y2="57" stroke="#C8A45C" strokeWidth="2" strokeLinecap="round" />
            <line x1="54" y1="50" x2="54" y2="57" stroke="#DCD5C9" strokeWidth="2" strokeLinecap="round" />
            <line x1="59" y1="50" x2="59" y2="57" stroke="#DCD5C9" strokeWidth="2" strokeLinecap="round" />
          </svg>

          {/* Page 1 (Kaala Bahi Title Page) */}
          <svg className="munshi-spine-hinge munshi-ledger-pg-1 absolute inset-0 h-full w-full" viewBox="0 0 100 100" fill="none">
            <rect x="26" y="21.5" width="48" height="57" rx="2.5" fill="#FFFDF8" stroke="#C8A45C" strokeOpacity="0.5" strokeWidth="0.6" />
            <text x="50" y="42" textAnchor="middle" fill="#A95F32" fontSize="6.5" fontFamily="Georgia,serif">Kaala Bahi</text>
            <line x1="38" y1="47" x2="62" y2="47" stroke="#C8A45C" strokeWidth="0.9" />
            <text x="50" y="55" textAnchor="middle" fill="#5F6670" fontSize="4" fontFamily="monospace">PRIVATE LEDGER</text>
          </svg>

          {/* Front Terracotta Leather Cover (holds steady 0..26%, then swings open) */}
          <div className="munshi-spine-hinge munshi-ledger-splash-cover absolute inset-0 h-full w-full">
            <BahiFrontCoverSvg className="h-full w-full" />
          </div>
        </div>

        <div className="munshi-ledger-caption mt-2 text-center">
          <p className="font-display text-2xl font-medium tracking-tight text-text">Munshi</p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
            Kaala Bahi · Your Ledger
          </p>
        </div>
      </div>
    </div>
  );
}
