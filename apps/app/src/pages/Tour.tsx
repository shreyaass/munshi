import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
  FileText,
  Info,
  Lock,
  Monitor,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { SheetClient, SheetError, syncOnce, type Connection } from '@em/core';
import { Logo } from '../components/Logo';
import { db } from '../lib/db';
import { getDeviceId, loadConnection, useConnectionState } from '../lib/connection';
import { setLocalMeta, store } from '../lib/repo';
import { sound } from '../lib/sound';
import { useTheme } from '../lib/theme';

import appsScriptRaw from '../../../../sheet/AppsScript.gs?raw';
import connectionInfoRaw from '../../../script/ConnectionInfo.html?raw';
import appsscriptManifestRaw from '../../../script/appsscript.json?raw';

interface TourStepMeta {
  stepNum: number;
  sidebarTitle: string;
  heading: string;
  eta: string;
}

const TOUR_STEPS: TourStepMeta[] = [
  { stepNum: 1, sidebarTitle: 'Get the template', heading: 'Get the official template', eta: '~1 min · Step 1 of 5' },
  { stepNum: 2, sidebarTitle: 'Add the 3 script files', heading: 'Add the 3 script files', eta: '~2 min · 3 quick copies' },
  { stepNum: 3, sidebarTitle: 'Run Setup in the sheet', heading: 'Run Setup in the sheet', eta: 'Halfway there!' },
  { stepNum: 4, sidebarTitle: 'Deploy /exec Web App', heading: 'Deploy Web App & Token', eta: 'Almost ready!' },
  { stepNum: 5, sidebarTitle: 'Connect & start tracking', heading: 'Connect & start tracking', eta: 'Final step · Go live' },
];

interface ScriptFileSpec {
  id: 'code' | 'html' | 'manifest';
  filename: string;
  instruction: string;
  content: string;
  githubUrl: string;
}

const SCRIPT_FILES: ScriptFileSpec[] = [
  {
    id: 'code',
    filename: 'Code.gs',
    instruction: 'Select everything already in Code.gs, remove it, and paste this bundled script.',
    content: appsScriptRaw,
    githubUrl: 'https://github.com/shreyaass/munshi/blob/main/sheet/AppsScript.gs',
  },
  {
    id: 'html',
    filename: 'ConnectionInfo.html',
    instruction: 'Click + next to Files → HTML, name it ConnectionInfo (exact spelling), and paste this.',
    content: connectionInfoRaw,
    githubUrl: 'https://github.com/shreyaass/munshi/blob/main/apps/script/ConnectionInfo.html',
  },
  {
    id: 'manifest',
    filename: 'appsscript.json',
    instruction:
      'Open Project Settings (gear icon) → tick Show "appsscript.json" manifest file in editor → return to Editor (< >), open appsscript.json in the sidebar, and replace its contents.',
    content: appsscriptManifestRaw,
    githubUrl: 'https://github.com/shreyaass/munshi/blob/main/apps/script/appsscript.json',
  },
];

const EXEC_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec/;
const DEV_MOCK_RE = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+\/__mock\/?$/;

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

function CopyCodeCard({ file }: { file: ScriptFileSpec }) {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const lineCount = file.content.split(/\r?\n/).length;

  async function handleCopy() {
    sound.play('click');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(file.content);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
        return;
      }
    } catch {
      // Fallback for Android WebView / strict clipboard contexts
    }

    if (copyTextFallback(file.content)) {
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
            <span className="font-mono text-sm font-semibold text-text">{file.filename}</span>
            <span className="font-mono text-[10px] text-muted bg-surface px-2 py-0.5 rounded-full border border-line">
              {lineCount} lines
            </span>
          </div>
          <p className="text-xs text-muted leading-relaxed">{file.instruction}</p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-mono text-xs font-semibold shrink-0 transition-all cursor-pointer ${
            copied ? 'bg-income text-white' : 'bg-accent text-on-accent hover:brightness-105'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Copy className="h-3.5 w-3.5" strokeWidth={2} />}
          <span>{copied ? 'Copied' : `Copy ${lineCount} lines`}</span>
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
          <span>{expanded ? 'Hide file' : 'Inspect file'}</span>
        </button>

        <a
          href={file.githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent hover:underline inline-flex items-center gap-1"
        >
          <span>GitHub</span>
          <span className="text-[10px]">↗</span>
        </a>
      </div>

      {expanded && (
        <pre className="max-h-56 overflow-auto border-t border-line/60 bg-[#0D0F12] text-[#EAE6DF] p-3.5 text-[11px] font-mono leading-relaxed select-all">
          <code>{file.content}</code>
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
        <div className="px-3.5 pb-3 pt-0.5 text-xs text-muted leading-relaxed border-t border-line/40">
          {children}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   Visual Previews defining each setup step
   ============================================================================ */
function StepFigure({ stepIndex }: { stepIndex: number }) {
  if (stepIndex === 0) {
    return (
      <figure className="rounded-2xl border border-line bg-bg/70 p-4 space-y-2.5 text-left">
        <div className="flex items-center justify-between text-[11px] font-mono text-muted">
          <span>Tabs created in your Google Sheet</span>
          <span className="text-income">Schema v3</span>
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
          <span>Files inside Apps Script</span>
          <span className="text-accent">All 3 files needed</span>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3 space-y-1.5 font-mono text-xs">
          <div className="flex items-center gap-2 text-text py-0.5">
            <span className="text-accent w-6">GS</span>
            <span>Code.gs</span>
          </div>
          <div className="flex items-center gap-2 text-text py-0.5 bg-accent/10 rounded px-1.5">
            <span className="text-income w-6">&lt;&gt;</span>
            <span className="font-semibold">ConnectionInfo.html</span>
            <span className="ml-auto text-[10px] text-accent">Powers token dialog</span>
          </div>
          <div className="flex items-center gap-2 text-text py-0.5">
            <span className="text-muted w-6">{'{}'}</span>
            <span>appsscript.json</span>
            <span className="ml-auto text-[10px] text-muted">Enables 1-sheet scope</span>
          </div>
        </div>
      </figure>
    );
  }

  if (stepIndex === 2) {
    return (
      <figure className="rounded-2xl border border-line bg-bg/70 p-4 space-y-2.5 text-left">
        <div className="flex items-center justify-between text-[11px] font-mono text-muted">
          <span>Sheet Menu &amp; Drive Permission Scope</span>
          <span className="text-income inline-flex items-center gap-1">
            <Lock className="h-3 w-3" strokeWidth={2.2} /> Single Sheet Only
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
          <div className="rounded-xl border border-line bg-surface p-3 space-y-1">
            <div className="font-semibold text-accent border-b border-line/60 pb-1">Munshi ▾</div>
            <div className="rounded bg-accent/15 text-text px-2 py-1 font-medium">1. Setup / repair sheet</div>
            <div className="px-2 py-0.5 text-muted">2. Show connection info</div>
          </div>
          <div className="rounded-xl border border-income/30 bg-income/5 p-3 space-y-1 text-[11px] font-sans">
            <div className="font-semibold text-income flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
              <span>@OnlyCurrentDoc</span>
            </div>
            <p className="text-muted leading-relaxed">
              The script can read and update <strong>this one spreadsheet only</strong> — nothing else in your Google Drive.
            </p>
          </div>
        </div>
      </figure>
    );
  }

  if (stepIndex === 3) {
    return (
      <figure className="rounded-2xl border border-line bg-bg/70 p-4 space-y-2.5 text-left">
        <div className="flex items-center justify-between text-[11px] font-mono text-muted">
          <span>Copy the /exec Web App URL</span>
          <span className="text-accent">Deploy → Web app</span>
        </div>
        <div className="space-y-2 font-mono text-[11px]">
          <div className="flex items-center justify-between rounded-xl border border-income/40 bg-income/10 px-3 py-2 text-text">
            <span className="truncate">https://script.google.com/macros/s/AKfy.../exec</span>
            <span className="text-income font-bold shrink-0 ml-2">✓ Valid URL</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-expense/40 bg-expense/10 px-3 py-2 text-muted">
            <span className="truncate line-through">https://script.google.com/macros/s/AKfy.../dev</span>
            <span className="text-expense font-bold shrink-0 ml-2">✗ Test URL (skip)</span>
          </div>
        </div>
      </figure>
    );
  }

  return (
    <figure className="rounded-2xl border border-line bg-bg/70 p-4 space-y-3 text-left">
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-muted">
        <span className="text-income font-semibold">ONCE CONNECTED · LOG IN 1 TAP OR AUTOMATICALLY</span>
        <Monitor className="h-3.5 w-3.5 text-accent shrink-0" strokeWidth={2} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-line bg-surface p-3 space-y-1">
          <div className="text-xs font-semibold text-income">Android APK Extras</div>
          <p className="text-[11px] text-muted leading-relaxed">
            Log payments via <strong className="text-text">Share → Munshi</strong>, <strong className="text-text">Paste SMS</strong>, or Samsung Routines (<code className="font-mono text-text">munshi://log</code>) + 9 PM Catch-Up Deck, Home Widgets &amp; Share-to-Scan.
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-3 space-y-1">
          <div className="text-xs font-semibold text-accent">Any Device Import</div>
          <p className="text-[11px] text-muted leading-relaxed">
            Upload <strong className="text-text">CSV, Excel, or Password PDF</strong> bank statements, paste screenshots with <code className="font-mono text-text">Ctrl+V</code>, or log by speaking.
          </p>
        </div>
      </div>

      <p className="text-[11px] text-muted leading-relaxed border-t border-line/50 pt-2">
        Use the same <code className="font-mono text-text">/exec</code> Web App URL &amp; Access Token on your <strong className="text-text">Android APK</strong>, <strong className="text-text">iPhone PWA</strong>, and <strong className="text-text">Desktop Browser</strong> so every device shares one live ledger.
      </p>
    </figure>
  );
}

export function Tour() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { resolved, setMode } = useTheme();
  const { connect } = useConnectionState();

  const parseStepParam = (raw: string | null) => {
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 1 && n <= TOUR_STEPS.length) return n - 1;
    return 0;
  };

  const [index, setIndex] = useState<number>(() => parseStepParam(searchParams.get('step')));
  const [doneTasks, setDoneTasks] = useState<Record<string, boolean>>({});

  const toggleTask = (id: string) => {
    setDoneTasks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  useEffect(() => {
    const paramStep = searchParams.get('step');
    if (paramStep !== null) {
      setIndex(parseStepParam(paramStep));
    }
  }, [searchParams]);

  // Step 5 inline connect state
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  const stepMeta = TOUR_STEPS[index];
  const isLast = index === TOUR_STEPS.length - 1;

  function goToStep(nextIndex: number) {
    setIndex(nextIndex);
    setSearchParams({ step: String(nextIndex + 1) }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleNext() {
    sound.play('click');
    if (!isLast) {
      goToStep(index + 1);
    }
  }

  function handleBack() {
    sound.play('click');
    if (index > 0) {
      goToStep(index - 1);
    }
  }

  function handleSkip() {
    sound.play('click');
    goToStep(TOUR_STEPS.length - 1);
  }

  async function handleTestAndConnect(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setProblems([]);

    const cleanUrl = url.trim();
    const cleanToken = token.trim();

    if (!cleanUrl || !cleanToken) {
      setError('Both the Web App URL (/exec) and the Access Token are required.');
      return;
    }

    if (!EXEC_RE.test(cleanUrl) && !(import.meta.env.DEV && DEV_MOCK_RE.test(cleanUrl))) {
      if (/\/dev(\?.*)?$/.test(cleanUrl)) {
        setError(
          'That is a /dev test URL, which Google blocks for apps. Copy the production URL ending in /exec from Deploy → Manage deployments.',
        );
      } else {
        setError(
          'That does not look like a Web App URL. It must end in /exec (https://script.google.com/macros/s/XXXX/exec).',
        );
      }
      return;
    }

    setBusy(true);
    try {
      const client = new SheetClient({ url: cleanUrl, token: cleanToken });
      const ping = await client.ping();

      if (ping.problems.length > 0) {
        setProblems(ping.problems);
      }
      if (!ping.ok && ping.problems.length === 0) {
        setError('The sheet responded, but Setup has not been run yet. Run Munshi → 1. Setup / repair sheet first.');
        return;
      }

      const previous = loadConnection();
      if (previous && previous.url !== cleanUrl) {
        await db.rows.clear();
        await db.meta.clear();
      }

      sound.play('sync');
      await syncOnce(store, client, getDeviceId());

      const syncedAccounts = (await db.rows.where('tab').equals('Accounts').toArray()).filter(
        (r) => !r.deleted,
      );
      await setLocalMeta('onboarded', syncedAccounts.length === 0 ? '0' : '1');
      connect({ url: cleanUrl, token: cleanToken } satisfies Connection);

      if (syncedAccounts.length === 0) {
        navigate('/welcome', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      if (err instanceof SheetError) {
        setError(
          err.kind === 'auth'
            ? 'The token was rejected. Open Munshi → 2. Show connection info in your sheet and copy the token again.'
            : err.message,
        );
      } else {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh w-full bg-bg text-text transition-colors duration-300">
      {/* =========================================================================
          DESKTOP / TABLET SIDEBAR (Munshi Vertical Stepper)
          ========================================================================= */}
      <aside className="hidden md:flex w-72 lg:w-80 shrink-0 flex-col justify-between border-r border-line bg-surface/40 p-8 select-none">
        <div>
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              navigate('/landing');
            }}
            className="flex items-center gap-3 pb-10 select-none group text-left cursor-pointer"
            title="Return to landing page"
          >
            <Logo className="h-9 w-9 shrink-0 group-hover:scale-105 transition-transform" />
            <span className="font-display text-xl font-semibold tracking-tight text-text group-hover:text-accent transition-colors">
              Munshi
            </span>
          </button>

          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-accent/80 pb-6">
            Connect your sheet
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
          <p>Your ledger stays in your own Google Drive.</p>
          <a
            href="https://github.com/shreyaass/munshi/blob/main/sheet/SETUP.md"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-[11px] text-accent hover:underline"
          >
            <span>Full Sheet Setup Guide</span>
            <span>↗</span>
          </a>
        </div>
      </aside>

      {/* =========================================================================
          MAIN CONTENT AREA
          ========================================================================= */}
      <div className="flex flex-1 flex-col justify-between pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] px-5 sm:px-8 md:p-10 lg:p-14 overflow-y-auto">
        <header className="flex items-center justify-between pb-4 gap-3">
          {/* Mobile Logo */}
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              navigate('/landing');
            }}
            className="flex items-center gap-2 select-none md:hidden"
            title="Return to landing page"
          >
            <Logo className="h-7 w-7" />
            <span className="font-display text-base font-semibold text-text">Munshi</span>
          </button>

          {/* Mobile Progress Pills */}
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
                    <div className="space-y-2">
                      <CheckTask id="s1-1" num={1} checked={!!doneTasks['s1-1']} onToggle={toggleTask}>
                        Download <code className="font-mono text-xs text-text">ExpenseManager-template.xlsx</code> below.
                      </CheckTask>
                      <CheckTask id="s1-2" num={2} checked={!!doneTasks['s1-2']} onToggle={toggleTask}>
                        Upload it to <strong>Google Drive</strong> and open it.
                      </CheckTask>
                      <CheckTask id="s1-3" num={3} checked={!!doneTasks['s1-3']} onToggle={toggleTask}>
                        Click <code className="font-mono text-xs text-text">File → Save as Google Sheets</code> so <strong>Extensions → Apps Script</strong> appears.
                      </CheckTask>
                    </div>

                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <a
                        href="https://github.com/shreyaass/munshi/raw/main/sheet/ExpenseManager-template.xlsx"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          sound.play('click');
                          setDoneTasks((p) => ({ ...p, 's1-1': true }));
                          if (Capacitor.isNativePlatform()) {
                            e.preventDefault();
                            window.open(
                              'https://github.com/shreyaass/munshi/raw/main/sheet/ExpenseManager-template.xlsx',
                              '_system',
                            );
                          }
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-xs sm:text-sm font-semibold text-on-accent shadow-sm hover:brightness-105 transition-all"
                      >
                        <Download className="h-4 w-4 shrink-0" strokeWidth={2} />
                        <span>Download Template (.xlsx)</span>
                      </a>
                      <span className="font-mono text-[10.5px] text-muted">Tap steps above as you finish</span>
                    </div>

                    <StepFigure stepIndex={0} />
                  </>
                )}

                {/* ==================== STEP 2 ==================== */}
                {index === 1 && (
                  <>
                    <p className="text-xs sm:text-sm text-muted leading-relaxed">
                      Open <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-bg border border-line text-text">Extensions → Apps Script</code> and paste these <strong className="text-text">3 files</strong>, then press <code className="font-mono text-xs">Ctrl+S</code> (<code className="font-mono text-xs">⌘S</code>):
                    </p>

                    <div className="space-y-2.5">
                      {SCRIPT_FILES.map((f) => (
                        <CopyCodeCard key={f.id} file={f} />
                      ))}
                    </div>

                    <StepFigure stepIndex={1} />
                  </>
                )}

                {/* ==================== STEP 3 ==================== */}
                {index === 2 && (
                  <>
                    <div className="space-y-2">
                      <CheckTask id="s3-1" num={1} checked={!!doneTasks['s3-1']} onToggle={toggleTask}>
                        Reload your Google Sheet tab and click <code className="font-mono text-xs text-text">Munshi → 1. Setup / repair sheet</code>.
                      </CheckTask>
                      <CheckTask id="s3-2" num={2} checked={!!doneTasks['s3-2']} onToggle={toggleTask}>
                        Accept Google&apos;s prompt (<em>Advanced → Go to … (unsafe) → Allow</em>) inside your own account.
                      </CheckTask>
                      <CheckTask id="s3-3" num={3} checked={!!doneTasks['s3-3']} onToggle={toggleTask}>
                        Wait for the toast — your 256-bit Access Token is now generated.
                      </CheckTask>
                    </div>

                    <div className="rounded-xl border border-income/35 bg-goal-ok-soft/45 px-3.5 py-3 flex items-start gap-2.5 text-xs">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-income mt-0.5" strokeWidth={2} />
                      <div className="space-y-1">
                        <p className="font-semibold text-text">
                          Why does Google say &ldquo;This app isn&apos;t verified&rdquo;? It&apos;s safe to Allow.
                        </p>
                        <p className="text-muted leading-relaxed">
                          Google shows this default warning on <strong>every personal Apps Script</strong> you paste yourself — there is no external server or developer accessing your account. Because of <code className="font-mono text-text">@OnlyCurrentDoc</code>, it can <strong>only access this single spreadsheet</strong> (nothing else in Drive or Gmail). Tap <strong>Advanced → Go to … → Allow</strong> once to finish setup.
                        </p>
                      </div>
                    </div>

                    <CollapsibleNote title="Note: You still need Step 4's /exec URL before connecting" icon="warning">
                      Setup creates your <strong>Access Token</strong> (always viewable via <code className="font-mono text-text">Munshi → 2. Show connection info</code>). Click <strong>Next</strong> for Step 4 to generate your live <code className="font-mono text-text">/exec</code> Web App URL.
                    </CollapsibleNote>

                    <StepFigure stepIndex={2} />
                  </>
                )}

                {/* ==================== STEP 4 ==================== */}
                {index === 3 && (
                  <>
                    <div className="space-y-2">
                      <CheckTask id="s4-1" num={1} checked={!!doneTasks['s4-1']} onToggle={toggleTask}>
                        In Apps Script, click <code className="font-mono text-xs text-text">Deploy → New deployment</code> → choose <strong>Web app</strong>.
                      </CheckTask>
                      <CheckTask id="s4-2" num={2} checked={!!doneTasks['s4-2']} onToggle={toggleTask}>
                        Set <strong>Execute as: Me</strong> and <strong>Who has access: Anyone</strong>, then tap <strong>Deploy</strong>.
                      </CheckTask>
                      <CheckTask id="s4-3" num={3} checked={!!doneTasks['s4-3']} onToggle={toggleTask}>
                        Copy the URL ending in <code className="font-mono text-xs text-income font-semibold">/exec</code> (not <code className="font-mono text-xs text-expense">/dev</code>).
                      </CheckTask>
                      <CheckTask id="s4-4" num={4} checked={!!doneTasks['s4-4']} onToggle={toggleTask}>
                        Open <code className="font-mono text-xs text-text">Munshi → 2. Show connection info</code> in your sheet to copy your <strong>Access Token</strong>.
                      </CheckTask>
                    </div>

                    <CollapsibleNote title='Why "Who has access: Anyone"? Still 100% private ▾' icon="lock" tone="income">
                      It simply allows your app to reach the URL without Google OAuth app review — every request without your private 256-bit Access Token is blocked immediately.
                    </CollapsibleNote>

                    <StepFigure stepIndex={3} />
                  </>
                )}

                {/* ==================== STEP 5 ==================== */}
                {index === 4 && (
                  <>
                    <p className="text-sm sm:text-base text-muted leading-relaxed">
                      Paste your <code className="font-mono text-xs text-text">/exec</code> Web App URL and Access Token below to verify your sheet and open Munshi:
                    </p>

                    <form onSubmit={handleTestAndConnect} className="space-y-4">
                      <label className="block space-y-1.5">
                        <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                          Web App URL (/exec)
                        </span>
                        <input
                          value={url}
                          onChange={(e) => setUrl(e.target.value)}
                          placeholder="https://script.google.com/macros/s/…/exec"
                          autoCapitalize="off"
                          autoCorrect="off"
                          spellCheck={false}
                          inputMode="url"
                          className="w-full rounded-xl border border-line bg-bg px-3.5 py-3 font-mono text-xs sm:text-[13px] outline-none ring-accent focus:ring-2"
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
                          className="w-full rounded-xl border border-line bg-bg px-3.5 py-3 font-mono text-xs sm:text-[13px] outline-none ring-accent focus:ring-2"
                        />
                      </label>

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

                    <StepFigure stepIndex={4} />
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
              href="https://github.com/shreyaass/munshi/blob/main/sheet/SETUP.md"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline underline-offset-2 hover:brightness-110"
            >
              Sheet Setup Guide ↗
            </a>{' '}
            or view{' '}
            <a
              href="https://github.com/shreyaass/munshi#readme"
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
