import { useEffect, useMemo, useRef, useState, type ClipboardEvent } from 'react';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  ImagePlus,
  Loader2,
  Send,
  Trash2,
} from 'lucide-react';
import { AutoCapture } from '../lib/autoCapture';
import { sound } from '../lib/sound';
import { useTheme } from '../lib/theme';
import { useSync } from '../lib/SyncProvider';
import { useAppUpdate } from '../lib/updater';
import { Icon } from './Icon';

export const GITHUB_REPO_URL = 'https://github.com/shreyaass/munshi';
export const GITHUB_NEW_ISSUE_URL = `${GITHUB_REPO_URL}/issues/new`;
export const ISSUE_RELAY_URL = 'https://munshi-issue-relay.shreyaas.workers.dev/report';

const COOLDOWN_UNTIL_KEY = 'munshi.issue_cooldown_until';
const COOLDOWN_MSG_KEY = 'munshi.issue_cooldown_msg';
const DEVICE_ID_KEY = 'munshi.issue_device_id';

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const id = typeof crypto?.randomUUID === 'function' ? crypto.randomUUID() : `dev-${Date.now()}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return '';
  }
}

function readStoredCooldown(): { untilMs: number; message: string } | null {
  try {
    const raw = localStorage.getItem(COOLDOWN_UNTIL_KEY);
    if (!raw) return null;
    const untilMs = Number(raw);
    if (!Number.isFinite(untilMs) || untilMs <= Date.now()) {
      localStorage.removeItem(COOLDOWN_UNTIL_KEY);
      localStorage.removeItem(COOLDOWN_MSG_KEY);
      return null;
    }
    return {
      untilMs,
      message: localStorage.getItem(COOLDOWN_MSG_KEY) || 'Free daily issue limit reached.',
    };
  } catch {
    return null;
  }
}

function saveCooldown(untilMs: number, message: string) {
  try {
    localStorage.setItem(COOLDOWN_UNTIL_KEY, String(untilMs));
    localStorage.setItem(COOLDOWN_MSG_KEY, message);
  } catch {
    // Ignore storage failures in private browsing
  }
}

function formatCooldownTarget(untilMs: number): { clock: string; remaining: string } {
  const diffMin = Math.max(1, Math.ceil((untilMs - Date.now()) / 60_000));
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  const remaining = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  const clock = new Date(untilMs).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  return { clock, remaining };
}

type IssueKind = 'bug' | 'ui' | 'feature' | 'android';

interface IssueKindOption {
  id: IssueKind;
  label: string;
  ghLabel: string;
  labels: string[];
  placeholder: string;
}

const ISSUE_KINDS: IssueKindOption[] = [
  {
    id: 'bug',
    label: 'Bug',
    ghLabel: 'bug',
    labels: ['bug'],
    placeholder: 'e.g. Monthly limit value resets after closing popup',
  },
  {
    id: 'ui',
    label: 'UI Glitch',
    ghLabel: 'bug,ui',
    labels: ['bug', 'ui'],
    placeholder: 'e.g. Text overlapping in Goals card on small screen',
  },
  {
    id: 'feature',
    label: 'Feature Idea',
    ghLabel: 'enhancement',
    labels: ['enhancement'],
    placeholder: 'e.g. Export filtered category CSV from History',
  },
  {
    id: 'android',
    label: 'Android / Sync',
    ghLabel: 'android,bug',
    labels: ['android', 'bug'],
    placeholder: 'e.g. Share sheet SMS parse skipped decimal',
  },
];

interface AttachedShot {
  id: string;
  name: string;
  previewUrl: string;
  file: File;
}

function openExternalUrl(url: string) {
  if (Capacitor.isNativePlatform()) {
    void AutoCapture.openInChrome({ url }).catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

/** Downscales & compresses any screenshot under ~650 KB cleanly for edge relay upload. */
async function compressShotForRelay(
  previewUrl: string,
  mimeHint: string,
): Promise<{ mimeType: string; base64: string }> {
  const img = new Image();
  img.src = previewUrl;
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error('Image load error'));
  });

  const maxSide = 1400;
  const srcW = img.naturalWidth || 1;
  const srcH = img.naturalHeight || 1;
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(img, 0, 0, w, h);

  const mimeType = mimeHint === 'image/webp' ? 'image/webp' : 'image/jpeg';
  const dataUrl = canvas.toDataURL(mimeType, 0.84);
  return {
    mimeType,
    base64: dataUrl.split(',')[1] ?? '',
  };
}

/** Custom official GitHub mark styled with theme currentColor (no external asset needed). */
export function GitHubMark({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.65 3.01 8.59 7.19 9.98.53.1.72-.23.72-.51v-1.8c-2.93.64-3.54-1.41-3.54-1.41-.48-1.22-1.17-1.54-1.17-1.54-.95-.65.07-.64.07-.64 1.06.07 1.61 1.09 1.61 1.09.94 1.61 2.47 1.15 3.07.88.09-.68.37-1.15.67-1.41-2.34-.27-4.8-1.17-4.8-5.2 0-1.15.41-2.09 1.09-2.83-.11-.27-.47-1.35.1-2.8 0 0 .89-.28 2.91 1.08a10.1 10.1 0 0 1 5.3 0c2.02-1.36 2.91-1.08 2.91-1.08.57 1.45.21 2.53.1 2.8.68.74 1.09 1.68 1.09 2.83 0 4.04-2.46 4.93-4.81 5.19.38.33.72.97.72 1.96v2.9c0 .28.19.62.73.51A10.51 10.51 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z" />
    </svg>
  );
}

interface ReportIssueModalProps {
  open: boolean;
  onClose: () => void;
}

type RelayPopup =
  | { kind: 'success'; title: string; subtitle: string; url?: string; issueNumber?: number }
  | { kind: 'error'; title: string; subtitle: string };

function isAllowedScreenshot(file: File): boolean {
  if (file.type === 'image/png' || file.type === 'image/jpeg' || file.type === 'image/webp') {
    return true;
  }
  return !file.type && /\.(png|jpe?g|webp)$/i.test(file.name);
}

function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(file.name);
}

/**
 * Guided, lightweight Issue Reporter for Web, PWA, and Android APK.
 * Submits directly to GitHub Issues via Munshi's Cloudflare Worker relay
 * (zero GitHub account needed) with optional screenshot uploads.
 */
export function ReportIssueModal({ open, onClose }: ReportIssueModalProps) {
  const { resolved } = useTheme();
  const { status } = useSync();
  const { currentVersion } = useAppUpdate();

  const [kind, setKind] = useState<IssueKind>('bug');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [shots, setShots] = useState<AttachedShot[]>([]);
  const [shotError, setShotError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [popup, setPopup] = useState<RelayPopup | null>(null);
  const [cooldown, setCooldown] = useState<{ untilMs: number; message: string } | null>(() =>
    readStoredCooldown(),
  );
  const [, setClockTick] = useState(0);
  const [createdIssue, setCreatedIssue] = useState<{ number: number; url: string; shotCount: number } | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const shotsRef = useRef<AttachedShot[]>([]);
  shotsRef.current = shots;
  const popupTimerRef = useRef<number | null>(null);
  const autoCloseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      for (const s of shotsRef.current) URL.revokeObjectURL(s.previewUrl);
      if (popupTimerRef.current) window.clearTimeout(popupTimerRef.current);
      if (autoCloseTimerRef.current) window.clearTimeout(autoCloseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      if (autoCloseTimerRef.current) {
        window.clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }
      return;
    }
    setCooldown(readStoredCooldown());
    const id = window.setInterval(() => {
      const current = readStoredCooldown();
      setCooldown(current);
      setClockTick((t) => t + 1);
    }, 30_000);
    return () => window.clearInterval(id);
  }, [open]);

  function showPopup(next: RelayPopup, durationMs = 5000) {
    setPopup(next);
    if (popupTimerRef.current) window.clearTimeout(popupTimerRef.current);
    popupTimerRef.current = window.setTimeout(() => setPopup(null), durationMs);
  }

  const kindMeta = ISSUE_KINDS.find((k) => k.id === kind) ?? ISSUE_KINDS[0];
  const platformLabel = Capacitor.isNativePlatform()
    ? `Android APK (${Capacitor.getPlatform()})`
    : typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches
      ? 'PWA Standalone'
      : 'Web Browser';

  const envLine = useMemo(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 0;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 0;
    return `Munshi ${currentVersion} · ${platformLabel} · ${resolved} · ${vw}×${vh} · Sync: ${status}`;
  }, [currentVersion, platformLabel, resolved, status]);

  const markdownBody = useMemo(() => {
    const lines: string[] = [
      '### Details',
      details.trim() || '_No extra description provided._',
      '',
      '### Environment',
      `- **Category:** ${kindMeta.label}`,
      `- **Client:** ${envLine}`,
    ];
    if (shots.length > 0) {
      lines.push(
        '',
        '### Screenshots',
        `<!-- Attached locally (${shots.length} image${shots.length > 1 ? 's' : ''}): paste (Ctrl+V) or drop below before submitting -->`,
      );
    }
    return lines.join('\n');
  }, [details, kindMeta.label, envLine, shots.length]);

  function appendFiles(fileList: FileList | File[]) {
    const all = Array.from(fileList);
    if (all.length === 0) return;

    const valid = all.filter(isAllowedScreenshot);
    const rejected = all.filter((f) => !isAllowedScreenshot(f));
    const hasVideo = rejected.some(isVideoFile);

    let nextError: string | null = null;
    if (rejected.length > 0) {
      nextError = hasVideo
        ? 'Videos are not allowed — screenshots only (PNG, JPEG, or WebP).'
        : 'Unsupported file — only PNG, JPEG, or WebP images are allowed.';
    } else if (shots.length >= 4) {
      nextError = 'Max 4 screenshots per report.';
    } else if (shots.length + valid.length > 4) {
      nextError = 'Only 4 screenshots allowed — extra images were skipped.';
    }

    setShotError(nextError);
    if (valid.length === 0 || shots.length >= 4) return;

    sound.play('click');
    setShots((prev) => {
      const next = [...prev];
      for (const file of valid) {
        if (next.length >= 4) break;
        next.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name || `screenshot-${next.length + 1}.png`,
          previewUrl: URL.createObjectURL(file),
          file,
        });
      }
      return next;
    });
  }

  function removeShot(id: string) {
    sound.play('click');
    setShotError(null);
    setShots((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((s) => s.id !== id);
    });
  }

  function handlePaste(e: ClipboardEvent<HTMLDivElement>) {
    const items = e.clipboardData?.files;
    if (items && items.length > 0) {
      appendFiles(items);
    }
  }

  function resetForm() {
    for (const s of shotsRef.current) URL.revokeObjectURL(s.previewUrl);
    setTitle('');
    setDetails('');
    setShots([]);
    setShotError(null);
    setSubmitError(null);
    setCreatedIssue(null);
  }

  function closeModalCleanly() {
    if (autoCloseTimerRef.current) {
      window.clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
    if (createdIssue) {
      resetForm();
    }
    onClose();
  }

  async function handleCopyMarkdown() {
    sound.play('click');
    try {
      const full = `# [${kindMeta.label}] ${title.trim() || 'Issue report'}\n\n${markdownBody}`;
      await navigator.clipboard.writeText(full);
      setCopiedMd(true);
      window.setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  function handleOpenOnGitHub() {
    if (!title.trim()) return;
    sound.play('click');
    const url = new URL(GITHUB_NEW_ISSUE_URL);
    url.searchParams.set('title', `[${kindMeta.label}] ${title.trim()}`);
    url.searchParams.set('body', markdownBody);
    url.searchParams.set('labels', kindMeta.ghLabel);
    openExternalUrl(url.toString());
  }

  async function handleSubmitRelay() {
    if (!title.trim() || submitting) return;
    const activeCooldown = readStoredCooldown();
    if (activeCooldown) {
      setCooldown(activeCooldown);
      const t = formatCooldownTarget(activeCooldown.untilMs);
      showPopup({
        kind: 'error',
        title: `Free relay paused until ${t.clock}`,
        subtitle: activeCooldown.message,
      });
      return;
    }

    sound.play('click');
    setSubmitting(true);
    setSubmitError(null);

    try {
      const compressedShots = await Promise.all(
        shots.map((s) => compressShotForRelay(s.previewUrl, s.file.type)),
      );

      const res = await fetch(ISSUE_RELAY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          details: details.trim(),
          kindLabel: kindMeta.label,
          labels: kindMeta.labels,
          envLine,
          deviceId: getOrCreateDeviceId(),
          screenshots: compressedShots,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        issueNumber?: number;
        issueUrl?: string;
        shotCount?: number;
        retryAtIso?: string;
        resetInSeconds?: number;
        error?: string;
      };

      if (res.status === 429 || payload.retryAtIso) {
        const untilMs = payload.retryAtIso
          ? new Date(payload.retryAtIso).getTime()
          : Date.now() + (payload.resetInSeconds ?? 3600) * 1000;
        const msg = payload.error || 'Free relay quota reached. Pausing automatically until reset.';
        saveCooldown(untilMs, msg);
        setCooldown({ untilMs, message: msg });
        showPopup({
          kind: 'error',
          title: 'Submission limit reached',
          subtitle: msg,
        });
        return;
      }

      if (!res.ok || !payload.ok || !payload.issueUrl) {
        const errMsg =
          payload.error || 'Could not submit right now. You can use GitHub below instead.';
        setSubmitError(errMsg);
        showPopup({
          kind: 'error',
          title: 'Issue could not be sent',
          subtitle: errMsg,
        });
        return;
      }

      sound.play('click');
      const issueNum = payload.issueNumber ?? 0;
      const shotCount = payload.shotCount ?? 0;
      setCreatedIssue({
        number: issueNum,
        url: payload.issueUrl,
        shotCount,
      });
      showPopup(
        {
          kind: 'success',
          title: `Issue #${issueNum} submitted`,
          subtitle:
            shotCount > 0
              ? `Posted to GitHub with ${shotCount} screenshot${shotCount > 1 ? 's' : ''}.`
              : 'Posted straight to shreyaass/munshi.',
          url: payload.issueUrl,
          issueNumber: issueNum,
        },
        5500,
      );
      if (autoCloseTimerRef.current) window.clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = window.setTimeout(() => {
        autoCloseTimerRef.current = null;
        resetForm();
        onClose();
      }, 1250);
    } catch {
      const netMsg = 'Network unavailable. Check connection or tap Copy to save your report.';
      setSubmitError(netMsg);
      showPopup({
        kind: 'error',
        title: 'Submission failed',
        subtitle: netMsg,
      });
    } finally {
      setSubmitting(false);
    }
  }

  const activeCooldown = cooldown && cooldown.untilMs > Date.now() ? cooldown : null;
  const cooldownText = activeCooldown ? formatCooldownTarget(activeCooldown.untilMs) : null;
  const canSubmit = title.trim().length >= 3 && !submitting && !activeCooldown;

  return (
    <>
      <AnimatePresence>
        {open && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
            onPaste={handlePaste}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModalCleanly}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 340, damping: 28 }}
              className="relative z-10 flex w-full sm:max-w-[500px] max-h-[90dvh] flex-col overflow-hidden rounded-t-[24px] sm:rounded-[24px] border border-line bg-surface shadow-2xl"
            >
              {/* Sticky Header */}
              <div className="shrink-0 flex items-center justify-between gap-3 border-b border-line/60 px-5 pt-5 pb-4">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
                    <GitHubMark className="h-3.5 w-3.5" />
                    <span>shreyaass/munshi · No login needed</span>
                  </div>
                  <h2 className="font-display text-2xl font-medium text-text mt-0.5">Report issue / feedback</h2>
                </div>
                <button
                  type="button"
                  onClick={() => { sound.play('click'); closeModalCleanly(); }}
                  aria-label="Close issue reporter"
                  className="glass-control flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-muted hover:text-text"
                >
                  <Icon name="close" size={18} />
                </button>
              </div>

              {createdIssue ? (
                <div className="px-6 py-8 text-center space-y-4">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-income" strokeWidth={1.8} />
                  <div className="space-y-1">
                    <p className="font-display text-2xl font-medium text-text">
                      Issue #{createdIssue.number} created
                    </p>
                    <p className="text-xs text-muted leading-relaxed">
                      Posted straight to <span className="font-mono text-text">shreyaass/munshi</span>
                      {createdIssue.shotCount > 0 ? ` with ${createdIssue.shotCount} screenshot${createdIssue.shotCount > 1 ? 's' : ''}` : ''}. Closing automatically…
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => openExternalUrl(createdIssue.url)}
                      className="glass-control flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 px-4 text-xs font-semibold text-text"
                    >
                      <GitHubMark className="h-3.5 w-3.5 text-accent" />
                      <span>View issue #{createdIssue.number}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-muted" />
                    </button>
                    <button
                      type="button"
                      onClick={closeModalCleanly}
                      className="glass-fab flex-1 rounded-xl py-2.5 px-4 text-xs font-semibold"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Scrollable Guided Steps */}
                  <div className="no-scrollbar flex-1 overflow-y-auto px-5 py-4 space-y-4">
                    {/* Step 1: Label Picker */}
                    <div className="space-y-1.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                        1 · What type?
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {ISSUE_KINDS.map((opt) => {
                          const active = kind === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                sound.play('click');
                                setKind(opt.id);
                              }}
                              className={`glass-control rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                                active
                                  ? '!border-accent !bg-accent/15 text-accent'
                                  : 'text-muted hover:text-text'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Step 2: Summary Title & Optional Note */}
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted mb-1">
                          2 · Title
                        </label>
                        <input
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder={kindMeta.placeholder}
                          className="w-full rounded-xl border border-line bg-raised px-3.5 py-2.5 text-sm font-medium text-text placeholder:text-muted/60 outline-none focus:border-accent"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                            Details <span className="opacity-70">(optional)</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              sound.play('click');
                              setDetails((prev) =>
                                prev.trim()
                                  ? prev
                                  : 'Steps:\n1. Opened ...\n2. Expected: ...\n3. Actual: ...',
                              );
                            }}
                            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-accent hover:underline"
                          >
                            <FileText className="h-3 w-3" strokeWidth={2} />
                            <span>Add steps outline</span>
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={details}
                          onChange={(e) => setDetails(e.target.value)}
                          placeholder="Quick note on what happened or how to reproduce..."
                          className="w-full resize-none rounded-xl border border-line bg-raised px-3.5 py-2.5 text-xs leading-relaxed text-text placeholder:text-muted/60 outline-none focus:border-accent"
                        />
                      </div>
                    </div>

                    {/* Step 3: Screenshots (Attach or Paste — auto-uploaded with report!) */}
                    <div
                      className="space-y-2"
                      onDragOver={(e) => {
                        e.preventDefault();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (e.dataTransfer?.files?.length) appendFiles(e.dataTransfer.files);
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                          3 · Screenshots <span className="opacity-70">(max 4 images · no videos)</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
                        >
                          <ImagePlus className="h-3.5 w-3.5" strokeWidth={2} />
                          <span>Add image</span>
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files) appendFiles(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </div>

                      {shots.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full rounded-xl border border-dashed border-line bg-raised/40 px-4 py-3 text-center text-xs text-muted hover:border-accent/60 hover:text-text transition"
                        >
                          Tap to attach or drop PNG/JPEG/WebP screenshots (or paste Ctrl+V)
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          {shots.map((shot) => (
                            <div
                              key={shot.id}
                              className="relative overflow-hidden rounded-xl border border-line bg-raised p-1.5 space-y-1"
                            >
                              <img
                                src={shot.previewUrl}
                                alt={shot.name}
                                className="h-20 w-full rounded-lg object-cover bg-bg"
                              />
                              <div className="flex items-center justify-between gap-1 px-0.5 text-[10.5px] text-muted">
                                <span className="truncate">{shot.name}</span>
                                <button
                                  type="button"
                                  onClick={() => removeShot(shot.id)}
                                  aria-label="Remove screenshot"
                                  className="text-muted hover:text-expense p-0.5 shrink-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {shotError && (
                        <p className="flex items-center gap-1.5 rounded-xl border border-expense/40 bg-expense/10 px-3 py-2 text-xs text-expense">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                          <span>{shotError}</span>
                        </p>
                      )}
                    </div>

                    {/* Auto-Captured Environment Chip */}
                    <div className="rounded-xl border border-line/70 bg-raised/40 px-3 py-2 space-y-0.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                        Auto-included environment
                      </p>
                      <p className="font-mono text-[11px] text-text break-all">{envLine}</p>
                    </div>

                    {activeCooldown && cooldownText && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-goal-warn/45 bg-goal-warn-soft/35 px-3.5 py-2.5 text-xs">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={2} />
                        <div className="space-y-0.5 min-w-0">
                          <p className="font-semibold text-text">
                            Free relay paused — back at <span className="font-mono">{cooldownText.clock}</span> ({cooldownText.remaining} left)
                          </p>
                          <p className="text-[11px] text-muted leading-snug">
                            {activeCooldown.message} Use <strong className="text-text">GitHub</strong> or <strong className="text-text">Copy</strong> below anytime.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {submitError && (
                    <div className="shrink-0 border-t border-expense/30 bg-expense/10 px-5 py-2.5 flex items-start gap-2 text-xs text-expense">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                      <span className="leading-snug">{submitError}</span>
                    </div>
                  )}

                  {/* Sticky Footer */}
                  <div className="safe-bottom shrink-0 flex items-center gap-2 border-t border-line/60 bg-surface px-5 pt-3.5 pb-5">
                    <button
                      type="button"
                      onClick={() => void handleCopyMarkdown()}
                      title="Copy formatted Markdown"
                      className="glass-control inline-flex items-center justify-center gap-1 rounded-xl border px-3 py-2.5 text-xs font-semibold text-text"
                    >
                      {copiedMd ? <Check className="h-3.5 w-3.5 text-income" strokeWidth={2.4} /> : <Copy className="h-3.5 w-3.5" strokeWidth={2} />}
                      <span className="hidden sm:inline">{copiedMd ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenOnGitHub}
                      disabled={title.trim().length < 3 || submitting}
                      title="Or open pre-filled in your own GitHub account"
                      className="glass-control inline-flex items-center justify-center gap-1 rounded-xl border px-3 py-2.5 text-xs font-semibold text-text disabled:opacity-50"
                    >
                      <GitHubMark className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">GitHub</span>
                      <ExternalLink className="h-3 w-3 text-muted" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSubmitRelay()}
                      disabled={!canSubmit}
                      className="glass-fab flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-semibold disabled:opacity-60"
                    >
                      {submitting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.2} />
                      ) : (
                        <Send className="h-3.5 w-3.5" strokeWidth={2.2} />
                      )}
                      <span>{submitting ? 'Sending issue…' : 'Send issue directly'}</span>
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Success / Error Popup (persists briefly after modal auto-closes) */}
      <AnimatePresence>
        {popup && (
          <motion.div
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            role={popup.kind === 'error' ? 'alert' : 'status'}
            className={`fixed top-4 left-1/2 z-[70] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border bg-surface/95 backdrop-blur-md px-4 py-3 shadow-2xl ${
              popup.kind === 'success' ? 'border-income/50' : 'border-expense/55'
            }`}
          >
            <div className="flex items-start gap-3">
              {popup.kind === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-income" strokeWidth={2} />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-expense" strokeWidth={2} />
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-xs font-semibold text-text">{popup.title}</p>
                <p className="text-[11px] leading-snug text-muted">{popup.subtitle}</p>
                {popup.kind === 'success' && popup.url && (
                  <button
                    type="button"
                    onClick={() => openExternalUrl(popup.url!)}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
                  >
                    <GitHubMark className="h-3 w-3" />
                    <span>View issue #{popup.issueNumber}</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPopup(null)}
                aria-label="Dismiss popup"
                className="shrink-0 rounded-full p-1 text-muted hover:text-text"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
