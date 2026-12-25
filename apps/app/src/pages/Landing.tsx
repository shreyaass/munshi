import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, FileSpreadsheet, LayoutGrid, Moon, ShieldCheck, Sun } from 'lucide-react';
import { FluidWaterLayer } from '../components/GoalCard';
import { Icon, type IconName } from '../components/Icon';
import { FeatureExplorer, SectionDivider } from '../components/LandingFeatures';
import { Logo } from '../components/Logo';
import { getFeaturesCatalog } from '../lib/featuresCatalog';
import { sound } from '../lib/sound';
import { useTheme } from '../lib/theme';

const CAPABILITIES = getFeaturesCatalog();

const PRIVACY_RULES: { label: string; title: string; desc: string; icon: IconName }[] = [
  {
    label: 'ARCHITECTURE',
    title: 'Zero Munshi servers or accounts',
    desc: 'There is no Munshi login, cloud database, or analytics pixel. Everything runs on your device and talks directly to your spreadsheet.',
    icon: 'dns',
  },
  {
    label: 'DRIVE SCOPE',
    title: 'Access restricted to one spreadsheet',
    desc: 'Our Apps Script manifest uses spreadsheets.currentonly and @OnlyCurrentDoc — it cannot view or open any other file in your Google Drive.',
    icon: 'lock',
  },
  {
    label: 'AUTHENTICATION',
    title: 'Protected by your 256-bit token',
    desc: 'Every sync request must carry your personal Access Token stored in Google ScriptProperties. Rotate it anytime from the sheet menu.',
    icon: 'key',
  },
  {
    label: 'OWNERSHIP',
    title: 'Plain rows, zero lock-in',
    desc: 'Open your Google Sheet directly, filter transactions, build your own charts, or export to Excel/CSV whenever you wish.',
    icon: 'table_chart',
  },
];

const SETUP_STEPS_PREVIEW: { num: string; title: string; detail: string }[] = [
  { num: '1', title: 'Download & save as Sheet', detail: 'Template .xlsx → File → Save as Google Sheets' },
  { num: '2', title: 'Add 3 script files', detail: 'Code.gs, ConnectionInfo.html, appsscript.json' },
  { num: '3', title: 'Run Setup once', detail: 'Munshi → 1. Setup / repair sheet' },
  { num: '4', title: 'Deploy /exec Web App', detail: 'Copy /exec URL & Access Token' },
  { num: '5', title: 'Paste & start tracking', detail: 'Syncs Android, Web & PWA' },
];

const PREVIEW_ACCOUNTS: { name: string; amount: string; toneClass: string }[] = [
  { name: 'HDFC · Salary', amount: '₹1,18,400', toneClass: 'text-income font-semibold' },
  { name: 'UPI · Everyday', amount: '₹14,250', toneClass: 'text-text font-semibold' },
  { name: 'Cash Wallet', amount: '₹3,800', toneClass: 'text-text font-semibold' },
];

function LiveLedgerPreview() {
  const [cycle, setCycle] = useState(0);
  const [filled, setFilled] = useState(true);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setFilled(false);
      window.setTimeout(() => {
        setCycle((c) => c + 1);
        setFilled(true);
      }, 220);
    }, 6200);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <figure className="rounded-3xl border border-line/80 bg-surface/80 backdrop-blur-md p-5 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.06)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.45)] space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Monthly Limit Card with Animated Fill */}
        <div className="lg:col-span-5 rounded-2xl border border-line bg-bg/70 p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Monthly Limit</span>
            <span className="font-mono text-[11px] text-accent font-semibold bg-accent/10 border border-accent/20 px-2.5 py-0.5 rounded-full">
              ₹1,420 / day safe
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold text-text">₹24,850</span>
              <span className="text-xs text-muted">left of ₹45,000</span>
            </div>
            <div className="mt-3 h-2.5 w-full rounded-full bg-raised overflow-hidden">
              <motion.div
                key={`limit-${cycle}`}
                initial={{ width: '0%' }}
                animate={{ width: filled ? '45%' : '0%' }}
                transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-accent shadow-[0_0_12px_rgba(200,164,92,0.45)]"
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-muted border-t border-line/60 pt-3 font-mono">
            <span>Spent: ₹20,150</span>
            <span className="text-income">On track</span>
          </div>
        </div>

        {/* Accounts (One-by-One Stagger) & Goals (Moving SVG Waves) */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-line bg-bg/70 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Accounts</span>
              <Icon name="account_balance_wallet" size={16} className="text-accent" />
            </div>
            <div key={`accounts-${cycle}`} className="space-y-2 text-xs font-mono">
              {PREVIEW_ACCOUNTS.map((acc, i) => (
                <motion.div
                  key={acc.name}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: filled ? 1 : 0, x: filled ? 0 : -8 }}
                  transition={{ duration: 0.35, delay: filled ? 0.25 + i * 0.35 : 0, ease: 'easeOut' }}
                  className="flex justify-between"
                >
                  <span className="text-text font-sans">{acc.name}</span>
                  <span className={acc.toneClass}>{acc.amount}</span>
                </motion.div>
              ))}
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: filled ? 1 : 0, y: filled ? 0 : 4 }}
                transition={{ duration: 0.35, delay: filled ? 1.35 : 0, ease: 'easeOut' }}
                className="flex justify-between border-t border-line/60 pt-2"
              >
                <span className="text-muted font-sans">Total Liquid</span>
                <span className="text-accent font-bold">₹1,36,450</span>
              </motion.div>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-bg/70 p-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Savings Goals</span>
              <Icon name="savings" size={16} className="text-accent" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 flex-1 min-h-[96px]">
              <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-3 flex flex-col justify-between">
                <span className="text-xs font-medium text-text relative z-10">Goa Trip</span>
                <span className="font-mono text-sm font-bold text-accent relative z-10">68%</span>
                <FluidWaterLayer percent={filled ? 68 : 22} minHeight={22} tone="accent" />
              </div>
              <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-3 flex flex-col justify-between">
                <span className="text-xs font-medium text-text relative z-10">Emergency</span>
                <span className="font-mono text-sm font-bold text-income relative z-10">40%</span>
                <FluidWaterLayer percent={filled ? 40 : 16} minHeight={16} tone="income" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="text-xs font-mono text-muted flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-line/50">
        <span>Monthly limits, multiple accounts, and rising-water goals calculated locally.</span>
        <span className="text-accent">Integer paise precision</span>
      </figcaption>
    </figure>
  );
}

function CaptureAndWidgetShowcase() {
  const [widgetView, setWidgetView] = useState<'4x3' | '2x2'>('4x3');
  const [hasSwitched, setHasSwitched] = useState(false);

  const selectView = (next: '4x3' | '2x2') => {
    sound.play('click');
    setHasSwitched(true);
    setWidgetView(next);
  };

  return (
    <figure className="rounded-3xl border border-line/80 bg-surface/80 backdrop-blur-md p-4 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.06)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.45)] space-y-5">
      <div className="border-b border-line/60 pb-4 space-y-1">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent font-semibold block">
          FAST ENTRY · ANDROID &amp; PWA
        </span>
        <h3 className="font-display text-lg sm:text-2xl font-medium text-text">
          Add entries in seconds via Widget, Voice, or Screenshot.
        </h3>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Left: Responsive Widget Interactive Card */}
        <div className="lg:col-span-6 rounded-2xl border border-line bg-bg/75 p-3.5 sm:p-5 flex flex-col justify-between space-y-3.5 sm:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-muted">
                Home-Screen Widget
              </span>
              {!hasSwitched && (
                <motion.span
                  animate={{ opacity: [0.55, 1, 0.55], x: [0, 2, 0] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                  className="hidden sm:inline-flex items-center gap-0.5 font-mono text-[9.5px] text-accent font-semibold"
                >
                  · Tap size →
                </motion.span>
              )}
            </div>

            <motion.div
              animate={!hasSwitched ? { scale: [1, 1.045, 1] } : undefined}
              transition={!hasSwitched ? { duration: 2.1, repeat: Infinity, ease: 'easeInOut' } : undefined}
              className="relative inline-flex items-center rounded-xl border border-accent/55 bg-surface p-1 text-[10.5px] font-mono shrink-0 shadow-[0_0_16px_rgba(200,164,92,0.18)]"
            >
              {!hasSwitched && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-1 -right-1 flex h-2.5 w-2.5"
                >
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent" />
                </span>
              )}

              {(['4x3', '2x2'] as const).map((viewKey) => {
                const isActive = widgetView === viewKey;
                const label = viewKey === '4x3' ? '4×3 Goals' : '2×2 Ring';
                return (
                  <button
                    key={viewKey}
                    type="button"
                    onClick={() => selectView(viewKey)}
                    className={`relative z-10 px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'text-on-accent font-semibold'
                        : 'text-text hover:text-accent font-medium'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="landing-widget-size-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-accent shadow-sm -z-10"
                      />
                    )}
                    <span>{label}</span>
                  </button>
                );
              })}
            </motion.div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={widgetView}
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {widgetView === '4x3' ? (
            <div className="rounded-2xl border border-line bg-surface p-3 sm:p-4 space-y-2.5 sm:space-y-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-base sm:text-lg font-bold text-text leading-tight">
                    ₹18,600 left
                  </div>
                  <div className="font-mono text-[10px] sm:text-[11px] text-muted whitespace-nowrap mt-0.5">
                    ₹1,550/d safe · 12d left
                  </div>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-income/15 text-income font-semibold whitespace-nowrap shrink-0">
                  On track · 38%
                </span>
              </div>

              <div className="grid grid-cols-[1.15fr_1.1fr_0.92fr_0.52fr] gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-semibold">
                <div className="rounded-lg bg-accent text-on-accent py-1.5 px-1 text-center whitespace-nowrap">
                  − Expense
                </div>
                <div className="rounded-lg border border-line bg-raised text-income py-1.5 px-1 text-center whitespace-nowrap">
                  + Income
                </div>
                <div className="rounded-lg border border-line bg-raised text-accent py-1.5 px-1 text-center inline-flex items-center justify-center gap-1 whitespace-nowrap">
                  <Icon name="document_scanner" size={12} />
                  <span>Scan</span>
                </div>
                <div className="rounded-lg border border-line bg-raised text-accent py-1.5 text-center inline-flex items-center justify-center">
                  <Icon name="mic" size={14} />
                </div>
              </div>

              <div className="relative overflow-hidden rounded-xl border border-accent/40 bg-raised/70 p-2.5 sm:p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 relative z-10 min-w-0">
                  <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-accent">
                    <Icon name="shield" size={15} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-text truncate">Emergency Buffer</div>
                    <div className="font-mono text-[9.5px] sm:text-[10px] text-text/80 font-medium whitespace-nowrap">
                      ₹1,28,000 / ₹2,00,000
                    </div>
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-text relative z-10 drop-shadow-sm shrink-0">
                  64%
                </span>
                <FluidWaterLayer percent={64} minHeight={36} tone="accent" />
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-surface p-3.5 sm:p-4 flex items-center justify-between gap-3 sm:gap-4 shadow-sm max-w-[290px] mx-auto w-full">
              <div className="flex flex-col items-center shrink-0">
                <div className="relative h-[74px] w-[74px] sm:h-20 sm:w-20 flex items-center justify-center">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 80 80">
                    <circle cx="40" cy="40" r="32" fill="none" stroke="var(--line)" strokeWidth="6" />
                    <circle
                      cx="40"
                      cy="40"
                      r="32"
                      fill="none"
                      stroke="var(--income)"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray="201"
                      strokeDashoffset="124"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-xs font-bold text-text">₹18.6k</span>
                    <span className="text-[9px] text-muted">left</span>
                  </div>
                </div>
                <span className="font-mono text-[9.5px] sm:text-[10px] text-income mt-1 whitespace-nowrap">
                  ₹1.55k/d · 38%
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:gap-2 flex-1">
                <div className="h-10 sm:h-11 rounded-xl bg-accent text-on-accent flex items-center justify-center font-bold text-base">
                  −
                </div>
                <div className="h-10 sm:h-11 rounded-xl border border-line bg-raised text-income flex items-center justify-center font-bold text-base">
                  +
                </div>
                <div className="h-10 sm:h-11 rounded-xl border border-line bg-raised text-accent flex items-center justify-center">
                  <Icon name="mic" size={17} />
                </div>
                <div className="h-10 sm:h-11 rounded-xl border border-line bg-raised text-accent flex items-center justify-center">
                  <Icon name="document_scanner" size={17} />
                </div>
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>

          <p className="text-xs text-muted leading-relaxed">
            Syncs live with your in-app theme (Obsidian Dark / Warm Copper Light), shifts limit colors at 75% and 90% thresholds, and launches a &lt;100ms translucent Quick-Add overlay.
          </p>
        </div>

        {/* Right: On-Device Voice Wave + Receipt Screenshot Stack */}
        <div className="lg:col-span-6 grid grid-cols-1 gap-4">
          <div className="rounded-2xl border border-line bg-bg/75 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] sm:text-[11px] uppercase tracking-[0.12em] text-accent font-semibold">
                Log entries by speaking
              </span>
              <Icon name="mic" size={18} className="text-accent shrink-0" />
            </div>
            <div className="rounded-xl border border-accent/40 bg-surface px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-1 h-5 shrink-0">
                {[35, 70, 50, 95, 65, 45, 85, 100, 60, 40, 75, 50].map((h, i) => (
                  <motion.span
                    key={i}
                    animate={{ scaleY: [0.35, 1, 0.45] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.08, ease: 'easeInOut' }}
                    className="w-1 rounded-full bg-accent origin-center"
                    style={{ height: `${Math.round((h / 100) * 18)}px`, opacity: 0.55 + (h / 220) }}
                  />
                ))}
              </div>
              <span className="font-mono text-[10.5px] sm:text-[11px] text-text break-words">
                &ldquo;Spent 180 on filter coffee from HDFC&rdquo;
              </span>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Just speak naturally — Munshi picks up the amount, category, bank account &amp; note, and shows a quick pop-up so you can verify and save in one tap.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-bg/75 p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] sm:text-[11px] uppercase tracking-[0.12em] text-income font-semibold">
                Share or upload payment screenshots
              </span>
              <Icon name="document_scanner" size={18} className="text-income shrink-0" />
            </div>
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
              {['GPay', 'PhonePe', 'Paytm', 'BHIM', 'CRED', 'Amazon Pay', 'Bank Apps'].map((app) => (
                <span key={app} className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-muted">
                  {app}
                </span>
              ))}
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Share your transaction screenshot directly from any payment or bank app (or upload it in Munshi) — amount, payee, reference ID &amp; account are filled in for you privately on your phone.
            </p>
          </div>
        </div>
      </div>
    </figure>
  );
}

function GetStartedCoinButton({
  onNavigate,
  className,
  label = 'Get started',
  coinSize = 20,
}: {
  onNavigate: () => void;
  className: string;
  label?: string;
  coinSize?: number;
}) {
  const [flipCount, setFlipCount] = useState(1);
  const [isTossing, setIsTossing] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = () => {
    if (isTossing) return;
    sound.play('click');

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      onNavigate();
      return;
    }

    setIsTossing(true);
    timerRef.current = window.setTimeout(() => {
      onNavigate();
    }, 480);
  };

  return (
    <button
      type="button"
      onMouseEnter={() => {
        if (!isTossing) setFlipCount((c) => c + 1);
      }}
      onClick={handleClick}
      className={className}
    >
      <span>{label}</span>
      <span
        className="inline-flex items-center justify-center shrink-0"
        style={{ perspective: '420px' }}
        aria-hidden="true"
      >
        <motion.svg
          width={coinSize}
          height={coinSize}
          viewBox="0 0 24 24"
          fill="none"
          initial={{ rotateY: 0, scale: 0.9 }}
          animate={{
            rotateY: isTossing ? flipCount * 360 + 720 : flipCount * 360,
            y: isTossing ? [0, -7, 0] : 0,
            scale: isTossing ? [1, 1.22, 1] : [0.92, 1.1, 1],
          }}
          transition={{
            duration: isTossing ? 0.48 : 0.6,
            ease: [0.22, 1, 0.36, 1],
          }}
          style={{ transformStyle: 'preserve-3d' }}
        >
          <circle
            cx="12"
            cy="12"
            r="10.2"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <circle
            cx="12"
            cy="12"
            r="7.6"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeDasharray="2 1.8"
            opacity="0.65"
          />
          <path
            d="M8.8 8.3H15.2M8.8 11H15.2M12 8.3C13.4 8.3 14.1 9.2 14.1 10.2C14.1 11.5 13 12.4 11.2 12.4H9.6L13.9 16.7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </motion.svg>
      </span>
    </button>
  );
}

function useDelayedButtonAction(delayMs = 480) {
  const [animCount, setAnimCount] = useState(0);
  const [pending, setPending] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const replay = () => {
    if (!pending) setAnimCount((c) => c + 1);
  };

  const trigger = (action: () => void) => {
    if (pending) return;
    sound.play('click');
    setAnimCount((c) => c + 1);

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      action();
      return;
    }

    setPending(true);
    timerRef.current = window.setTimeout(() => {
      setPending(false);
      action();
    }, delayMs);
  };

  return { animCount, pending, replay, trigger };
}

function SetupGuideButton({ className }: { className: string }) {
  const { animCount, pending, replay, trigger } = useDelayedButtonAction(480);

  return (
    <a
      href="https://github.com/shreyaass/munshi#5-minute-setup-guide"
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={replay}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        trigger(() => {
          window.open('https://github.com/shreyaass/munshi#5-minute-setup-guide', '_blank', 'noopener,noreferrer');
        });
      }}
      className={className}
    >
      <motion.svg
        key={animCount}
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        className="text-accent shrink-0"
        animate={{
          y: pending ? [0, -6, 0] : 0,
          scale: pending ? [1, 1.32, 1] : [0.92, 1.08, 1],
        }}
        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
        aria-hidden="true"
      >
        <motion.path
          d="M2 6.5C2 5.4 2.9 4.5 4 4.5H9.5C10.9 4.5 12 5.6 12 7V19.5C12 18.7 11.3 18 10.5 18H4C2.9 18 2 17.1 2 16V6.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
          initial={{ pathLength: 0.2, opacity: 0.5 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.42, ease: 'easeOut' }}
        />
        <motion.path
          d="M22 6.5C22 5.4 21.1 4.5 20 4.5H14.5C13.1 4.5 12 5.6 12 7V19.5C12 18.7 12.7 18 13.5 18H20C21.1 18 22 17.1 22 16V6.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
          initial={{ pathLength: 0.2, opacity: 0.5 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.42, delay: 0.08, ease: 'easeOut' }}
        />
      </motion.svg>
      <span>Setup Guide (GitHub)</span>
      <span className="text-[11px] opacity-75 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">
        ↗
      </span>
    </a>
  );
}

function WhatWeOfferButton({
  onClick,
  className,
}: {
  onClick: () => void;
  className: string;
}) {
  const { animCount, pending, replay, trigger } = useDelayedButtonAction(480);

  return (
    <button
      type="button"
      onMouseEnter={replay}
      onClick={() => trigger(onClick)}
      className={className}
    >
      <span>What we offer</span>
      <motion.svg
        key={animCount}
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        className="text-accent shrink-0"
        animate={{
          y: pending ? [0, -6, 0] : 0,
          scale: pending ? [1, 1.32, 1] : [0.92, 1.08, 1],
          rotate: pending ? [0, 18, 0] : 0,
        }}
        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
        aria-hidden="true"
      >
        <motion.path
          d="M11 3.5L13 9L18.5 11L13 13L11 18.5L9 13L3.5 11L9 9L11 3.5Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0.25 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        />
        <motion.path
          d="M18.5 4.5V8.5M16.5 6.5H20.5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.22, delay: 0.26, ease: 'backOut' }}
        />
      </motion.svg>
    </button>
  );
}

function DownloadApkButton({
  className,
  onClick,
  label = 'Download APK',
}: {
  className: string;
  onClick?: () => void;
  label?: string;
}) {
  const { animCount, pending, replay, trigger } = useDelayedButtonAction(480);
  const apkUrl = 'https://github.com/shreyaass/munshi/releases/latest/download/munshi-app-release.apk';

  const iconSvg = (
    <motion.svg
      key={animCount}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      className="text-accent shrink-0"
      animate={{
        y: pending ? [0, -6, 0] : 0,
        scale: pending ? [1, 1.32, 1] : [0.92, 1.08, 1],
      }}
      transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      aria-hidden="true"
    >
      {/* Android Droid Head Silhouette matching Munshi Brass/Copper Theme */}
      <motion.path
        d="M7.5 6.8L5.6 4.2M16.5 6.8L18.4 4.2"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0.3 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      />
      <motion.path
        d="M4.5 16.5C4.5 10.6 7.8 6.8 12 6.8C16.2 6.8 19.5 10.6 19.5 16.5H4.5Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        initial={{ pathLength: 0.2, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.44, ease: 'easeOut' }}
      />
      <motion.circle
        cx="9.2"
        cy="12.4"
        r="1.1"
        fill="currentColor"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.2, delay: 0.28, ease: 'backOut' }}
      />
      <motion.circle
        cx="14.8"
        cy="12.4"
        r="1.1"
        fill="currentColor"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.2, delay: 0.28, ease: 'backOut' }}
      />
    </motion.svg>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onMouseEnter={replay}
        onClick={() => trigger(onClick)}
        className={className}
      >
        <span>{label}</span>
        <motion.svg
          key={animCount}
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          className="text-accent shrink-0"
          animate={{ y: pending ? [0, 3, 0] : 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          aria-hidden="true"
        >
          <motion.path
            d="M12 4v10m0 0-3.5-3.5M12 14l3.5-3.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            animate={{ y: pending ? [0, 2, 0] : [0, 1.5, 0] }}
            transition={{ duration: 0.48 }}
          />
          <path
            d="M5 17v1.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V17"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </motion.svg>
      </button>
    );
  }

  return (
    <a
      href={apkUrl}
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={replay}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        trigger(() => {
          window.open(apkUrl, '_blank', 'noopener,noreferrer');
        });
      }}
      className={className}
    >
      <span>{label}</span>
      {iconSvg}
    </a>
  );
}

function HowItWorksButton({
  onClick,
  className,
}: {
  onClick: () => void;
  className: string;
}) {
  const { animCount, pending, replay, trigger } = useDelayedButtonAction(480);

  return (
    <button
      type="button"
      onMouseEnter={replay}
      onClick={() => trigger(onClick)}
      className={className}
    >
      <span>How it works</span>
      <motion.svg
        key={animCount}
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        className="text-accent shrink-0"
        animate={{
          y: pending ? [0, -6, 0] : 0,
          scale: pending ? [1, 1.32, 1] : [0.92, 1.08, 1],
        }}
        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
        aria-hidden="true"
      >
        <motion.path
          d="M9.1 8.4C9.1 6.5 10.5 5.2 12.3 5.2C14.1 5.2 15.4 6.4 15.4 8C15.4 9.5 14.3 10.3 13 11.1C12.2 11.6 11.9 12.3 11.9 13.6V14.3"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.2 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.44, ease: 'easeOut' }}
        />
        <motion.circle
          cx="12"
          cy="18.3"
          r="1.4"
          fill="currentColor"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.2, delay: 0.32, ease: 'backOut' }}
        />
      </motion.svg>
    </button>
  );
}

function AndroidLanding({
  resolved,
  onToggleTheme,
  onNavigate,
}: {
  resolved: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigate: (to: string) => void;
}) {
  const [replayKey, setReplayKey] = useState(0);

  return (
    <div className="relative min-h-dvh bg-bg text-text flex flex-col justify-between overflow-x-hidden transition-colors duration-300 px-5 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)]">
      {/* Ambient Kaala Bahi backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10 select-none" aria-hidden="true">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle_at_center,rgba(169,95,50,0.42)_0%,transparent_68%)] dark:bg-[radial-gradient(circle_at_center,rgba(200,164,92,0.42)_0%,transparent_68%)] blur-[85px]" />
      </div>

      {/* Top minimal bar */}
      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/75 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-income" />
          Android · Signed Release
        </span>

        <button
          type="button"
          onClick={() => {
            sound.play('click');
            onToggleTheme();
          }}
          aria-label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface/80 text-accent shadow-sm active:scale-95 transition cursor-pointer"
        >
          {resolved === 'dark' ? (
            <Sun className="h-4 w-4" strokeWidth={2} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={2} />
          )}
        </button>
      </header>

      {/* Center Welcome Hero */}
      <main className="mx-auto flex w-full max-w-md flex-col items-center text-center my-auto py-6 space-y-6">
        <button
          type="button"
          onClick={() => setReplayKey((k) => k + 1)}
          aria-label="Replay Munshi logo animation"
          className="relative flex items-center justify-center rounded-3xl p-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Logo key={replayKey} mode="reveal" className="h-24 w-24" />
        </button>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-medium tracking-tight text-text leading-tight">
            Welcome to <span className="text-accent">Munshi</span>
          </h1>
          <p className="text-sm text-muted leading-relaxed max-w-xs mx-auto">
            Your private Kaala Bahi ledger synced directly to your own Google Sheet — zero central servers, zero logins.
          </p>
        </div>

        {/* 4 Updated Android Feature Cards */}
        <div className="grid grid-cols-2 gap-2.5 w-full pt-1 text-left">
          <div className="rounded-2xl border border-line bg-surface/85 px-3.5 py-3 space-y-1">
            <Bell className="h-4 w-4 text-income" strokeWidth={2} />
            <div className="text-xs font-semibold text-text leading-tight">SMS &amp; 9 PM Deck</div>
            <div className="text-[11px] text-muted leading-tight">Share, Paste &amp; Routines</div>
          </div>

          <div className="rounded-2xl border border-line bg-surface/85 px-3.5 py-3 space-y-1">
            <FileSpreadsheet className="h-4 w-4 text-accent" strokeWidth={2} />
            <div className="text-xs font-semibold text-text leading-tight">PDF &amp; CSV Sync</div>
            <div className="text-[11px] text-muted leading-tight">Password-safe import</div>
          </div>

          <div className="rounded-2xl border border-line bg-surface/85 px-3.5 py-3 space-y-1">
            <LayoutGrid className="h-4 w-4 text-accent" strokeWidth={2} />
            <div className="text-xs font-semibold text-text leading-tight">Widgets &amp; Voice</div>
            <div className="text-[11px] text-muted leading-tight">Share-to-Scan OCR</div>
          </div>

          <div className="rounded-2xl border border-line bg-surface/85 px-3.5 py-3 space-y-1">
            <ShieldCheck className="h-4 w-4 text-income" strokeWidth={2} />
            <div className="text-xs font-semibold text-text leading-tight">100% On-Device</div>
            <div className="text-[11px] text-muted leading-tight">Offline ready · Your Sheet</div>
          </div>
        </div>
      </main>

      {/* Primary Action + Quick Shortcut Footer */}
      <footer className="mx-auto w-full max-w-md space-y-3">
        <GetStartedCoinButton
          label="Get Started · 5-Min Setup Tour"
          onNavigate={() => onNavigate('/tour')}
          coinSize={20}
          className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-accent px-6 py-4 text-sm font-semibold text-on-accent shadow-xl shadow-accent/25 active:scale-[0.98] transition-all cursor-pointer"
        />

        <div className="flex items-center justify-between px-1 text-[11px] text-muted">
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              onNavigate('/tour?step=5');
            }}
            className="underline underline-offset-2 hover:text-accent transition-colors"
          >
            Already have a Sheet URL? Quick connect
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                onNavigate('/privacy');
              }}
              className="hover:text-text transition-colors"
            >
              Privacy
            </button>
            <span className="opacity-40">·</span>
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                onNavigate('/terms');
              }}
              className="hover:text-text transition-colors"
            >
              Terms
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function Landing() {
  const navigate = useNavigate();
  const { resolved, setMode } = useTheme();
  const isNative = Capacitor.isNativePlatform();

  // Sticky Scroll-to-Top State (Visible only after scrolling on web)
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    if (isNative) return;
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 250);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isNative]);

  // Native Video Player State (Web/Desktop only)
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Android APK users already installed the app — show the concise post-install welcome
  if (isNative) {
    return (
      <AndroidLanding
        resolved={resolved}
        onToggleTheme={() => setMode(resolved === 'dark' ? 'light' : 'dark')}
        onNavigate={(to) => navigate(to)}
      />
    );
  }

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      void videoRef.current.play();
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    const next = !videoRef.current.muted;
    videoRef.current.muted = next;
    setIsMuted(next);
    if (!next && videoRef.current.paused) {
      void videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    setCurrentTime(videoRef.current.currentTime);
  };

  const handleLoadedMetadata = () => {
    if (!videoRef.current) return;
    setDuration(videoRef.current.duration);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const seekTime = parseFloat(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = seekTime;
      setCurrentTime(seekTime);
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      void containerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const scrollToSection = (id: string) => {
    sound.play('click');
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="relative min-h-screen bg-bg text-text flex flex-col justify-between selection:bg-accent/20 overflow-x-hidden transition-colors duration-300">
      {/* =========================================================================
          DYNAMIC MOVING GLOWING GRADIENTS
          Dark Mode: Luminous Gold / Brass (#C8A45C, #DFBA6B)
          Light Mode: Luminous Warm Copper (#A95F32, #C46E3A)
          ========================================================================= */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10 select-none" aria-hidden="true">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] sm:w-[950px] xl:w-[1300px] h-[650px] sm:h-[950px] xl:h-[1300px] rounded-full animate-ambient-spin opacity-65 dark:opacity-55 blur-[90px] sm:blur-[130px]">
          <div className="w-full h-full rounded-full bg-[conic-gradient(from_0deg_at_50%_50%,rgba(169,95,50,0.48)_0deg,rgba(212,131,62,0.20)_90deg,transparent_180deg,rgba(169,95,50,0.42)_270deg,rgba(169,95,50,0.48)_360deg)] dark:bg-[conic-gradient(from_0deg_at_50%_50%,rgba(200,164,92,0.50)_0deg,rgba(223,186,107,0.22)_90deg,transparent_180deg,rgba(200,164,92,0.44)_270deg,rgba(200,164,92,0.50)_360deg)] transition-all duration-700" />
        </div>

        <div className="absolute top-8 left-1/4 w-[360px] sm:w-[500px] xl:w-[600px] h-[360px] sm:h-[500px] xl:h-[600px] rounded-full animate-ambient-orbit-1 blur-[85px] sm:blur-[115px] opacity-75 dark:opacity-70">
          <div className="w-full h-full rounded-full bg-[radial-gradient(circle_at_center,rgba(169,95,50,0.55)_0%,rgba(196,110,58,0.24)_45%,transparent_70%)] dark:bg-[radial-gradient(circle_at_center,rgba(200,164,92,0.60)_0%,rgba(223,186,107,0.30)_45%,transparent_70%)] transition-all duration-700" />
        </div>

        <div className="absolute bottom-12 right-1/4 w-[340px] sm:w-[460px] xl:w-[550px] h-[340px] sm:h-[460px] xl:h-[550px] rounded-full animate-ambient-orbit-2 blur-[85px] sm:blur-[115px] opacity-70 dark:opacity-65">
          <div className="w-full h-full rounded-full bg-[radial-gradient(circle_at_center,rgba(196,110,58,0.48)_0%,rgba(169,95,50,0.20)_50%,transparent_75%)] dark:bg-[radial-gradient(circle_at_center,rgba(223,186,107,0.54)_0%,rgba(200,164,92,0.24)_50%,transparent_75%)] transition-all duration-700" />
        </div>

        <div className="absolute top-2/3 -left-16 w-[300px] sm:w-[420px] h-[300px] sm:h-[420px] rounded-full bg-income/12 dark:bg-income/18 blur-[100px] sm:blur-[130px] transition-all duration-700" />

        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_35%,transparent_35%,rgba(239,237,232,0.35)_100%)] dark:bg-[radial-gradient(ellipse_80%_60%_at_50%_35%,transparent_35%,rgba(13,15,18,0.55)_100%)] transition-all duration-500" />
      </div>

      {/* =========================================================================
          TOP NAVIGATION BAR (Clean: Logo + Theme Switch & GitHub only)
          ========================================================================= */}
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between pt-[calc(env(safe-area-inset-top,0px)+1.25rem)] px-6 sm:px-10 md:px-12 pb-4 md:py-6">
        <div className="flex items-center gap-2.5 sm:gap-3 select-none">
          <Logo mode="reveal" className="h-8 w-8 sm:h-9 sm:w-9 shrink-0" />
          <span className="font-display text-xl font-semibold tracking-tight text-text">
            Munshi
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              setMode(resolved === 'dark' ? 'light' : 'dark');
            }}
            aria-label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface/70 text-text hover:bg-raised transition-all active:scale-95 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Icon
              name={resolved === 'dark' ? 'light_mode' : 'dark_mode'}
              size={18}
              className="text-accent transition-transform duration-300 hover:rotate-12"
            />
          </button>

          <a
            href="https://github.com/shreyaass/munshi"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => sound.play('click')}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface/70 px-3.5 text-xs font-semibold text-text hover:bg-raised transition-colors shadow-sm"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
              <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
            </svg>
            <span className="hidden sm:inline">GitHub</span>
          </a>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-col px-6 sm:px-10 md:px-12">
        {/* =========================================================================
            HERO SECTION
            ========================================================================= */}
        <section className="pt-2 sm:pt-4 pb-10 md:pb-16">
          <div className="grid grid-cols-1 xl:grid-cols-12 items-center gap-10 xl:gap-10 w-full">
            {/* Hero Copy */}
            <div className="flex flex-col items-center text-center space-y-5 sm:space-y-6 xl:items-start xl:text-left xl:col-span-7 min-w-0">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] uppercase text-accent/90 bg-accent/10 px-3.5 py-1 rounded-full border border-accent/20 w-fit">
                <span>&lt;/&gt;</span>
                <span>Open Source · MIT Licensed</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-medium tracking-tight text-text leading-[1.08] max-w-2xl xl:max-w-none">
                Your money, kept <br className="hidden sm:inline" />
                in your <span className="font-serif italic text-accent font-normal">own sheet.</span>
              </h1>

              <p className="font-serif italic text-lg sm:text-xl text-accent font-medium leading-relaxed">
                Built for privacy — Your ledger. Your data. Your rules.
              </p>

              {/* Concise 3-line summary */}
              <p className="text-sm sm:text-base text-muted leading-relaxed max-w-lg">
                Munshi is an expense and goal tracker for all your accounts. Add entries by widget, screenshot or voice, all saved in your own Google Sheet.
              </p>

              {/* Desktop Primary CTA + 2x2 Divided Feature Card */}
              <div className="hidden xl:flex flex-col items-start gap-4 pt-1 w-full max-w-full">
                <div className="flex flex-nowrap items-center gap-2">
                  <GetStartedCoinButton
                    onNavigate={() => navigate('/tour')}
                    coinSize={18}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-accent px-3.5 2xl:px-4 text-xs 2xl:text-[13px] font-semibold text-on-accent shadow-xl shadow-accent/30 hover:brightness-105 hover:scale-[1.02] transition-all active:scale-[0.98] group cursor-pointer"
                  />

                  <WhatWeOfferButton
                    onClick={() => scrollToSection('core-features')}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-line bg-surface/70 px-3.5 2xl:px-4 text-xs 2xl:text-[13px] font-semibold text-text hover:bg-raised hover:border-accent/50 transition-all cursor-pointer"
                  />

                  <HowItWorksButton
                    onClick={() => scrollToSection('how')}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-line bg-surface/70 px-3.5 2xl:px-4 text-xs 2xl:text-[13px] font-semibold text-text hover:bg-raised hover:border-accent/50 transition-all cursor-pointer"
                  />

                  <DownloadApkButton
                    label="Download App"
                    onClick={() => scrollToSection('platforms')}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-accent/40 bg-accent/10 px-3.5 2xl:px-4 text-xs 2xl:text-[13px] font-semibold text-text hover:bg-accent/18 hover:border-accent transition-all cursor-pointer"
                  />
                </div>

                <p className="text-xs text-muted pt-0.5">
                  No sign-up. No login.{' '}
                  <button
                    type="button"
                    onClick={() => scrollToSection('guided-setup')}
                    className="text-accent font-medium underline decoration-accent/50 underline-offset-4 hover:brightness-110 transition cursor-pointer"
                  >
                    Ready in 5 minutes.
                  </button>
                </p>
              </div>
            </div>

            {/* Right Column: Video Player on Web, Zero-Bloat Bahi Khata Glance on Native APK */}
            <div className="w-full max-w-3xl xl:max-w-none xl:col-span-5 min-w-0 mx-auto flex flex-col items-center">
              <div className="relative w-full">
                <div
                  className="pointer-events-none absolute -inset-4 rounded-[36px] bg-gradient-to-tr from-accent/25 via-transparent to-accent/15 blur-2xl opacity-75 dark:opacity-90 -z-10"
                  aria-hidden="true"
                />

                {isNative ? (
                  <div className="relative w-full rounded-2xl md:rounded-3xl border border-line/80 bg-surface/95 backdrop-blur-xl p-5 sm:p-6 shadow-[0_24px_70px_rgba(169,95,50,0.16)] dark:shadow-[0_24px_70px_rgba(0,0,0,0.75)] transition-all duration-300 space-y-5">
                    <div className="flex items-center justify-between border-b border-line/60 pb-3.5">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-income shadow-[0_0_8px_var(--income)] animate-pulse" />
                        <span className="font-mono text-[11px] font-semibold tracking-wider text-text uppercase">
                          Offline-First · Direct Sync
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-accent bg-accent/10 border border-accent/20 px-2.5 py-0.5 rounded-full font-semibold">
                        ZERO DATA BLOAT
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-mono uppercase tracking-wider text-muted">Monthly Limit</span>
                        <span className="font-mono text-xs text-accent font-semibold">₹1,420 / day safe</span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-2xl sm:text-3xl font-bold text-text">₹24,850</span>
                        <span className="font-sans text-xs text-muted">left of ₹45,000</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-raised overflow-hidden">
                        <div className="h-full w-[45%] rounded-full bg-accent transition-all duration-500" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="relative overflow-hidden rounded-xl border border-line/80 bg-raised/70 p-3.5 min-h-[82px]">
                        <div className="flex items-center justify-between text-xs font-medium text-text relative z-10">
                          <span>Goa Trip</span>
                          <span className="font-mono text-accent">68%</span>
                        </div>
                        <p className="font-mono text-[11px] text-muted mt-1 relative z-10">₹34,000 / ₹50,000</p>
                        <FluidWaterLayer percent={68} minHeight={24} tone="accent" />
                      </div>

                      <div className="relative overflow-hidden rounded-xl border border-line/80 bg-raised/70 p-3.5 min-h-[82px]">
                        <div className="flex items-center justify-between text-xs font-medium text-text relative z-10">
                          <span>Emergency</span>
                          <span className="font-mono text-income">40%</span>
                        </div>
                        <p className="font-mono text-[11px] text-muted mt-1 relative z-10">₹80,000 / ₹2L</p>
                        <FluidWaterLayer percent={40} minHeight={20} tone="income" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono text-muted pt-1 border-t border-line/50">
                      <span>Encrypted IndexedDB + Direct Sheet</span>
                      <span className="text-accent font-medium">Instant Startup</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      ref={containerRef}
                      className="group relative aspect-video w-full rounded-2xl md:rounded-3xl border border-line/60 bg-[#0E1116] shadow-[0_30px_90px_rgba(169,95,50,0.2),0_0_50px_rgba(169,95,50,0.12)] dark:shadow-[0_30px_90px_rgba(0,0,0,0.85),0_0_60px_rgba(200,164,92,0.2)] overflow-hidden transition-all duration-300"
                    >
                      <video
                        ref={videoRef}
                        src="./promo/Munshi_Promo_GooglsVids.mp4"
                        className="w-full h-full object-cover select-none cursor-pointer"
                        autoPlay
                        muted={isMuted}
                        loop
                        playsInline
                        onTimeUpdate={handleTimeUpdate}
                        onLoadedMetadata={handleLoadedMetadata}
                        onClick={togglePlay}
                      />

                      {isMuted && (
                        <button
                          type="button"
                          onClick={toggleMute}
                          aria-label="Tap for sound"
                          className="absolute bottom-14 left-3.5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-accent/40 text-accent font-sans text-xs font-semibold shadow-lg hover:bg-black/95 transition-all active:scale-95"
                        >
                          <Icon name="volume_off" size={14} className="text-accent" />
                          <span>Tap for sound</span>
                        </button>
                      )}

                      <div className="absolute bottom-0 inset-x-0 h-12 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 sm:px-4 flex items-center gap-2 sm:gap-3 z-20 opacity-95 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={togglePlay}
                          aria-label={isPlaying ? 'Pause video' : 'Play video'}
                          className="flex items-center justify-center w-8 h-8 rounded-lg text-white/90 hover:text-accent transition-colors active:scale-90"
                        >
                          <Icon name={isPlaying ? 'pause' : 'play_arrow'} size={20} />
                        </button>

                        <span className="font-mono text-[10px] sm:text-[11px] text-white/70 whitespace-nowrap">
                          {formatTime(currentTime)} / {formatTime(duration)}
                        </span>

                        <div className="flex-1 flex items-center relative">
                          <input
                            type="range"
                            min={0}
                            max={duration > 0 ? duration : 100}
                            step={0.1}
                            value={currentTime}
                            onChange={handleSeek}
                            aria-label="Seek video progress"
                            className="w-full h-1.5 sm:h-2 rounded-full cursor-pointer appearance-none outline-none transition-all"
                            style={{
                              background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${progressPct}%, rgba(255, 255, 255, 0.25) ${progressPct}%, rgba(255, 255, 255, 0.25) 100%)`,
                            }}
                          />
                        </div>

                        <div className="flex items-center gap-1 sm:gap-2">
                          <button
                            type="button"
                            onClick={toggleMute}
                            aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
                            title={isMuted ? 'Unmute sound' : 'Mute sound'}
                            className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-white/90 hover:text-accent transition-colors active:scale-90"
                          >
                            <Icon name={isMuted ? 'volume_off' : 'volume_up'} size={18} />
                          </button>

                          <button
                            type="button"
                            onClick={toggleFullscreen}
                            aria-label="Toggle Fullscreen"
                            title="Toggle Fullscreen"
                            className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-white/90 hover:text-accent transition-colors active:scale-90"
                          >
                            <Icon name="fullscreen" size={18} />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted pt-3 px-1 w-full">
                      <span className="font-sans text-[11px] sm:text-xs text-muted">
                        Watch the official product tour
                      </span>
                      <div className="flex items-center gap-2 font-mono text-[10px] sm:text-[11px]">
                        <button
                          type="button"
                          onClick={toggleMute}
                          className="rounded-full border border-line bg-surface/60 px-2.5 py-0.5 text-text hover:border-accent transition-colors"
                        >
                          {isMuted ? 'Sound off' : 'Sound on'}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Tablet & Mobile Primary CTA (Uniform 2x2 Grid on Mobile, 4-across on Tablet) */}
              <div className="xl:hidden flex flex-col items-center gap-4 pt-7 w-full">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full max-w-md sm:max-w-2xl">
                  <GetStartedCoinButton
                    onNavigate={() => navigate('/tour')}
                    coinSize={18}
                    className="inline-flex w-full h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-accent px-2.5 text-[12.5px] sm:text-[13px] font-semibold text-on-accent shadow-xl shadow-accent/25 hover:brightness-105 transition-all active:scale-[0.98] group cursor-pointer"
                  />

                  <DownloadApkButton
                    label="Download App"
                    onClick={() => scrollToSection('platforms')}
                    className="inline-flex w-full h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-accent/40 bg-accent/10 px-2.5 text-[12.5px] sm:text-[13px] font-semibold text-text hover:bg-accent/18 transition-all cursor-pointer"
                  />

                  <WhatWeOfferButton
                    onClick={() => scrollToSection('core-features')}
                    className="inline-flex w-full h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-line bg-surface/70 px-2.5 text-[12.5px] sm:text-[13px] font-semibold text-text hover:bg-raised transition-all cursor-pointer"
                  />

                  <HowItWorksButton
                    onClick={() => scrollToSection('how')}
                    className="inline-flex w-full h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-line bg-surface/70 px-2.5 text-[12.5px] sm:text-[13px] font-semibold text-text hover:bg-raised transition-all cursor-pointer"
                  />
                </div>

                <p className="text-xs text-muted pt-0.5 text-center">
                  No sign-up. No login.{' '}
                  <button
                    type="button"
                    onClick={() => scrollToSection('guided-setup')}
                    className="text-accent font-medium underline decoration-accent/50 underline-offset-4 hover:brightness-110 transition cursor-pointer"
                  >
                    Ready in 5 minutes.
                  </button>
                </p>
              </div>
            </div>
          </div>
        </section>

        <SectionDivider label="01 · FEATURES &amp; PREVIEW" />

        {/* =========================================================================
            SECTION 1 · WHAT YOU GET (Features + Live Ledger Preview)
            ========================================================================= */}
        <section id="features" className="py-12 sm:py-16 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <p className="font-mono text-[11px] font-semibold tracking-[0.18em] uppercase text-accent">
                What Munshi does
              </p>
              <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-text leading-[1.12]">
                Everything your <span className="font-serif italic text-accent font-normal">ledger</span> needs.
              </h2>
              <p className="text-sm sm:text-base text-muted leading-relaxed">
                Track daily spending, income, transfers, multi-account balances, monthly budgets, and rising-water goals — computed privately on your device from your own sheet.
              </p>
            </div>
            <span className="font-mono text-xs text-muted">Live Ledger &amp; Goals Preview</span>
          </div>

          <LiveLedgerPreview />

          <CaptureAndWidgetShowcase />

          <FeatureExplorer capabilities={CAPABILITIES} />
        </section>

        <SectionDivider label="02 · HOW IT WORKS" />

        {/* =========================================================================
            SECTION 2 · HOW IT WORKS (Ecosystem Architecture Diagram + Fig. 2)
            ========================================================================= */}
        <section id="how" className="py-12 sm:py-16 space-y-10">
          <div className="space-y-3 max-w-2xl">
            <p className="font-mono text-[11px] font-semibold tracking-[0.18em] uppercase text-accent">
              How it works
            </p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-text leading-[1.12]">
              App to Sheet. <span className="font-serif italic text-accent font-normal">Nothing in between.</span>
            </h2>
            <p className="text-sm sm:text-base text-muted leading-relaxed">
              Your data, your rules — what you earn, spend, and save stays strictly between your devices and your personal Google Sheet across Android, Web, and PWA.
            </p>
          </div>

          <figure className="rounded-3xl border border-line/80 bg-surface/75 backdrop-blur-md p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-11 items-center gap-4">
              {/* Node 1: Devices */}
              <div className="lg:col-span-3 rounded-2xl border border-line bg-bg/80 p-5 space-y-2.5 h-full">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent font-semibold">
                    YOUR DEVICES
                  </span>
                  <Icon name="smartphone" size={18} className="text-accent" />
                </div>
                <h3 className="font-display text-xl font-medium text-text">Munshi App</h3>
                <p className="text-xs text-muted leading-relaxed">
                  Native Android APK, Web App &amp; installable PWA. Writes instantly offline to local IndexedDB and syncs smoothly.
                </p>
              </div>

              <div className="lg:col-span-1 flex lg:flex-col items-center justify-center gap-1 py-1 text-accent font-mono text-[10px] text-center">
                <span className="hidden lg:inline">HTTPS + Token</span>
                <Icon name="sync_alt" size={20} className="rotate-90 lg:rotate-0" />
                <span className="lg:hidden">Direct HTTPS + Token</span>
              </div>

              {/* Node 2: Script */}
              <div className="lg:col-span-3 rounded-2xl border-2 border-accent/50 bg-accent/5 p-5 space-y-2.5 h-full">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent font-semibold">
                    YOUR SHEET API
                  </span>
                  <Icon name="terminal" size={18} className="text-accent" />
                </div>
                <h3 className="font-display text-xl font-medium text-text">Apps Script</h3>
                <p className="text-xs text-muted leading-relaxed">
                  Lives inside your Google Sheet. Verifies your token, locks concurrent writes, and keeps formulas safe.
                </p>
              </div>

              <div className="lg:col-span-1 flex lg:flex-col items-center justify-center gap-1 py-1 text-accent font-mono text-[10px] text-center">
                <span className="hidden lg:inline">Two-Way Sync</span>
                <Icon name="sync_alt" size={20} className="rotate-90 lg:rotate-0" />
                <span className="lg:hidden">Reads &amp; Writes Rows</span>
              </div>

              {/* Node 3: Sheet */}
              <div className="lg:col-span-3 rounded-2xl border border-line bg-bg/80 p-5 space-y-2.5 h-full">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-income font-semibold">
                    YOUR DATABASE
                  </span>
                  <Icon name="table_chart" size={18} className="text-income" />
                </div>
                <h3 className="font-display text-xl font-medium text-text">Google Sheet</h3>
                <p className="text-xs text-muted leading-relaxed">
                  Clean spreadsheets inside your own Google Drive. Inspect rows, build charts, or export to Excel anytime.
                </p>
              </div>
            </div>

            <figcaption className="text-xs font-mono text-muted flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line/50">
              <span>Direct peer-to-sheet flow across Android APK, Web &amp; PWA.</span>
              <span>Zero middleman servers</span>
            </figcaption>
          </figure>

          {/* 3-Box Platform Picker: iPhone · Android · Desktop & Web */}
          <div id="platforms" className="scroll-mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Box 1: iPhone / iOS PWA */}
            <div className="rounded-3xl border border-accent/35 bg-surface/80 backdrop-blur-md p-6 space-y-3.5 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-accent">
                    IPHONE · PWA WEB APP
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-raised text-accent">
                    {/* Apple Logo SVG */}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
                    </svg>
                  </span>
                </div>
                <h3 className="font-display text-xl font-medium text-text leading-snug">
                  Add to Home Screen on iPhone
                </h3>
                <p className="text-xs sm:text-sm text-muted leading-relaxed">
                  No App Store needed — open Munshi in Safari, tap <strong className="text-text font-medium">Share → Add to Home Screen</strong>, and run full-screen offline as a PWA.
                </p>
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <GetStartedCoinButton
                  label="Get started"
                  onNavigate={() => navigate('/tour')}
                  coinSize={16}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent shadow-sm hover:brightness-105 active:scale-[0.98] transition-all group cursor-pointer"
                />
                <span className="font-mono text-[10px] text-muted">
                  Safari · PDF / CSV
                </span>
              </div>
            </div>

            {/* Box 2: Android APK + PWA */}
            <div className="rounded-3xl border border-income/45 bg-surface/85 backdrop-blur-md p-6 space-y-3.5 flex flex-col justify-between shadow-sm">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-income">
                    ANDROID · SIGNED APK &amp; WIDGETS
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-raised text-income">
                    {/* Android Droid SVG */}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M7.5 6.8L5.6 4.2M16.5 6.8L18.4 4.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                      <path d="M4.5 16.5C4.5 10.6 7.8 6.8 12 6.8C16.2 6.8 19.5 10.6 19.5 16.5H4.5Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                      <circle cx="9.2" cy="12.4" r="1.1" fill="currentColor" />
                      <circle cx="14.8" cy="12.4" r="1.1" fill="currentColor" />
                    </svg>
                  </span>
                </div>
                <h3 className="font-display text-xl font-medium text-text leading-snug">
                  Widgets, Auto-Detect &amp; PDF Import
                </h3>
                <p className="text-xs sm:text-sm text-muted leading-relaxed">
                  Release-signed APK with <strong className="text-text font-medium">4×3 / 4×2 / 2×2 Home Widgets</strong>, <strong className="text-text font-medium">Share / Paste SMS + 9 PM Deck</strong>, Samsung Routines automation, Voice, Share-to-Scan, and PDF/XLSX import.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <span className="rounded-lg border border-line bg-raised px-2 py-0.5 font-mono text-[10px] text-text">
                    Signed Release v1.2.1
                  </span>
                  <span className="rounded-lg border border-line bg-raised px-2 py-0.5 font-mono text-[10px] text-muted">
                    Play-Protect Safe
                  </span>
                </div>
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <DownloadApkButton
                  label="Download Signed APK"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-income/40 bg-income/10 px-4 text-xs font-semibold text-text hover:bg-income/18 hover:border-income transition-all cursor-pointer"
                />
                <GetStartedCoinButton
                  label="Get started"
                  onNavigate={() => navigate('/tour')}
                  coinSize={15}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-raised px-3.5 text-xs font-semibold text-text hover:border-accent/50 transition-all group cursor-pointer"
                />
              </div>
            </div>

            {/* Box 3: Desktop & Web App */}
            <div className="rounded-3xl border border-line/80 bg-surface/80 backdrop-blur-md p-6 space-y-3.5 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-accent">
                    DESKTOP &amp; WEB · PWA
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-raised text-accent">
                    {/* Desktop Monitor SVG */}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="4" width="18" height="12" rx="2" fill="currentColor" fillOpacity="0.14" />
                      <path d="M8 20h8M12 16v4" />
                    </svg>
                  </span>
                </div>
                <h3 className="font-display text-xl font-medium text-text leading-snug">
                  Use in browser or install on Desktop
                </h3>
                <p className="text-xs sm:text-sm text-muted leading-relaxed">
                  Open straight in Chrome, Edge, or any browser—or click <strong className="text-text font-medium">Install App</strong> in the address bar for a fast standalone desktop window.
                </p>
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <GetStartedCoinButton
                  label="Get started"
                  onNavigate={() => navigate('/tour')}
                  coinSize={16}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent shadow-sm hover:brightness-105 active:scale-[0.98] transition-all group cursor-pointer"
                />
                <span className="font-mono text-[10px] text-muted">
                  Mac · Win · Linux
                </span>
              </div>
            </div>
          </div>
        </section>

        <SectionDivider label="03 · PRIVACY BY DESIGN" />

        {/* =========================================================================
            SECTION 3 · PRIVACY BY DESIGN (Original Munshi Architecture Rules)
            ========================================================================= */}
        <section id="privacy" className="py-12 sm:py-16 space-y-10">
          <div className="space-y-3 max-w-2xl">
            <p className="font-mono text-[11px] font-semibold tracking-[0.18em] uppercase text-accent">
              Privacy by design
            </p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-text leading-[1.12]">
              Built so no one sees your numbers except you.
            </h2>
            <p className="text-sm sm:text-base text-muted leading-relaxed">
              Your financial records stay in your own Google Drive from day one — backed by verifiable, open-source code.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {PRIVACY_RULES.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-line/80 bg-surface/65 backdrop-blur-sm p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-accent uppercase">
                    {item.label}
                  </span>
                  <Icon name={item.icon} size={18} className="text-accent" />
                </div>
                <h3 className="font-display text-xl font-medium text-text">{item.title}</h3>
                <p className="text-xs sm:text-sm text-muted leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <SectionDivider label="04 · 5-MINUTE SETUP" />

        {/* =========================================================================
            SECTION 4 · SETUP PREVIEW (Original Munshi 5-Step Flow Figure + CTA)
            ========================================================================= */}
        <section id="guided-setup" className="scroll-mt-8 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center rounded-3xl border border-line/80 bg-surface/65 backdrop-blur-md p-6 sm:p-10">
            <div className="lg:col-span-6 space-y-5">
              <p className="font-mono text-[11px] font-semibold tracking-[0.18em] uppercase text-accent">
                Guided setup
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-text leading-[1.12]">
                Set up once, <br className="hidden sm:inline" />
                <span className="font-serif italic text-accent font-normal">use on every device.</span>
              </h2>
              <p className="text-sm sm:text-base text-muted leading-relaxed max-w-xl">
                Our guided tour includes 1-click copy buttons for all three Apps Script files (<code className="font-mono text-xs px-1.5 py-0.5 rounded bg-bg border border-line">Code.gs</code>, <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-bg border border-line">ConnectionInfo.html</code>, and <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-bg border border-line">appsscript.json</code>) plus live connection testing.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <GetStartedCoinButton
                  label="Start the tour"
                  onNavigate={() => navigate('/tour')}
                  coinSize={20}
                  className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-accent px-8 py-4 text-sm sm:text-base font-semibold text-on-accent shadow-lg shadow-accent/25 hover:brightness-105 transition-all active:scale-[0.98] group cursor-pointer"
                />

                <SetupGuideButton className="group inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-bg/80 px-5 py-4 text-xs sm:text-sm font-semibold text-text hover:border-accent/50 transition-colors" />
              </div>

              <p className="text-xs text-muted">
                No sign-ups, no logins — just a quick 5-minute guided tour and you&apos;re ready to go.
              </p>
            </div>

            {/* Fig. 3 — Clean 5-Step Munshi Flow Card */}
            <figure className="lg:col-span-6">
              <div className="rounded-2xl border border-line bg-bg/85 p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between border-b border-line/60 pb-3 font-mono text-[11px] uppercase tracking-wider text-muted">
                  <span>5-STEP CONNECTION FLOW</span>
                  <span className="text-accent font-semibold">1 SHEET ONLY</span>
                </div>

                <div className="space-y-2.5">
                  {SETUP_STEPS_PREVIEW.map((item) => (
                    <div
                      key={item.num}
                      className="flex items-center justify-between gap-3 rounded-xl border border-line/70 bg-surface/70 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/15 border border-accent/30 font-mono text-[11px] font-bold text-accent">
                          {item.num}
                        </span>
                        <span className="font-medium text-text truncate">{item.title}</span>
                      </div>
                      <span className="hidden sm:inline font-mono text-[11px] text-muted shrink-0">
                        {item.detail}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <figcaption className="mt-2.5 text-center font-mono text-[11px] text-muted">
                Guided setup flow — connect Android APK, Web &amp; PWA to one sheet.
              </figcaption>
            </figure>
          </div>
        </section>
      </main>

      {/* =========================================================================
          MINIMAL SINGLE-LINE FOOTER (Links on top in mobile, single-line in tablet/desktop)
          ========================================================================= */}
      <footer className="mt-4 w-full border-t border-line/60 bg-surface/30 backdrop-blur-md py-5 sm:py-6 px-4 sm:px-6 md:px-10 transition-colors duration-300">
        <div className="mx-auto flex w-full max-w-7xl flex-col-reverse md:flex-row items-center justify-between gap-3 text-center md:text-left font-mono text-[11px] sm:text-xs text-muted">
          <p className="whitespace-normal sm:whitespace-nowrap">
            © {new Date().getFullYear()} Munshi · Open source under{' '}
            <a
              href="https://github.com/shreyaass/munshi/blob/main/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
              className="text-text hover:text-accent underline underline-offset-2 transition-colors font-medium whitespace-nowrap"
            >
              MIT License
            </a>.
          </p>

          <div className="flex items-center gap-2.5 sm:gap-3 flex-nowrap shrink-0 whitespace-nowrap">
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                navigate('/privacy');
              }}
              className="hover:text-text transition-colors"
            >
              Privacy Policy
            </button>
            <span className="opacity-40 select-none">·</span>
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                navigate('/terms');
              }}
              className="hover:text-text transition-colors"
            >
              Terms
            </button>
            <span className="opacity-40 select-none">·</span>
            <a
              href="https://github.com/shreyaass/munshi/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-text transition-colors inline-flex items-center gap-1"
            >
              <span>Report an issue</span>
              <span className="text-[10px] opacity-70">↗</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Sticky Floating Back to Top Icon Button */}
      <button
        type="button"
        onClick={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          sound.play('click');
        }}
        aria-label="Back to top"
        title="Back to top"
        className={`fixed bottom-6 right-6 sm:bottom-8 sm:right-8 z-40 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border border-line bg-surface/90 text-text shadow-xl backdrop-blur-md transition-all duration-300 hover:bg-raised hover:border-accent hover:text-accent hover:-translate-y-0.5 active:scale-95 ${
          showScrollTop
            ? 'opacity-100 scale-100 pointer-events-auto'
            : 'opacity-0 scale-75 pointer-events-none'
        }`}
      >
        <Icon name="arrow_upward" size={18} />
      </button>
    </div>
  );
}
