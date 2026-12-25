import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import {
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileSpreadsheet,
  Play,
  QrCode,
} from 'lucide-react';
import { buildConnectLinks, renderQrSvg } from '@em/core';
import { useConnectionState } from '../lib/connection';
import { exportCsv, useSyncMeta, useTabRows, useTransactions } from '../lib/repo';
import { useSync } from '../lib/SyncProvider';
import { useTheme, type ThemeMode } from '../lib/theme';
import { useSound } from '../hooks/useSound';
import { sound } from '../lib/sound';
import { db } from '../lib/db';
import { Icon, type IconName } from '../components/Icon';
import { StatementImportSheet } from '../components/StatementImportSheet';
import { useAppUpdate } from '../lib/updater';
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
      className="grid grid-cols-3 gap-1 rounded-[12px] bg-raised p-1"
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
          className={`flex items-center justify-center gap-2 rounded-[10px] py-2 text-xs font-semibold transition ${
            mode === t.value ? 'bg-accent text-on-accent' : 'text-muted'
          }`}
        >
          <Icon name={t.icon} size={16} />
          <span>{t.label}</span>
        </button>
      ))}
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
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-raised p-1">
            {(
              [
                ['live_and_digest', 'Instant + 9 PM digest'],
                ['digest_only', '9 PM digest only'],
              ] as Array<[AutoCaptureMode, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => void updateMode(m)}
                className={`rounded-lg py-1.5 px-2 text-[11px] font-semibold transition ${
                  status.mode === m ? 'bg-accent text-on-accent' : 'text-muted hover:text-text'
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
              <div className="space-y-2 pt-1 text-[11px] text-muted leading-relaxed">
                <p>
                  <strong className="text-text">Instant zero-setup:</strong> Highlight or open any bank SMS / payment screenshot and tap{' '}
                  <strong className="text-text">Share → Munshi</strong>, or tap <strong className="text-text">Paste SMS</strong> on the Add screen.
                </p>
                <p>
                  <strong className="text-text">Automatic background queue:</strong> In <strong className="text-text">Samsung Modes &amp; Routines</strong> or{' '}
                  <strong className="text-text">MacroDroid</strong>, trigger on UPI/bank notifications and open this URI with the notification text:
                </p>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-bg px-2.5 py-1.5 font-mono text-[10.5px] text-text">
                  <span className="truncate">{automationUriTemplate}…</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyAutomationUri()}
                    className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-[10px] font-semibold text-on-accent shrink-0"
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

      {/* Pending / Demo Trigger */}
      <div className="flex flex-wrap gap-2 pt-0.5">
        {pendingItems.length > 0 ? (
          <button
            type="button"
            onClick={() => openCatchUpDeck(pendingItems[0]?.id)}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-accent py-2 text-xs font-semibold text-on-accent transition hover:brightness-105"
          >
            <BellRing className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Review {pendingItems.length} pending detections</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void launchDemoCatchUp()}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-line bg-raised py-2 text-xs font-semibold text-text hover:bg-line transition"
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
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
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
  }

  async function handleDisconnect() {
    if (
      !window.confirm(
        'Disconnect from this sheet? Your data stays in the sheet; the app just forgets the connection.',
      )
    )
      return;
    await db.rows.clear();
    await db.meta.clear();
    disconnect();
    navigate('/tour?step=3', { replace: true });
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

  return (
    <div className="space-y-6">
      {/* Desktop / Tablet Header (md+) */}
      <div className="hidden md:flex items-center justify-between pb-2 pt-1">
        <div>
          <h1 className="font-display text-3xl lg:text-4xl font-medium text-text">Settings</h1>
          <p className="text-xs text-muted mt-1 uppercase tracking-[0.08em] font-medium">
            Appearance, planning and sync
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        {/* Left Column: Appearance, Connection, Data */}
        <div className="space-y-5">
          {/* Appearance */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Appearance</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden p-3.5">
              <ThemeControl />
            </section>
          </div>

          {/* Audio & Haptics */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted font-semibold mb-2">Feedback</p>
            <section className="bg-surface border border-line rounded-[16px] overflow-hidden p-3.5">
              <SoundControl />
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
                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-accent/40 bg-accent/10 py-2.5 text-xs font-semibold text-accent hover:bg-accent/15 transition"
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
                          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-[11px] font-semibold text-on-accent hover:brightness-105 transition"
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
                onClick={() => setImportOpen(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-accent/40 bg-accent/10 py-2.5 text-xs font-semibold text-accent hover:bg-accent/15 transition"
              >
                <FileSpreadsheet className="h-4 w-4" strokeWidth={2} />
                <span>Import bank statement (CSV / XLSX / PDF)</span>
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="w-full rounded-xl border border-line bg-raised py-2.5 text-xs font-semibold text-text hover:bg-line transition"
              >
                Export CSV
              </button>
              <Link
                to="/tour"
                className="block text-center w-full rounded-xl border border-line bg-raised py-2.5 text-xs font-semibold text-text hover:bg-line transition"
              >
                Replay setup guide
              </Link>
              <button
                type="button"
                onClick={handleDisconnect}
                className="w-full rounded-xl border border-expense/50 py-2.5 text-xs font-semibold text-expense hover:bg-expense/10 transition"
              >
                Disconnect
              </button>
            </section>
          </div>
        </div>

        {/* Right Column: Sync */}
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
                  className="bg-accent text-on-accent rounded-xl py-3 w-full font-semibold text-sm transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
                >
                  {busy ? 'Syncing…' : 'Sync now'}
                </button>
              </div>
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
                    onClick={triggerInstall}
                    disabled={installing}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-accent text-on-accent py-2.5 text-xs font-semibold hover:brightness-105 active:scale-[0.99] transition disabled:opacity-60 shadow-sm"
                  >
                    <Icon name={installing ? 'cloud_sync' : 'arrow_forward'} size={15} />
                    <span>{installing ? 'Starting installation…' : 'Install update'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => checkForUpdates(true)}
                    disabled={checking}
                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-line bg-raised py-2.5 text-xs font-semibold text-text hover:bg-line active:scale-[0.99] transition disabled:opacity-60"
                  >
                    <Icon name={checking ? 'sync' : 'replay'} size={15} className={checking ? 'animate-spin' : ''} />
                    <span>{checking ? 'Checking for updates…' : 'Check for updates'}</span>
                  </button>
                )}
              </div>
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
    </div>
  );
}
