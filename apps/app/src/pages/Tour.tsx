import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  Link2,
  Lock,
  Monitor,
  Moon,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sun,
} from 'lucide-react';
import { parseConnectInput } from '@em/core';
import { Logo } from '../components/Logo';
import { AutoCapture } from '../lib/autoCapture';
import { useConnectionState, verifyAndConnectSheet } from '../lib/connection';
import {
  APPS_SCRIPT_GITHUB_URL,
  buildChromeIntentUrl,
  isAndroidDevice,
  MASTER_SHEET_COPY_URL,
  SETUP_GUIDE_URL,
  SHEETS_NEW_URL,
  TEMPLATE_XLSX_URL,
} from '../lib/setupConfig';
import { sound } from '../lib/sound';
import { useTheme } from '../lib/theme';

import appsScriptRaw from '../../../../sheet/AppsScript.gs?raw';

interface TourStepMeta {
  stepNum: number;
  sidebarTitle: string;
  heading: string;
  eta: string;
}

const HAS_MASTER_TEMPLATE = Boolean(MASTER_SHEET_COPY_URL);

const TOUR_STEPS: TourStepMeta[] = [
  {
    stepNum: 1,
    sidebarTitle: HAS_MASTER_TEMPLATE ? 'Copy official Sheet' : 'Open Sheet & paste 1 script',
    heading: HAS_MASTER_TEMPLATE ? 'Copy the official Sheet' : 'Create Sheet & paste 1 script',
    eta: HAS_MASTER_TEMPLATE ? '~20 sec · Step 1 of 3' : '~1 min · 1 paste only',
  },
  {
    stepNum: 2,
    sidebarTitle: 'Setup & Deploy Web App',
    heading: 'Run Setup & Deploy Web App',
    eta: '~1 min · Step 2 of 3',
  },
  {
    stepNum: 3,
    sidebarTitle: '1-Tap Connect',
    heading: 'Connect & start tracking',
    eta: 'Final step · QR or 1 tap',
  },
];

interface TourLocationState {
  url?: string;
  token?: string;
  error?: string;
}

function copyTextFallback(text: string): boolean {
  if (typeof document === 'undefined') return false;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '-9999px';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(ta);
  }
  return ok;
}

function openSheetInBrowser(url: string, androidDevice: boolean) {
  if (Capacitor.isNativePlatform()) {
    void AutoCapture.openInChrome({ url }).catch(() => {
      window.open(url, '_system');
    });
    return;
  }
  if (androidDevice) {
    // Targets com.android.chrome directly so Android doesn't hijack into the Sheets app.
    window.location.assign(buildChromeIntentUrl(url));
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

function AndroidSheetWarning({
  sheetUrl,
  onOpenChrome,
}: {
  sheetUrl: string;
  onOpenChrome: () => void;
}) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  async function handleCopyUrl() {
    sound.play('click');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(sheetUrl);
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 1800);
        return;
      }
    } catch {
      // Fallback below
    }
    if (copyTextFallback(sheetUrl)) {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    }
  }

  return (
    <div
      role="alert"
      className="rounded-2xl border border-accent/45 bg-accent/10 p-3.5 sm:p-4 space-y-2.5 text-xs"
    >
      <div className="flex items-start gap-2.5">
        <Smartphone className="h-4 w-4 text-accent shrink-0 mt-0.5" strokeWidth={2} />
        <div className="space-y-1">
          <p className="font-semibold text-text">
            Android phone or tablet detected — important Chrome tip
          </p>
          <p className="text-muted leading-relaxed">
            Google&apos;s Sheets mobile app hides <code className="font-mono text-text">Extensions → Apps Script</code>. Tapping the button above opens <strong className="text-text">Chrome</strong> instead so you can complete setup on this device.
          </p>
        </div>
      </div>

      <ul className="space-y-1 pl-6 list-disc text-muted leading-relaxed">
        <li>
          <strong className="text-text">Desktop + QR (easiest):</strong> Open this tour on a laptop (~1 min), then scan the popup&apos;s QR code from your phone.
        </li>
        <li>
          <strong className="text-text">Phone / Tablet only:</strong> In Chrome, turn <strong className="text-text">⋮ → Desktop site ON</strong> before clicking <code className="font-mono text-text">Extensions → Apps Script</code>.
        </li>
      </ul>

      <div className="flex flex-wrap items-center gap-2 pt-0.5 pl-6">
        <button
          type="button"
          onClick={onOpenChrome}
          className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-surface px-3 py-1.5 font-mono text-[11px] font-semibold text-accent hover:bg-raised transition cursor-pointer"
        >
          <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={2} />
          <span>Launch in Chrome</span>
        </button>

        <button
          type="button"
          onClick={handleCopyUrl}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 font-mono text-[11px] font-medium text-text hover:bg-raised transition cursor-pointer"
        >
          {copiedUrl ? <Check className="h-3 w-3 text-income" strokeWidth={2.5} /> : <Copy className="h-3 w-3" strokeWidth={2} />}
          <span>{copiedUrl ? 'Copied Sheet Link' : 'Copy Sheet Link'}</span>
        </button>
      </div>
    </div>
  );
}

function SingleScriptCard() {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const lineCount = appsScriptRaw.split(/\r?\n/).length;

  async function handleCopy() {
    sound.play('click');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(appsScriptRaw);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
        return;
      }
    } catch {
      // Fallback for Android WebView / strict clipboard contexts
    }

    if (copyTextFallback(appsScriptRaw)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      setExpanded(true);
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-bg/70 overflow-hidden text-left">
      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <FileText className="h-4 w-4 text-accent shrink-0" strokeWidth={2} />
            <span className="font-mono text-sm font-semibold text-text">Code.gs</span>
            <span className="font-mono text-[10px] text-income bg-income/10 px-2 py-0.5 rounded-full border border-income/30 font-semibold">
              All-in-one · Only file needed
            </span>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            In Apps Script, select everything inside <code className="font-mono text-text">Code.gs</code>, replace it with this single file, and press <code className="font-mono text-text">Ctrl+S</code> (<code className="font-mono text-text">⌘S</code>).
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 font-mono text-xs font-semibold shrink-0 transition-all cursor-pointer ${
            copied ? 'bg-income text-white' : 'bg-accent text-on-accent hover:brightness-105'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Copy className="h-3.5 w-3.5" strokeWidth={2} />}
          <span>{copied ? 'Copied Code.gs' : `Copy script (${lineCount} lines)`}</span>
        </button>
      </div>

      <div className="border-t border-line/60 bg-surface/50 px-4 py-2 flex items-center justify-between text-[11px] font-mono">
        <button
          type="button"
          onClick={() => {
            sound.play('click');
            setExpanded((v) => !v);
          }}
          className="inline-flex items-center gap-1 text-muted hover:text-text transition-colors cursor-pointer"
        >
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{expanded ? 'Hide code' : 'Inspect code'}</span>
        </button>

        <a
          href={APPS_SCRIPT_GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent hover:underline inline-flex items-center gap-1"
        >
          <span>View on GitHub</span>
          <span className="text-[10px]">↗</span>
        </a>
      </div>

      {expanded && (
        <pre className="max-h-56 overflow-auto border-t border-line/60 bg-[#0D0F12] text-[#EAE6DF] p-3.5 text-[11px] font-mono leading-relaxed select-all">
          <code>{appsScriptRaw}</code>
        </pre>
      )}
    </div>
  );
}

function CheckTask({
  id,
  num,
  checked,
  onToggle,
  children,
}: {
  id: string;
  num: number;
  checked: boolean;
  onToggle: (id: string) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        sound.play('click');
        onToggle(id);
      }}
      className={`w-full rounded-xl border p-3 text-left flex items-start gap-3 transition-all cursor-pointer ${
        checked
          ? 'border-income/45 bg-income/8 text-text/75'
          : 'border-line bg-bg/70 hover:border-accent/50 text-text/95'
      }`}
    >
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-mono font-bold transition-all ${
          checked
            ? 'border-income bg-income text-white'
            : 'border-accent/60 bg-accent/10 text-accent'
        }`}
      >
        {checked ? <Check className="h-3 w-3 stroke-[3]" /> : num}
      </span>
      <span className={`text-xs sm:text-sm leading-relaxed ${checked ? 'line-through decoration-muted/60' : ''}`}>
        {children}
      </span>
    </button>
  );
}

function CollapsibleNote({
  title,
  icon = 'info',
  tone = 'accent',
  children,
}: {
  title: string;
  icon?: 'info' | 'warning' | 'lock';
  tone?: 'accent' | 'income';
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const NoteIcon = icon === 'warning' ? AlertTriangle : icon === 'lock' ? Lock : Info;

  return (
    <div
      className={`rounded-xl border transition-colors ${
        tone === 'income' ? 'border-income/30 bg-income/5' : 'border-accent/35 bg-accent/8'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          sound.play('click');
          setOpen((v) => !v);
        }}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-semibold cursor-pointer"
      >
        <span className={`inline-flex items-center gap-1.5 ${tone === 'income' ? 'text-income' : 'text-accent'}`}>
          <NoteIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span>{title}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 text-muted transition-transform duration-200 shrink-0 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="px-3.5 pb-3 pt-0.5 text-xs text-muted leading-relaxed border-t border-line/40 space-y-2">
          {children}
        </div>
      )}
    </div>
  );
}

function StepFigure({ stepIndex }: { stepIndex: number }) {
  if (stepIndex === 0) {
    return (
      <figure className="rounded-2xl border border-line bg-bg/70 p-4 space-y-2.5 text-left">
        <div className="flex items-center justify-between text-[11px] font-mono text-muted">
          <span>Created automatically by Munshi Setup</span>
          <span className="text-income">Zero .xlsx upload needed</span>
        </div>
        <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
          {['Expenses', 'Income', 'Transfers', 'Accounts', 'Goals', 'Budgets', 'View', 'Read me'].map((tab) => (
            <span key={tab} className="rounded-lg border border-line bg-surface px-2.5 py-1 text-text">
              {tab}
            </span>
          ))}
        </div>
      </figure>
    );
  }

  if (stepIndex === 1) {
    return (
      <figure className="rounded-2xl border border-line bg-bg/70 p-4 space-y-2.5 text-left">
        <div className="flex items-center justify-between text-[11px] font-mono text-muted">
          <span>Single-Sheet Permission &amp; /exec URL</span>
          <span className="text-income inline-flex items-center gap-1">
            <Lock className="h-3 w-3" strokeWidth={2.2} /> @OnlyCurrentDoc
          </span>
        </div>
        <div className="space-y-2 font-mono text-[11px]">
          <div className="flex items-center justify-between rounded-xl border border-income/40 bg-income/10 px-3 py-2 text-text">
            <span className="truncate">https://script.google.com/macros/s/AKfy.../exec</span>
            <span className="text-income font-bold shrink-0 ml-2">✓ Copy this</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-expense/40 bg-expense/10 px-3 py-2 text-muted">
            <span className="truncate line-through">https://script.google.com/macros/s/AKfy.../dev</span>
            <span className="text-expense font-bold shrink-0 ml-2">✗ Skip /dev</span>
          </div>
        </div>
      </figure>
    );
  }

  return (
    <figure className="rounded-2xl border border-line bg-bg/70 p-4 space-y-3 text-left">
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-muted">
        <span className="text-income font-semibold">WEB · PWA · ANDROID APK</span>
        <Monitor className="h-3.5 w-3.5 text-accent shrink-0" strokeWidth={2} />
      </div>

      <p className="text-[11px] text-muted leading-relaxed">
        Once you save your <code className="font-mono text-text">/exec</code> URL inside the Sheet&apos;s <strong className="text-text">Connect Munshi</strong> popup, you get a <strong className="text-text">QR Code</strong> and <strong className="text-text">Open in Munshi</strong> buttons — connect Web or Android APK in 1 tap.
      </p>
    </figure>
  );
}

export function Tour() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { resolved, setMode } = useTheme();
  const { connect } = useConnectionState();
  const routeState = (location.state ?? null) as TourLocationState | null;

  const parseStepParam = (raw: string | null) => {
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 1) {
      return Math.min(n - 1, TOUR_STEPS.length - 1);
    }
    return 0;
  };

  const [index, setIndex] = useState<number>(() => parseStepParam(searchParams.get('step')));
  const [doneTasks, setDoneTasks] = useState<Record<string, boolean>>({});
  const [showManualFields, setShowManualFields] = useState(Boolean(routeState?.url || routeState?.error));

  const toggleTask = (id: string) => {
    setDoneTasks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  useEffect(() => {
    const paramStep = searchParams.get('step');
    if (paramStep !== null) {
      setIndex(parseStepParam(paramStep));
    }
  }, [searchParams]);

  // Step 3 inline connect state
  const [quickLink, setQuickLink] = useState('');
  const [url, setUrl] = useState(routeState?.url ?? '');
  const [token, setToken] = useState(routeState?.token ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(routeState?.error ?? null);
  const [problems, setProblems] = useState<string[]>([]);
  const [detectedBadge, setDetectedBadge] = useState(false);

  const stepMeta = TOUR_STEPS[index];
  const isLast = index === TOUR_STEPS.length - 1;

  function goToStep(nextIndex: number) {
    setIndex(nextIndex);
    setSearchParams({ step: String(nextIndex + 1) }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleNext() {
    sound.play('click');
    if (!isLast) goToStep(index + 1);
  }

  function handleBack() {
    sound.play('click');
    if (index > 0) goToStep(index - 1);
  }

  function handleSkip() {
    sound.play('click');
    goToStep(TOUR_STEPS.length - 1);
  }

  function applySmartPaste(raw: string) {
    const parsed = parseConnectInput(raw);
    if (!parsed) return false;
    let applied = false;
    if (parsed.url) {
      setUrl(parsed.url);
      applied = true;
    }
    if (parsed.token) {
      setToken(parsed.token);
      applied = true;
    }
    if (parsed.url && parsed.token) {
      setDetectedBadge(true);
    }
    if (parsed.isDevUrl) {
      setError(
        'That link contains a /dev test URL, which Google blocks for apps. Copy the /exec URL from Deploy → Manage deployments.',
      );
      setShowManualFields(true);
    } else if (applied) {
      setError(null);
    }
    return applied;
  }

  function handleQuickLinkChange(value: string) {
    setQuickLink(value);
    setDetectedBadge(false);
    applySmartPaste(value);
  }

  function handleUrlChange(value: string) {
    const parsed = parseConnectInput(value);
    if (parsed?.url && parsed?.token) {
      setQuickLink(value);
      setUrl(parsed.url);
      setToken(parsed.token);
      setDetectedBadge(true);
      setError(null);
      return;
    }
    setUrl(value);
  }

  async function handleTestAndConnect(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setProblems([]);

    let targetUrl = url.trim();
    let targetToken = token.trim();

    if ((!targetUrl || !targetToken) && quickLink.trim()) {
      const parsed = parseConnectInput(quickLink);
      if (parsed?.url) targetUrl = parsed.url;
      if (parsed?.token) targetToken = parsed.token;
    }

    setBusy(true);
    try {
      const { destination } = await verifyAndConnectSheet(targetUrl, targetToken, connect);
      navigate(destination, { replace: true });
    } catch (err) {
      const maybeWithProblems = err as Error & { problems?: string[] };
      if (Array.isArray(maybeWithProblems.problems) && maybeWithProblems.problems.length > 0) {
        setProblems(maybeWithProblems.problems);
      }
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh w-full bg-bg text-text transition-colors duration-300">
      {/* DESKTOP / TABLET SIDEBAR */}
      <aside className="hidden md:flex w-72 lg:w-80 shrink-0 flex-col justify-between border-r border-line bg-surface/40 p-8 select-none">
        <div>
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              if (Capacitor.isNativePlatform()) {
                goToStep(0);
              } else {
                navigate('/landing');
              }
            }}
            className="flex items-center gap-3 pb-10 select-none group text-left cursor-pointer"
            title={Capacitor.isNativePlatform() ? 'Step 1 of setup' : 'Return to landing page'}
          >
            <Logo className="h-9 w-9 shrink-0 group-hover:scale-105 transition-transform" />
            <span className="font-display text-xl font-semibold tracking-tight text-text group-hover:text-accent transition-colors">
              Munshi
            </span>
          </button>

          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-accent/80 pb-6">
            3-Step Setup
          </p>

          <nav className="space-y-4" aria-label="Tour steps">
            {TOUR_STEPS.map((s, i) => {
              const isCurrent = i === index;
              const isPast = i < index;
              return (
                <button
                  key={s.stepNum}
                  type="button"
                  onClick={() => {
                    sound.play('click');
                    goToStep(i);
                  }}
                  className="flex w-full items-center gap-3.5 text-left transition group outline-none cursor-pointer"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-mono font-bold transition-all duration-200 ${
                      isPast
                        ? 'bg-accent text-on-accent'
                        : isCurrent
                          ? 'border-2 border-accent text-accent bg-accent/15'
                          : 'border border-line text-muted group-hover:border-muted'
                    }`}
                  >
                    {isPast ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : s.stepNum}
                  </span>

                  <span
                    className={`text-sm transition-colors duration-200 ${
                      isCurrent
                        ? 'font-medium text-text'
                        : isPast
                          ? 'text-text/80'
                          : 'text-muted group-hover:text-text'
                    }`}
                  >
                    {s.sidebarTitle}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 text-xs text-muted">
          <p>Your ledger stays private in your own Google Drive.</p>
          <a
            href={SETUP_GUIDE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-[11px] text-accent hover:underline"
          >
            <span>Full Sheet Setup Guide</span>
            <span>↗</span>
          </a>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex flex-1 flex-col justify-between pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] px-5 sm:px-8 md:p-10 lg:p-14 overflow-y-auto">
        <header className="flex items-center justify-between pb-4 gap-3">
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              if (Capacitor.isNativePlatform()) {
                goToStep(0);
              } else {
                navigate('/landing');
              }
            }}
            className="flex items-center gap-2 select-none md:hidden"
            title={Capacitor.isNativePlatform() ? 'Step 1 of setup' : 'Return to landing page'}
          >
            <Logo className="h-7 w-7" />
            <span className="font-display text-base font-semibold text-text">Munshi</span>
          </button>

          <div className="flex items-center gap-1.5 md:hidden">
            {TOUR_STEPS.map((s, i) => (
              <button
                key={s.stepNum}
                type="button"
                aria-label={`Go to step ${s.stepNum}`}
                onClick={() => goToStep(i)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === index ? 'w-7 bg-accent' : i < index ? 'w-3 bg-accent/50' : 'w-2 bg-line'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <span className="hidden md:inline font-mono text-xs tracking-wider text-muted">
              {index + 1} / {TOUR_STEPS.length}
            </span>

            <button
              type="button"
              onClick={() => setMode(resolved === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-surface/70 text-accent hover:bg-raised transition-colors cursor-pointer"
            >
              {resolved === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={2} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={2} />
              )}
            </button>

            {!isLast && (
              <button
                type="button"
                onClick={handleSkip}
                className="text-xs uppercase tracking-[0.12em] font-mono text-muted hover:text-text transition-colors cursor-pointer"
              >
                Skip to connect
              </button>
            )}
          </div>
        </header>

        {/* Center Step Card */}
        <main className="mx-auto w-full max-w-2xl my-auto py-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={stepMeta.stepNum}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="rounded-3xl border border-line bg-surface/75 backdrop-blur-md p-6 sm:p-8 shadow-xl space-y-6"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-xs font-semibold tracking-[0.18em] text-accent uppercase">
                    STEP {stepMeta.stepNum} OF {TOUR_STEPS.length}
                  </p>
                  <span className="font-mono text-[11px] text-muted">{stepMeta.eta}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg">
                  <motion.div
                    className="h-full rounded-full bg-accent"
                    initial={false}
                    animate={{ width: `${((index + 1) / TOUR_STEPS.length) * 100}%` }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-medium tracking-tight text-text pt-0.5">
                  {stepMeta.heading}
                </h1>
              </div>

              <div className="border-t border-line/60 pt-4 space-y-4">
                {/* ==================== STEP 1 ==================== */}
                {index === 0 && (
                  <>
                    {(() => {
                      const androidDevice = isAndroidDevice();
                      const targetSheetUrl = HAS_MASTER_TEMPLATE ? MASTER_SHEET_COPY_URL : SHEETS_NEW_URL;
                      const launchSheet = () => {
                        sound.play('click');
                        setDoneTasks((p) => ({
                          ...p,
                          [HAS_MASTER_TEMPLATE ? 's1-copy' : 's1-new']: true,
                        }));
                        openSheetInBrowser(targetSheetUrl, androidDevice);
                      };

                      return HAS_MASTER_TEMPLATE ? (
                        <div className="space-y-3.5">
                          <div className="space-y-2">
                            <CheckTask id="s1-copy" num={1} checked={!!doneTasks['s1-copy']} onToggle={toggleTask}>
                              Click <strong>Copy Official Munshi Sheet</strong> below and hit Google&apos;s <strong>Make a copy</strong> button.
                            </CheckTask>
                            <CheckTask id="s1-ready" num={2} checked={!!doneTasks['s1-ready']} onToggle={toggleTask}>
                              Zero script copying needed — all tabs and Munshi backend code are already inside.
                            </CheckTask>
                          </div>

                          <button
                            type="button"
                            onClick={launchSheet}
                            className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-xs sm:text-sm font-semibold text-on-accent shadow-sm hover:brightness-105 transition-all cursor-pointer"
                          >
                            <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={2} />
                            <span>
                              {androidDevice
                                ? 'Copy Official Sheet (opens Chrome)'
                                : 'Copy Official Munshi Sheet'}
                            </span>
                          </button>

                          {androidDevice && (
                            <AndroidSheetWarning
                              sheetUrl={targetSheetUrl}
                              onOpenChrome={launchSheet}
                            />
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          <div className="space-y-2">
                            <CheckTask id="s1-new" num={1} checked={!!doneTasks['s1-new']} onToggle={toggleTask}>
                              Click <strong>Create Google Sheet</strong> below — opens a blank sheet straight in your Drive (no file upload needed).
                            </CheckTask>
                            <CheckTask id="s1-ext" num={2} checked={!!doneTasks['s1-ext']} onToggle={toggleTask}>
                              Open <code className="font-mono text-xs text-text">Extensions → Apps Script</code>, replace <code className="font-mono text-xs text-text">Code.gs</code> with the <strong>single script</strong> below, and press <code className="font-mono text-xs text-text">Ctrl+S</code>.
                            </CheckTask>
                          </div>

                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={launchSheet}
                              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-xs sm:text-sm font-semibold text-on-accent shadow-sm hover:brightness-105 transition-all cursor-pointer"
                            >
                              <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={2} />
                              <span>
                                {androidDevice
                                  ? 'Create Google Sheet (opens Chrome)'
                                  : 'Create Google Sheet (sheets.new)'}
                              </span>
                            </button>
                          </div>

                          {androidDevice && (
                            <AndroidSheetWarning
                              sheetUrl={targetSheetUrl}
                              onOpenChrome={launchSheet}
                            />
                          )}

                          <SingleScriptCard />

                          <CollapsibleNote title="Optional: Prefer downloading the .xlsx template instead?">
                            <p>
                              You don&apos;t need it anymore — <code className="font-mono text-text">Munshi → 1. Setup / repair sheet</code> builds every tab automatically on a blank sheet. If you still want the spreadsheet template,{' '}
                              <a
                                href={TEMPLATE_XLSX_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-accent underline inline-flex items-center gap-1 font-medium"
                              >
                                <Download className="h-3 w-3" /> download ExpenseManager-template.xlsx
                              </a>.
                            </p>
                          </CollapsibleNote>
                        </div>
                      );
                    })()}

                    <StepFigure stepIndex={0} />
                  </>
                )}

                {/* ==================== STEP 2 ==================== */}
                {index === 1 && (
                  <>
                    <div className="space-y-2">
                      <CheckTask id="s2-1" num={1} checked={!!doneTasks['s2-1']} onToggle={toggleTask}>
                        Reload your Google Sheet tab and click <code className="font-mono text-xs text-text">Munshi → 1. Setup / repair sheet</code> (accept Google&apos;s one-time prompt).
                      </CheckTask>
                      <CheckTask id="s2-2" num={2} checked={!!doneTasks['s2-2']} onToggle={toggleTask}>
                        In Apps Script, click <code className="font-mono text-xs text-text">Deploy → New deployment</code> → choose <strong>Web app</strong> (<strong>Execute as: Me</strong> · <strong>Who has access: Anyone</strong>) → click <strong>Deploy</strong>.
                      </CheckTask>
                      <CheckTask id="s2-3" num={3} checked={!!doneTasks['s2-3']} onToggle={toggleTask}>
                        Copy the <code className="font-mono text-xs text-income font-semibold">/exec</code> URL, paste it inside the Sheet&apos;s <strong>Connect Munshi</strong> popup, and hit <strong>Save</strong> to reveal your QR &amp; 1-Tap Connect buttons.
                      </CheckTask>
                    </div>

                    <div className="rounded-xl border border-income/35 bg-goal-ok-soft/45 px-3.5 py-3 flex items-start gap-2.5 text-xs">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-income mt-0.5" strokeWidth={2} />
                      <div className="space-y-1">
                        <p className="font-semibold text-text">
                          Why does Google say &ldquo;This app isn&apos;t verified&rdquo;? Safe to Allow.
                        </p>
                        <p className="text-muted leading-relaxed">
                          Google shows this warning on every personal Apps Script inside your own account. Because of <code className="font-mono text-text">@OnlyCurrentDoc</code>, it accesses <strong>only this single spreadsheet</strong> — tap <strong>Advanced → Go to … → Allow</strong> once.
                        </p>
                      </div>
                    </div>

                    <CollapsibleNote title='Why "Who has access: Anyone"? Still 100% private' icon="lock" tone="income">
                      <p>
                        &ldquo;Anyone&rdquo; just lets the Munshi app reach your endpoint without Google OAuth review — every request without your private 256-bit Access Token is blocked immediately.
                      </p>
                    </CollapsibleNote>

                    <StepFigure stepIndex={1} />
                  </>
                )}

                {/* ==================== STEP 3 ==================== */}
                {index === 2 && (
                  <>
                    <div className="rounded-2xl border border-income/35 bg-income/8 p-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-income">
                        <QrCode className="h-4 w-4 shrink-0" strokeWidth={2} />
                        <span>Fastest: Click &ldquo;Open in Munshi&rdquo; or scan the QR inside your Sheet popup</span>
                      </div>
                      <p className="text-xs text-muted leading-relaxed">
                        On this device, clicking <strong className="text-text">Open in Munshi Web</strong> or <strong className="text-text">Open in Android APK</strong> inside the Sheet popup connects automatically. On a second device, scan the QR or paste the 1-line link below.
                      </p>
                    </div>

                    <form onSubmit={handleTestAndConnect} className="space-y-4">
                      <label className="block space-y-1.5">
                        <span className="flex items-center justify-between font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
                          <span className="inline-flex items-center gap-1.5">
                            <Link2 className="h-3.5 w-3.5" />
                            Quick Connect Link (1 paste fills both)
                          </span>
                          {detectedBadge && (
                            <span className="inline-flex items-center gap-1 text-income normal-case tracking-normal">
                              <Check className="h-3 w-3" strokeWidth={2.4} /> Detected URL &amp; Token
                            </span>
                          )}
                        </span>
                        <input
                          value={quickLink}
                          onChange={(e) => handleQuickLinkChange(e.target.value)}
                          placeholder="Paste munshi://connect?d=...&t=... or #/connect link"
                          autoCapitalize="off"
                          autoCorrect="off"
                          spellCheck={false}
                          className="w-full rounded-xl border border-accent/45 bg-bg px-3.5 py-3 font-mono text-xs sm:text-[13px] outline-none ring-accent focus:ring-2"
                        />
                      </label>

                      <div className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            sound.play('click');
                            setShowManualFields((v) => !v);
                          }}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-text transition cursor-pointer"
                        >
                          {showManualFields ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                          <span>{showManualFields ? 'Hide separate URL & Token fields' : 'Or enter /exec URL & Token separately'}</span>
                        </button>
                      </div>

                      {(showManualFields || detectedBadge) && (
                        <div className="space-y-3 rounded-2xl border border-line bg-bg/60 p-3.5">
                          <label className="block space-y-1.5">
                            <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                              Web App URL (/exec)
                            </span>
                            <input
                              value={url}
                              onChange={(e) => handleUrlChange(e.target.value)}
                              placeholder="https://script.google.com/macros/s/…/exec"
                              autoCapitalize="off"
                              autoCorrect="off"
                              spellCheck={false}
                              inputMode="url"
                              className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 font-mono text-xs sm:text-[13px] outline-none ring-accent focus:ring-2"
                            />
                          </label>

                          <label className="block space-y-1.5">
                            <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                              Access Token
                            </span>
                            <input
                              value={token}
                              onChange={(e) => setToken(e.target.value)}
                              placeholder="256-bit token from Munshi → 2. Show connection info"
                              autoCapitalize="off"
                              autoCorrect="off"
                              spellCheck={false}
                              className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 font-mono text-xs sm:text-[13px] outline-none ring-accent focus:ring-2"
                            />
                          </label>
                        </div>
                      )}

                      {error && (
                        <div className="flex gap-2 rounded-xl border border-expense/40 bg-expense/10 px-3.5 py-3 text-xs sm:text-sm text-expense">
                          <Info className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={2} />
                          <span>{error}</span>
                        </div>
                      )}

                      {problems.length > 0 && (
                        <div className="rounded-xl border border-accent/40 bg-accent/10 px-3.5 py-3 text-xs text-text">
                          <p className="font-semibold mb-1 text-accent">The sheet needs attention:</p>
                          <ul className="list-disc pl-4 space-y-1">
                            {problems.map((p) => (
                              <li key={p}>{p}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3.5 text-sm font-semibold text-on-accent shadow-md hover:brightness-105 disabled:opacity-60 transition-all cursor-pointer"
                      >
                        <span>{busy ? 'Testing connection…' : 'Connect & open Munshi'}</span>
                        <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} />
                      </button>
                    </form>

                    <StepFigure stepIndex={2} />
                  </>
                )}
              </div>

              {/* Card Bottom Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-line/60">
                {index > 0 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-2 rounded-xl border border-line bg-raised/60 px-6 py-3 text-xs md:text-sm font-semibold text-text hover:bg-line transition-all cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2} />
                    <span>Back</span>
                  </button>
                ) : (
                  <div className="w-20" />
                )}

                {!isLast ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 rounded-xl bg-accent px-8 py-3.5 text-xs md:text-sm font-semibold text-on-accent shadow-md hover:brightness-105 transition-all cursor-pointer"
                  >
                    <span>Next</span>
                    <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('click');
                      goToStep(0);
                    }}
                    className="inline-flex items-center gap-1.5 font-mono text-xs text-muted hover:text-accent transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    <span>Start setup from Step 1</span>
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          <p className="mt-5 text-center font-mono text-[11px] text-muted">
            Need help? Open the{' '}
            <a
              href={SETUP_GUIDE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline underline-offset-2 hover:brightness-110"
            >
              Sheet Setup Guide ↗
            </a>{' '}
            or view{' '}
            <a
              href="https://github.com/shreyaass/munshi#5-minute-setup-guide"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline underline-offset-2 hover:brightness-110"
            >
              README on GitHub ↗
            </a>
            .
          </p>
        </main>
      </div>
    </div>
  );
}
