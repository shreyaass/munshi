import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Loader2,
  Mic,
  ScanLine,
  X,
} from 'lucide-react';
import type { ParsedReceipt } from '@em/core';
import { VoiceWaveBox } from './VoiceWaveBox';
import {
  ShareReceiver,
  analyzeReceiptText,
  recognizeReceiptImage,
  type ReceiptScanOutcome,
} from '../lib/receiptScanner';
import {
  analyzeVoiceTranscript,
  captureVoiceTranscript,
  isVoiceCaptureAvailable,
} from '../lib/voiceCapture';
import type { Tx } from '../lib/analytics';
import { sound } from '../lib/sound';

export interface ScannedBannerInfo {
  parsed: ParsedReceipt;
  isDuplicate: boolean;
  source?: 'receipt' | 'voice';
}

interface ReceiptAssistBarProps {
  accounts: Array<Record<string, unknown>>;
  categories?: Array<Record<string, unknown>>;
  transactions: Tx[] | undefined;
  scannedBanner: ScannedBannerInfo | null;
  onClearBanner: () => void;
  onScanned: (outcome: ReceiptScanOutcome, source: 'receipt' | 'voice') => void;
  compact?: boolean;
}

export function ReceiptAssistBar({
  accounts,
  categories = [],
  transactions,
  scannedBanner,
  onClearBanner,
  onScanned,
  compact = false,
}: ReceiptAssistBarProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const voiceAbortRef = useRef<AbortController | null>(null);
  const [busyMode, setBusyMode] = useState<'scan' | 'voice' | 'paste' | null>(null);
  const [waveLevels, setWaveLevels] = useState<number[]>(() => Array(28).fill(0.14));
  const [interimText, setInterimText] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const voiceSupported = isVoiceCaptureAvailable();
  const isBusy = busyMode !== null;

  async function processImageFile(file: File) {
    setBusyMode('scan');
    setError(null);
    try {
      const text = await recognizeReceiptImage(file);
      await processText(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read screenshot.');
    } finally {
      setBusyMode(null);
    }
  }

  // Allow Desktop / Web users to paste a screenshot directly (Ctrl+V / Cmd+V)
  useEffect(() => {
    const onWindowPaste = (e: ClipboardEvent) => {
      if (isBusy) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void processImageFile(blob);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  });

  async function processText(raw: string) {
    const clean = raw.trim();
    if (!clean) {
      setError('Could not read any payment text from that input.');
      return;
    }
    const outcome = await analyzeReceiptText(clean, accounts, transactions);
    if (!outcome.parsed.amountPaise && !outcome.parsed.payee) {
      setError('No payment amount or merchant detected. Enter fields manually or try another screenshot.');
      return;
    }
    setError(null);
    setPasteOpen(false);
    setPasteText('');
    sound.play('click');
    onScanned(outcome, 'receipt');
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processImageFile(file);
  }

  async function handlePasteSubmit() {
    if (!pasteText.trim()) return;
    setBusyMode('paste');
    setError(null);
    try {
      await processText(pasteText);
    } finally {
      setBusyMode(null);
    }
  }

  async function handleScanClick() {
    if (Capacitor.isNativePlatform()) {
      setBusyMode('scan');
      setError(null);
      try {
        const res = await ShareReceiver.pickAndScanImage();
        if (res?.text !== undefined) {
          await processText(res.text);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to scan screenshot.');
      } finally {
        setBusyMode(null);
      }
      return;
    }
    fileRef.current?.click();
  }

  async function handleVoiceClick() {
    if (!voiceSupported) {
      setError('Voice dictation requires Chrome, Edge, Safari (HTTPS), or the Android app. You can still Scan or Paste anytime.');
      return;
    }

    if (busyMode === 'voice') {
      voiceAbortRef.current?.abort();
      return;
    }

    const controller = new AbortController();
    voiceAbortRef.current = controller;
    setBusyMode('voice');
    setError(null);
    setInterimText('');
    setWaveLevels(Array(28).fill(0.14));

    try {
      const transcript = await captureVoiceTranscript({
        signal: controller.signal,
        onInterim: (text) => setInterimText(text),
        onLevel: (lvl) => {
          setWaveLevels((prev) => [...prev.slice(1), lvl]);
        },
      });
      const outcome = await analyzeVoiceTranscript(transcript, accounts, categories);
      sound.play('click');
      onScanned(outcome, 'voice');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not recognize speech.';
      if (!msg.toLowerCase().includes('cancel')) {
        setError(msg);
      }
    } finally {
      voiceAbortRef.current = null;
      setBusyMode(null);
      setInterimText('');
    }
  }

  return (
    <div className="space-y-1.5">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => { sound.play('click'); void handleVoiceClick(); }}
          disabled={isBusy && busyMode !== 'voice'}
          title={voiceSupported ? 'Dictate entry with microphone' : 'Voice dictation requires Chrome, Edge, Safari (HTTPS), or Android app'}
          className={`glass-control inline-flex items-center gap-1.5 rounded-full font-medium transition disabled:opacity-70 ${
            busyMode === 'voice'
              ? '!border-accent !bg-accent/15 !text-accent'
              : voiceSupported
                ? 'text-text hover:text-accent'
                : 'text-muted hover:text-text opacity-80'
          } ${compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'}`}
        >
          <Mic className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} text-accent`} strokeWidth={2} />
          <span>{busyMode === 'voice' ? 'Stop' : 'Speak'}</span>
        </button>

        <button
          type="button"
          onClick={() => { sound.play('click'); void handleScanClick(); }}
          disabled={isBusy}
          title="Upload or paste (Ctrl+V) a payment screenshot"
          className={`glass-control inline-flex items-center gap-1.5 rounded-full font-medium text-text hover:text-accent transition disabled:opacity-60 ${
            compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
          }`}
        >
          {busyMode === 'scan' ? (
            <Loader2 className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} text-accent animate-spin`} strokeWidth={2} />
          ) : (
            <ScanLine className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} text-accent`} strokeWidth={2} />
          )}
          <span>{busyMode === 'scan' ? 'Reading receipt…' : 'Scan screenshot'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.play('click');
            setPasteOpen((v) => !v);
            setError(null);
          }}
          disabled={isBusy}
          className={`glass-control inline-flex items-center gap-1.5 rounded-full font-medium text-muted hover:text-text transition disabled:opacity-60 ${
            compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
          }`}
        >
          <ClipboardPaste className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} strokeWidth={2} />
          <span>Paste SMS</span>
        </button>
      </div>

      {busyMode === 'voice' && (
        <VoiceWaveBox
          levels={waveLevels}
          interimText={interimText}
          onStop={() => voiceAbortRef.current?.abort()}
        />
      )}

      {pasteOpen && (
        <div className="rounded-xl border border-line bg-raised/70 p-2.5 space-y-2">
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            rows={3}
            placeholder="Paste bank SMS or copied GPay / PhonePe receipt text..."
            className="w-full rounded-lg border border-line bg-bg px-2.5 py-2 text-xs text-text placeholder:text-muted/60 outline-none focus:border-accent resize-none"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                setPasteOpen(false);
                setPasteText('');
              }}
              className="glass-control rounded-lg px-2.5 py-1 text-[11px] font-medium text-muted hover:text-text"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => { sound.play('click'); void handlePasteSubmit(); }}
              disabled={!pasteText.trim() || isBusy}
              className="glass-fab rounded-lg px-3 py-1 text-[11px] font-semibold disabled:opacity-50"
            >
              Auto-fill entry
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-expense/40 bg-expense/10 px-3 py-2 text-[11px] text-expense">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss error" className="shrink-0">
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      )}

      {scannedBanner && (
        <div
          className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] ${
            scannedBanner.isDuplicate
              ? 'border-expense/50 bg-expense/10 text-expense'
              : 'border-accent/40 bg-accent/10 text-text'
          }`}
        >
          <div className="space-y-0.5 min-w-0">
            <p className="font-semibold flex items-center gap-1.5">
              {scannedBanner.isDuplicate ? (
                <AlertTriangle className="h-3.5 w-3.5 text-expense shrink-0" strokeWidth={2} />
              ) : scannedBanner.source === 'voice' ? (
                <Mic className="h-3.5 w-3.5 text-accent shrink-0" strokeWidth={2} />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-accent shrink-0" strokeWidth={2} />
              )}
              <span className="truncate">
                {scannedBanner.isDuplicate
                  ? `Possible duplicate (Ref ${scannedBanner.parsed.referenceId} already logged)`
                  : scannedBanner.source === 'voice'
                    ? 'Filled from voice — verify & tap Save'
                    : 'Pre-filled from receipt — verify & tap Save'}
              </span>
            </p>
            {scannedBanner.source === 'voice' && scannedBanner.parsed.rawText && (
              <p className="text-muted truncate italic">
                &ldquo;{scannedBanner.parsed.rawText}&rdquo;
              </p>
            )}
            {!scannedBanner.parsed.matchedAccountId && (scannedBanner.parsed.bankHint || scannedBanner.parsed.last4Hint) && (
              <p className="text-muted">
                Detected {scannedBanner.parsed.bankHint ?? 'account'}
                {scannedBanner.parsed.last4Hint ? ` •• ${scannedBanner.parsed.last4Hint}` : ''} — verify selected account.
              </p>
            )}
          </div>
          <button type="button" onClick={onClearBanner} className="text-muted hover:text-text shrink-0" aria-label="Dismiss">
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  );
}
