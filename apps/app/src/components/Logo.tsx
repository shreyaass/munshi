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

interface MunshiLoaderProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

/**
 * Kaala Bahi theme-matched loading state featuring the looping Bahi Reveal mark
 * and a subtle sweeping ink rail.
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
      <div className="relative flex items-center justify-center">
        <div className="pointer-events-none absolute h-24 w-24 rounded-full bg-accent/15 blur-2xl" />
        <Logo mode="loop" className={compact ? 'h-14 w-14' : 'h-16 w-16'} />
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
 * One-time per session cold-launch Bahi Reveal curtain across Android, Web, and PWA.
 * Skipped automatically for share/widget intents so quick logging stays instant.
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
    const fadeTimer = window.setTimeout(() => setPhase('fade'), 950);
    const doneTimer = window.setTimeout(() => setPhase('done'), 1220);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-bg text-text transition-opacity duration-300 ${
        phase === 'fade' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="pointer-events-none absolute h-56 w-56 rounded-full bg-accent/15 blur-3xl" />
      <Logo mode="reveal" className="h-24 w-24" />
      <div className="mt-3 text-center">
        <p className="font-display text-2xl font-medium tracking-tight text-text">Munshi</p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          Kaala Bahi · Your Ledger
        </p>
      </div>
    </div>
  );
}
