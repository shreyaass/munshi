import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import {
  BellRing,
  Bug,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Languages,
  Layers,
  Play,
  QrCode,
  Wallet,
} from 'lucide-react';
import { buildConnectLinks, renderQrSvg } from '@em/core';
import { useConnectionState } from '../lib/connection';
import { exportCsv, setLocalMeta, useMetaValue, useSyncMeta, useTabRows, useTransactions } from '../lib/repo';
import { useSync } from '../lib/SyncProvider';
import { useTheme, type ThemeMode } from '../lib/theme';
import { useAliveUi } from '../lib/aliveUi';
import { useSound } from '../hooks/useSound';
import { sound } from '../lib/sound';
import { db } from '../lib/db';
import { Icon, type IconName } from '../components/Icon';
import { StatementImportSheet } from '../components/StatementImportSheet';
import {
  GITHUB_REPO_URL,
  GitHubMark,
  ReportIssueModal,
} from '../components/ReportIssueModal';
import { useAppUpdate } from '../lib/updater';
import { resolveCatalogNotification } from '../lib/notificationsCatalog';
import {
  AutoCapture,
  loadAutoCaptureStatus,
  openCatchUpDeck,
  seedDemoPendingCaptures,
  useAutoCaptureQueue,
  type AutoCaptureMode,
  type AutoCaptureStatus,
} from '../lib/autoCapture';

const THEMES: { value: ThemeMode; label: string; icon: IconName }[] = [
  { value: 'system', label: 'System', icon: 'computer' },
  { value: 'light', label: 'Light', icon: 'light_mode' },
  { value: 'dark', label: 'Dark', icon: 'dark_mode' },
];

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-baseline px-4 py-3 text-sm border-b border-line last:border-b-0">
      <span className="text-text">{label}</span>
      <span className="font-mono text-muted max-w-[62%] truncate text-right">{value}</span>
    </div>
  );
}

function ThemeControl() {
  const { mode, setMode } = useTheme();
  return (
    <div
      className="glass-tabs grid grid-cols-3 gap-1 rounded-[12px] p-1"
      role="radiogroup"
      aria-label="Theme"
    >
      {THEMES.map((t) => (
        <button
          key={t.value}
          type="button"
          role="radio"
          aria-checked={mode === t.value}
          onClick={() => setMode(t.value)}
          className={`glass-tab flex items-center justify-center gap-2 rounded-[10px] py-2 text-xs font-semibold ${
            mode === t.value ? 'glass-tab-active text-text' : 'border border-transparent text-muted hover:text-text'
          }`}
        >
          <Icon name={t.icon} size={16} />
          <span>{t.label}</span>
        </button>
      ))}
    </div>
  );
}

function AliveUiControl() {
  const [aliveUi, setAliveUi] = useAliveUi();
  return (
    <div className="flex items-center justify-between border-t border-line pt-3.5">
      <div className="flex items-center gap-2.5 pr-3">
        <Layers
          className={`h-[18px] w-[18px] shrink-0 ${aliveUi ? 'text-accent' : 'text-muted'}`}
          strokeWidth={2}
        />
        <div>
          <p className="text-sm font-medium text-text">Glass Buttons &amp; Motion</p>
          <p className="text-[11px] text-muted">
            Clear glass shine, tap ripples &amp; spring animations
          </p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={aliveUi}
        aria-label="Toggle Glass Buttons and Motion"
        onClick={() => {
          const next = !aliveUi;
          setAliveUi(next);
          sound.play('click');
        }}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
          aliveUi ? 'bg-accent' : 'bg-raised border border-line'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
            aliveUi ? 'translate-x-6 bg-on-accent' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

function SalaryCycleControl() {
  const savedAmountPaise = Number(useMetaValue('salary_amount_paise', '0')) || 0;
  const savedDay = useMetaValue('salary_day', '');
  const savedCloseMode = useMetaValue('auto_close_mode', 'ask');
  const [salaryStr, setSalaryStr] = useState(() =>
    savedAmountPaise > 0 ? String(Math.round(savedAmountPaise / 100)) : '',
  );
  const [dayStr, setDayStr] = useState(() => (savedDay === 'last' ? '' : savedDay));
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (savedAmountPaise > 0) {
      setSalaryStr(String(Math.round(savedAmountPaise / 100)));
    }
  }, [savedAmountPaise]);

  useEffect(() => {
    setDayStr(savedDay === 'last' ? '' : savedDay);
  }, [savedDay]);

  function handleSaveSalary() {
    const rupees = parseInt(salaryStr.replace(/\D/g, ''), 10) || 0;
    sound.play('click');
    void setLocalMeta('salary_amount_paise', String(rupees * 100));
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  }

  function handleSaveDay(nextRaw?: string) {
    const cleaned = (nextRaw ?? dayStr).replace(/\D/g, '');
    if (!cleaned) {
      if (savedDay !== 'last' && savedDay !== '') {
        void setLocalMeta('salary_day', '');
      }
      setDayStr('');
      return;
    }
    const clamped = Math.min(31, Math.max(1, parseInt(cleaned, 10) || 1));
    const finalStr = String(clamped);
    setDayStr(finalStr);
    sound.play('click');
    void setLocalMeta('salary_day', finalStr);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  }

  return (
    <div className="space-y-3.5">
      <div className="flex items-start gap-2.5">
        <Wallet className="h-[18px] w-[18px] mt-0.5 text-accent shrink-0" strokeWidth={2} />
        <div>
          <p className="text-sm font-medium text-text">Salary &amp; Payday Cycle</p>
          <p className="text-[11px] text-muted leading-relaxed">
            Munshi reminds you 1 day before payday to close the month &amp; confirms arrival on salary day.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted mb-1">
            Monthly Salary (₹)
          </label>
          <div className="flex items-center gap-1.5 rounded-xl border border-line bg-raised px-3 py-2 focus-within:border-accent">
            <span className="font-mono text-sm text-muted">₹</span>
            <input
              type="text"
              inputMode="numeric"
              value={salaryStr}
              onChange={(e) => setSalaryStr(e.target.value.replace(/\D/g, ''))}
              onBlur={handleSaveSalary}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveSalary();
              }}
              placeholder="e.g. 85000"
              className="money w-full bg-transparent font-mono text-sm font-medium text-text outline-none"
            />
            {savedToast && <Check className="h-3.5 w-3.5 text-income shrink-0" strokeWidth={2.5} />}
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted mb-1">
            Payday of Month (1–31)
          </label>
          <div className="flex items-center gap-1.5 rounded-xl border border-line bg-raised px-2.5 py-1.5 focus-within:border-accent">
            <input
              type="text"
              inputMode="numeric"
              maxLength={2}
              value={savedDay === 'last' ? '' : dayStr}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                setDayStr(digits);
              }}
              onBlur={() => handleSaveDay()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveDay();
              }}
              placeholder={savedDay === 'last' ? 'Last day' : 'Day (1-31)'}
              className="money w-full bg-transparent px-1 py-0.5 font-mono text-sm font-medium text-text placeholder:text-xs placeholder:text-muted outline-none"
            />
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                const next = savedDay === 'last' ? '' : 'last';
                setDayStr('');
                void setLocalMeta('salary_day', next);
              }}
              className={`shrink-0 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition ${
                savedDay === 'last'
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-line bg-surface text-muted hover:text-text'
              }`}
            >
              Last day
            </button>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted mb-1.5">
          Default Close-Month Split
        </label>
        <div className="glass-tabs grid grid-cols-3 gap-1 rounded-xl p-1">
          {(
            [
              ['ask', 'Ask me'],
              ['priority', 'By priority'],
              ['proportional', 'Proportional'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                sound.play('click');
                void setLocalMeta('auto_close_mode', val);
              }}
              className={`glass-tab rounded-lg py-1.5 text-[11px] font-semibold ${
                savedCloseMode === val
                  ? 'glass-tab-active text-text'
                  : 'border border-transparent text-muted hover:text-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function NotificationLanguageControl() {
  const notifLang = useMetaValue('notif_lang', '');
  const activeLang = notifLang || 'en';
  const sampleVars = { spendToday: '₹650', daysLeft: 14 };
  const options: { value: 'en' | 'hinglish' | 'mr'; label: string; sample: string }[] = [
    {
      value: 'en',
      label: 'English',
      sample: `"${resolveCatalogNotification('spend-today', 'en', sampleVars)?.title ?? '☕ You can spend ₹650 today!'}"`,
    },
    {
      value: 'hinglish',
      label: 'Hinglish',
      sample: `"${resolveCatalogNotification('spend-today', 'hinglish', sampleVars)?.title ?? '😎 Aaj ka safe budget ₹650 hai.'}"`,
    },
    {
      value: 'mr',
      label: 'मराठी',
      sample: `"${resolveCatalogNotification('spend-today', 'mr', sampleVars)?.title ?? '☀️ सुप्रभात! आजची सुरक्षित मर्यादा ₹650 आहे.'}"`,
    },
  ];
  const currentSample = options.find((o) => o.value === activeLang)?.sample ?? options[0].sample;

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2.5">
        <Languages className="h-[18px] w-[18px] mt-0.5 text-accent shrink-0" strokeWidth={2} />
        <div>
          <p className="text-sm font-medium text-text">Alert Language &amp; Vibe</p>
          <p className="text-[11px] text-muted">Simple &amp; playful reminders in your preferred language</p>
        </div>
      </div>

      <div className="glass-tabs grid grid-cols-3 gap-1 rounded-xl p-1">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => {
              sound.play('click');
              void setLocalMeta('notif_lang', opt.value);
            }}
            className={`glass-tab rounded-lg py-1.5 px-1 text-[11px] font-semibold truncate ${
              notifLang === opt.value || (!notifLang && opt.value === 'en')
                ? 'glass-tab-active text-text'
                : 'border border-transparent text-muted hover:text-text'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <p className="rounded-xl border border-line bg-raised/60 px-3 py-2 text-[11px] italic text-muted">
        Preview: <span className="text-text">{currentSample}</span>
      </p>
    </div>
  );
}

function SoundControl() {
  const { soundEnabled, setSoundEnabled, play } = useSound();
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <Icon
          name={soundEnabled ? 'volume_up' : 'volume_off'}
          size={18}
          className={soundEnabled ? 'text-accent' : 'text-muted'}
        />
        <div>
          <p className="text-sm font-medium text-text">Sound & Haptics</p>
          <p className="text-[11px] text-muted">Tactile audio and vibration feedback</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={soundEnabled}
        onClick={() => {
          const next = !soundEnabled;
          setSoundEnabled(next);
          if (next) play('click');
        }}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
          soundEnabled ? 'bg-accent' : 'bg-raised border border-line'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
            soundEnabled ? 'translate-x-6 bg-on-accent' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

function AutoCaptureControl() {
  const isNative = Capacitor.isNativePlatform();
  const accounts = useTabRows('Accounts');
  const categories = useTabRows('Categories');
  const transactions = useTransactions();
  const { items: pendingItems, refresh: refreshQueue } = useAutoCaptureQueue(
    accounts,
    categories,
    transactions,
  );

  const [status, setStatus] = useState<AutoCaptureStatus | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);

  const automationUriTemplate = 'munshi://log?queue=1&text=';

  async function handleCopyAutomationUri() {
    sound.play('click');
    try {
      await navigator.clipboard.writeText(automationUriTemplate);
      setCopiedUri(true);
      window.setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      // Fallback ignored cleanly if clipboard blocked
    }
  }

  async function refreshStatus() {
    const next = await loadAutoCaptureStatus();
    setStatus(next);
  }

  useEffect(() => {
    void refreshStatus();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshStatus();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  async function toggleEnabled() {
    if (!status) return;
    const nextEnabled = !status.enabled;
    if (nextEnabled && isNative) {
      await AutoCapture.requestPostNotificationsPermission().catch(() => {});
    }
    const next = await AutoCapture.setPreferences({
      enabled: nextEnabled,
      mode: status.mode,
      digestHour: status.digestHour,
      digestMinute: status.digestMinute,
    });
    setStatus(next);
    if (nextEnabled) {
      setGuideOpen(true);
    }
  }

  async function updateMode(mode: AutoCaptureMode) {
    if (!status) return;
    const next = await AutoCapture.setPreferences({
      enabled: status.enabled,
      mode,
      digestHour: status.digestHour,
      digestMinute: status.digestMinute,
    });
    setStatus(next);
  }

  async function launchDemoCatchUp() {
    await seedDemoPendingCaptures(accounts ?? [], categories ?? []);
    refreshQueue();
    openCatchUpDeck();
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <BellRing className={`h-4 w-4 mt-0.5 shrink-0 ${status?.enabled ? 'text-accent' : 'text-muted'}`} strokeWidth={2} />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-medium text-text">Catch-Up Queue &amp; Automation</p>
              <span className="rounded-full bg-goal-ok-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-goal-ok">
                Play-Protect Safe
              </span>
            </div>
            <p className="text-[11px] text-muted leading-relaxed">
              {isNative
                ? 'Queues payment texts via Share → Munshi or Samsung Routines / MacroDroid (munshi://log) with 9 PM digest.'
                : 'Works natively on Android via Share or Routines. Test the Catch-Up review deck right here on Web below.'}
            </p>
          </div>
        </div>

        {isNative && status && (
          <button
            type="button"
            role="switch"
            aria-checked={status.enabled}
            onClick={() => void toggleEnabled()}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              status.enabled ? 'bg-accent' : 'bg-raised border border-line'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
                status.enabled ? 'translate-x-6 bg-on-accent' : 'translate-x-1'
              }`}
            />
          </button>
        )}
      </div>

      {isNative && status?.enabled && (
        <div className="space-y-2.5 border-t border-line pt-3">
          {/* Automation Status Badges */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-goal-ok-soft px-2.5 py-0.5 font-medium text-goal-ok">
              <CheckCircle2 className="h-3 w-3" strokeWidth={2.2} />
              <span>Automation deep link ready</span>
            </span>

            {!status.notificationsGranted && (
              <button
                type="button"
                onClick={() => void AutoCapture.requestPostNotificationsPermission().then(() => refreshStatus())}
                className="rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 font-semibold text-accent"
              >
                Allow alerts
              </button>
            )}
          </div>

          {/* Alert Mode Selector */}
          <div className="glass-tabs grid grid-cols-2 gap-1.5 rounded-xl p-1">
            {(
              [
                ['live_and_digest', 'Instant + 9 PM digest'],
                ['digest_only', '9 PM digest only'],
              ] as Array<[AutoCaptureMode, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => { sound.play('click'); void updateMode(m); }}
                className={`glass-tab rounded-lg py-1.5 px-2 text-[11px] font-semibold ${
                  status.mode === m ? 'glass-tab-active text-text' : 'border border-transparent text-muted hover:text-text'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Play-Protect-Safe Automation Setup Guide (Samsung Routines / MacroDroid / Share) */}
          <div className="rounded-xl border border-line bg-raised/70 p-2.5 space-y-2">
            <button
              type="button"
              onClick={() => setGuideOpen((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-text"
            >
              <span>How to auto-log SMS via Routines or MacroDroid</span>
              <ChevronDown
                className={`h-4 w-4 text-muted transition-transform ${guideOpen ? 'rotate-180' : ''}`}
                strokeWidth={2}
              />
            </button>

            {guideOpen && (
              <div className="space-y-2.5 pt-1 text-[11px] text-muted leading-relaxed">
                <p>
                  <strong className="text-text">Instant zero-setup:</strong> Highlight or open any bank SMS / payment screenshot and tap{' '}
                  <strong className="text-text">Share → Munshi</strong>, or tap <strong className="text-text">Paste SMS</strong> on the Add screen.
                </p>
                <p>
                  <strong className="text-text">Automatic background queue:</strong> In <strong className="text-text">Samsung Modes &amp; Routines</strong> or{' '}
                  <strong className="text-text">MacroDroid</strong>, trigger on UPI/bank notifications and open this URI:
                </p>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-bg px-2.5 py-1.5 font-mono text-[10.5px] text-text">
                  <span className="truncate">{automationUriTemplate}…</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyAutomationUri()}
                    className="glass-fab inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold shrink-0"
                  >
                    {copiedUri ? <Check className="h-3 w-3" strokeWidth={2.5} /> : <Copy className="h-3 w-3" strokeWidth={2} />}
                    <span>{copiedUri ? 'Copied' : 'Copy URI'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Visual & GitHub Setup Guide Links (always visible on Web & Android — open in new tab) */}
      <div className="flex flex-wrap gap-2">
        <a
          href="#/landing?guide=automation"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => sound.play('click')}
          className="glass-control inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold text-accent"
        >
          <span>Visual setup guide</span>
          <span>↗</span>
        </a>
        <a
          href="https://github.com/shreyaass/munshi/blob/main/docs/ANDROID_AUTO_CAPTURE.md"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => sound.play('click')}
          className="glass-control inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold text-text"
        >
          <span>GitHub guide (with diagrams)</span>
          <span>↗</span>
        </a>
      </div>

      {/* Pending / Demo Trigger */}
      <div className="flex flex-wrap gap-2 pt-0.5">
        {pendingItems.length > 0 ? (
          <button
            type="button"
            onClick={() => openCatchUpDeck(pendingItems[0]?.id)}
            className="glass-fab w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition active:scale-[0.99]"
          >
            <BellRing className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Review {pendingItems.length} pending detections</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void launchDemoCatchUp()}
            className="glass-control w-full flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold text-text transition"
          >
            <Play className="h-3.5 w-3.5 text-accent" strokeWidth={2} />
            <span>Preview Catch-Up Deck (Demo)</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function Settings() {
  const { conn, disconnect } = useConnectionState();
  const { status, syncNow, pending } = useSync();
  const { lastSync, conflicts } = useSyncMeta();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const id = location.hash.replace('#', '');
    if (id === 'salary' || id === 'notifications') {
      const el = document.getElementById(id);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [location.hash]);
  const [importOpen, setImportOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [showPairQr, setShowPairQr] = useState(false);
  const [pairCopied, setPairCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const pairLinks = conn ? buildConnectLinks(conn.url, conn.token) : null;
  const pairQrDataUri = pairLinks
    ? `data:image/svg+xml;utf8,${encodeURIComponent(renderQrSvg(pairLinks.webUrl, 152))}`
    : null;
  const {
    currentVersion,
    updateInfo,
    hasUpdate,
    checking,
    installing,
    error: updateError,
    statusMessage,
    checkForUpdates,
    triggerInstall,
  } = useAppUpdate();

  const shortUrl = conn ? conn.url.replace(/^https:\/\/script\.google\.com\/macros\/s\//, '…/') : '—';

  async function handleSync() {
    setBusy(true);
    try {
      const result = await syncNow();
      if (result.ok) {
        sound.play('sync');
      }
      setMessage(
        result.ok
          ? `Synced · pushed ${result.pushed}, pulled ${result.pulled}`
          : (result.error ?? 'Sync failed'),
      );
    } finally {
      setBusy(false);
      window.setTimeout(() => setMessage(null), 3500);
    }
  }

  async function handleExport() {
    try {
      const csv = await exportCsv();
      if (!csv) {
        setMessage('Nothing to export yet');
        window.setTimeout(() => setMessage(null), 2500);
        return;
      }
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expenses-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      sound.play('click');
      setMessage('CSV exported');
      window.setTimeout(() => setMessage(null), 2500);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not export CSV');
      window.setTimeout(() => setMessage(null), 3500);
    }
  }

  async function handleDisconnect() {
    if (
      !window.confirm(
        'Disconnect from this sheet? Your data stays in the sheet; the app just forgets the connection.',
      )
    )
      return;
    try {
      await db.rows.clear();
      await db.meta.clear();
      disconnect();
      navigate('/tour?step=3', { replace: true });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not reset local cache');
      window.setTimeout(() => setMessage(null), 3500);
    }
  }

  async function handleCopyPairLink() {
    if (!pairLinks) return;
    sound.play('click');
    try {
      await navigator.clipboard.writeText(pairLinks.pairCode);
      setPairCopied(true);
      window.setTimeout(() => setPairCopied(false), 1800);
    } catch {
      setMessage('Could not copy automatically — scan the QR code instead.');
    }
  }

  function openGitHubRepo() {
    sound.play('click');
    if (Capacitor.isNativePlatform()) {
      void AutoCapture.openInChrome({ url: GITHUB_REPO_URL }).catch(() => {
        window.open(GITHUB_REPO_URL, '_blank', 'noopener,noreferrer');
      });
    } else {
      window.open(GITHUB_REPO_URL, '_blank', 'noopener,noreferrer');
    }
  }

  return (
    <div className="space-y-6">
      {/* Up-front Quick Support & GitHub Bar (Mobile < md) */}
      <div className="grid grid-cols-2 gap-2 md:hidden">
        <button
          type="button"
          onClick={openGitHubRepo}
          className="glass-control flex items-center justify-center gap-2 rounded-xl border py-2.5 px-3 text-xs font-semibold text-text"
        >
          <GitHubMark className="h-4 w-4 text-accent" />
          <span>GitHub</span>
          <ExternalLink className="h-3 w-3 text-muted" />
        </button>
        <button
          type="button"
          onClick={() => {
            sound.play('click');
            setIssueOpen(true);
          }}
          className="glass-control flex items-center justify-center gap-2 rounded-xl border !border-accent/40 !bg-accent/10 py-2.5 px-3 text-xs font-semibold text-accent"
        >
          <Bug className="h-4 w-4" strokeWidth={2} />
          <span>Report issue / feedback</span>
        </button>
      </div>

      {/* Desktop / Tablet Header (md+) with Up-Front GitHub & Report Issue Buttons */}
      <div className="hidden md:flex items-center justify-between gap-4 pb-2 pt-1">
        <div>
          <h1 className="font-display text-3xl lg:text-4xl font-medium text-text">Settings</h1>
          <p className="text-xs text-muted mt-1 uppercase tracking-[0.08em] font-medium">
            Appearance, planning and sync
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openGitHubRepo}
            className="glass-control inline-flex items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold text-text"
          >
            <GitHubMark className="h-4 w-4 text-accent" />
            <span>GitHub</span>
            <ExternalLink className="h-3.5 w-3.5 text-muted" />
          </button>
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              setIssueOpen(true);
            }}
            className="glass-control inline-flex items-center gap-2 whitespace-nowrap rounded-xl border !border-accent/40 !bg-accent/10 px-3.5 py-2 text-xs font-semibold text-accent"
          >
            <Bug className="h-4 w-4" strokeWidth={2} />
            <span>Report issue / feedback</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        {/* Left Column: Appearance, Connection, Data */}
        <div className="space-y-5">
          {/* Appearance */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Appearance</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden p-3.5 space-y-3.5">
              <ThemeControl />
              <AliveUiControl />
            </section>
          </div>

          {/* Salary & Monthly Payday Cycle */}
          <div id="salary">
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Salary &amp; Payday</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden p-3.5">
              <SalaryCycleControl />
            </section>
          </div>

          {/* Notification Language & Vibe */}
          <div id="notifications">
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Notifications</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden p-3.5">
              <NotificationLanguageControl />
            </section>
          </div>

          {/* Audio & Haptics */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Feedback</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden p-3.5">
              <SoundControl />
            </section>
          </div>

          {/* App Updates */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Updates</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-text flex items-center gap-2">
                    <span>Munshi App</span>
                    {hasUpdate ? (
                      <span className="text-[10px] font-mono uppercase tracking-wider bg-accent/20 text-accent font-bold px-2 py-0.5 rounded-full">
                        Update available
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono uppercase tracking-wider bg-income/15 text-income font-bold px-2 py-0.5 rounded-full">
                        Up to date
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    Installed: <span className="font-mono text-text">{currentVersion}</span>
                    {updateInfo?.tagName && (
                      <> · Latest: <span className="font-mono text-text">{updateInfo.tagName}</span></>
                    )}
                  </p>
                </div>
              </div>

              {hasUpdate && updateInfo && (
                <div className="rounded-xl bg-raised border border-line p-3 text-xs space-y-1">
                  <p className="font-semibold text-text">{updateInfo.name}</p>
                  {updateInfo.notes && (
                    <p className="text-muted leading-relaxed line-clamp-3 whitespace-pre-line text-[11px]">
                      {updateInfo.notes}
                    </p>
                  )}
                </div>
              )}

              {statusMessage && (
                <p className="text-xs text-muted flex items-center gap-1.5">
                  <Icon name="info" size={14} className="text-accent shrink-0" />
                  <span>{statusMessage}</span>
                </p>
              )}

              {updateError && (
                <p className="text-xs text-expense flex items-center gap-1.5">
                  <Icon name="warning" size={14} className="shrink-0" />
                  <span>{updateError}</span>
                </p>
              )}

              <div className="pt-1">
                {hasUpdate ? (
                  <button
                    type="button"
                    onClick={() => { sound.play('click'); void triggerInstall(); }}
                    disabled={installing}
                    className="glass-fab w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold active:scale-[0.99] transition disabled:opacity-60 shadow-sm"
                  >
                    <Icon name={installing ? 'cloud_sync' : 'arrow_forward'} size={15} />
                    <span>{installing ? 'Starting installation…' : 'Install update'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => { sound.play('click'); void checkForUpdates(true); }}
                    disabled={checking}
                    className="glass-control w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-text active:scale-[0.99] transition disabled:opacity-60"
                  >
                    <Icon name={checking ? 'sync' : 'replay'} size={15} className={checking ? 'animate-spin' : ''} />
                    <span>{checking ? 'Checking for updates…' : 'Check for updates'}</span>
                  </button>
                )}
              </div>
            </section>
          </div>
        </div>

        {/* Right Column: Sync, Automation, Connection, Data */}
        <div className="space-y-5">
          {/* Sync */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Sync</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden">
              <Row
                label="Status"
                value={
                  status === 'syncing'
                    ? 'Syncing…'
                    : status === 'error'
                      ? 'Failed'
                      : status === 'offline'
                        ? 'Offline'
                        : 'Idle'
                }
              />
              <Row label="Pending writes" value={String(pending)} />
              <Row label="Conflicts resolved" value={String(conflicts)} />
              <Row label="Last sync" value={lastSync ? new Date(lastSync).toLocaleTimeString() : 'Never'} />
              <div className="p-3.5">
                <button
                  type="button"
                  onClick={handleSync}
                  disabled={busy}
                  className="glass-fab rounded-xl py-3 w-full font-semibold text-sm transition active:scale-[0.99] disabled:opacity-60"
                >
                  {busy ? 'Syncing…' : 'Sync now'}
                </button>
              </div>
            </section>
          </div>

          {/* Opt-in Auto-Detect Notifications */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Automation</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden p-3.5">
              <AutoCaptureControl />
            </section>
          </div>

          {/* Connection */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Connection</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden">
              <Row label="Web App URL" value={shortUrl} />
              <Row label="Token" value={conn ? `${'•'.repeat(12)}${conn.token.slice(-4)}` : '—'} />
              <Row label="Connected" value={conn ? new Date(conn.connectedAt).toLocaleDateString() : '—'} />
              {pairLinks && pairQrDataUri && (
                <div className="border-t border-line p-3.5 space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('click');
                      setShowPairQr((v) => !v);
                    }}
                    className="glass-control w-full flex items-center justify-center gap-2 rounded-xl !border-accent/40 !bg-accent/10 py-2.5 text-xs font-semibold text-accent transition"
                  >
                    <QrCode className="h-4 w-4" strokeWidth={2} />
                    <span>{showPairQr ? 'Hide device pairing QR' : 'Pair another device (QR & 1-Tap Link)'}</span>
                  </button>
                  {showPairQr && (
                    <div className="flex flex-col sm:flex-row items-center gap-3 rounded-xl border border-line bg-raised p-3">
                      <div className="rounded-lg bg-white p-1.5 shrink-0 border border-line">
                        <img
                          src={pairQrDataUri}
                          alt="Munshi pairing QR code"
                          width={152}
                          height={152}
                          className="block rounded"
                        />
                      </div>
                      <div className="space-y-2 text-xs min-w-0 flex-1">
                        <p className="font-semibold text-text">Scan with another phone to connect</p>
                        <p className="text-[11px] text-muted leading-relaxed">
                          Opens Munshi Web or APK already paired to this Google Sheet. Treat this QR &amp; link like a password.
                        </p>
                        <button
                          type="button"
                          onClick={handleCopyPairLink}
                          className="glass-fab inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition"
                        >
                          {pairCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{pairCopied ? 'Copied Connect Link' : 'Copy 1-Line Connect Link'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Data */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Data</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden p-3.5 space-y-2">
              <button
                type="button"
                onClick={() => { sound.play('click'); setImportOpen(true); }}
                className="glass-control w-full flex items-center justify-center gap-2 rounded-xl !border-accent/40 !bg-accent/10 py-2.5 text-xs font-semibold text-accent transition"
              >
                <FileSpreadsheet className="h-4 w-4" strokeWidth={2} />
                <span>Import bank statement (CSV / XLSX / PDF)</span>
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="glass-control w-full rounded-xl py-2.5 text-xs font-semibold text-text transition"
              >
                Export CSV
              </button>
              <Link
                to="/tour"
                onClick={() => sound.play('click')}
                className="glass-control block text-center w-full rounded-xl py-2.5 text-xs font-semibold text-text transition"
              >
                Replay setup guide
              </Link>
              <button
                type="button"
                onClick={handleDisconnect}
                className="glass-control w-full rounded-xl !border-expense/50 py-2.5 text-xs font-semibold text-expense hover:!bg-expense/10 transition"
              >
                Disconnect
              </button>
            </section>
          </div>

          {message && (
            <p className="rounded-xl bg-raised border border-line px-4 py-3 text-xs text-text">{message}</p>
          )}

          <p className="pt-2 text-center text-[10px] leading-relaxed text-muted">
            Munshi {currentVersion} · schema v2
            <br />
            Your entries live in your Google Sheet. This app holds only a local cache.
          </p>
        </div>
      </div>

      <StatementImportSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(count, accountName) => {
          setMessage(`Imported ${count} ${count === 1 ? 'entry' : 'entries'} into ${accountName}`);
          window.setTimeout(() => setMessage(null), 4000);
        }}
      />

      <ReportIssueModal open={issueOpen} onClose={() => setIssueOpen(false)} />
    </div>
  );
}
