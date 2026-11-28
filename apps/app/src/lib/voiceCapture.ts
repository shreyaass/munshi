import { Capacitor } from '@capacitor/core';
import {
  parseVoiceText,
  todayISO,
  type ParsedReceipt,
  type ReceiptAccountHint,
  type VoiceCategoryHint,
} from '@em/core';
import { asString } from './analytics';
import { suggestCategoryForPayee, type ReceiptScanOutcome } from './receiptScanner';
import { nativeRecognizeSpeech } from './widgetBridge';

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onspeechstart?: (() => void) | null;
  onspeechend?: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop?(): void;
  abort(): void;
}

type SpeechCtor = new () => SpeechRecognitionInstance;

export interface VoiceCaptureOptions {
  /** Called ~20x/sec with normalized 0..1 audio amplitude / voice cadence. */
  onLevel?: (level01: number) => void;
  /** Called as interim speech words arrive. */
  onInterim?: (transcript: string) => void;
  /** Optional abort signal to cancel or finish capture early. */
  signal?: AbortSignal;
}

function getWebSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isVoiceCaptureAvailable(): boolean {
  return Capacitor.isNativePlatform() || getWebSpeechCtor() !== null;
}

async function startMicLevelMonitor(
  onLevel: (level01: number) => void,
): Promise<() => void> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia ||
    typeof AudioContext === 'undefined'
  ) {
    return () => {};
  }

  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let timer = 0;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    audioCtx = new AudioContext();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    source.connect(analyser);

    const data = new Uint8Array(analyser.fftSize);
    timer = window.setInterval(() => {
      analyser.getByteTimeDomainData(data);
      let sumSq = 0;
      for (let i = 0; i < data.length; i++) {
        const centered = (data[i] - 128) / 128;
        sumSq += centered * centered;
      }
      const rms = Math.sqrt(sumSq / data.length);
      const level = Math.max(0.05, Math.min(1, rms * 5.2));
      onLevel(level);
    }, 55);
  } catch {
    // Browser may lock mic exclusively to SpeechRecognition; caller uses speech cadence fallback
  }

  return () => {
    if (timer) window.clearInterval(timer);
    if (stream) {
      stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
    }
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
    }
  };
}

export async function captureVoiceTranscript(options: VoiceCaptureOptions = {}): Promise<string> {
  const { onLevel, onInterim, signal } = options;

  if (Capacitor.isNativePlatform()) {
    const transcript = await nativeRecognizeSpeech();
    if (!transcript) {
      throw new Error('No speech detected.');
    }
    return transcript;
  }

  const Ctor = getWebSpeechCtor();
  if (!Ctor) {
    throw new Error('Voice dictation is not supported in this browser. Try Chrome or the Android app.');
  }

  let hasLiveAudio = false;
  let stopAudio = () => {};
  let speechActive = false;
  let lastWordPulse = 0;

  if (onLevel) {
    stopAudio = await startMicLevelMonitor((lvl) => {
      hasLiveAudio = true;
      onLevel(lvl);
    });
  }

  return new Promise<string>((resolve, reject) => {
    const recognition = new Ctor();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let resolved = false;
    let latestText = '';
    let phase = 0;

    // Smooth cadence-driven wave fallback when hardware AnalyserNode is blocked by browser
    const fallbackTimer = onLevel
      ? window.setInterval(() => {
          if (hasLiveAudio) return;
          phase += 0.36;
          const now = Date.now();
          const burst = now - lastWordPulse < 450 ? 0.92 : speechActive ? 0.55 : 0.14;
          const val = Math.max(0.08, Math.min(1, (Math.abs(Math.sin(phase)) * 0.65 + 0.35) * burst));
          onLevel(val);
        }, 65)
      : 0;

    const cleanup = () => {
      if (fallbackTimer) window.clearInterval(fallbackTimer);
      stopAudio();
      signal?.removeEventListener('abort', handleAbort);
    };

    const handleAbort = () => {
      if (resolved) return;
      resolved = true;
      try {
        recognition.abort();
      } catch {
        // ignore
      }
      cleanup();
      if (latestText) {
        resolve(latestText);
      } else {
        reject(new Error('Voice capture cancelled.'));
      }
    };

    if (signal?.aborted) {
      cleanup();
      reject(new Error('Voice capture cancelled.'));
      return;
    }
    signal?.addEventListener('abort', handleAbort, { once: true });

    recognition.onspeechstart = () => {
      speechActive = true;
    };
    recognition.onspeechend = () => {
      speechActive = false;
    };

    recognition.onresult = (event) => {
      const parts: string[] = [];
      let isFinal = false;
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const seg = res?.[0]?.transcript?.trim();
        if (seg) parts.push(seg);
        if (res?.isFinal) isFinal = true;
      }
      const combined = parts.join(' ').trim();
      if (!combined) return;
      latestText = combined;
      lastWordPulse = Date.now();
      onInterim?.(combined);

      if (isFinal && !resolved) {
        resolved = true;
        cleanup();
        resolve(combined);
      }
    };

    recognition.onerror = (event) => {
      if (resolved) return;
      resolved = true;
      cleanup();
      if (latestText) {
        resolve(latestText);
        return;
      }
      const code = event.error ?? 'unknown';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        reject(new Error('Microphone permission denied. Please allow mic access and try again.'));
      } else if (code === 'no-speech') {
        reject(new Error('No speech heard — tap Speak and try again.'));
      } else {
        reject(new Error('Voice recognition failed. Please try again.'));
      }
    };

    recognition.onend = () => {
      if (!resolved) {
        resolved = true;
        cleanup();
        if (latestText) {
          resolve(latestText);
        } else {
          reject(new Error('No speech heard — tap Speak and try again.'));
        }
      }
    };

    try {
      recognition.start();
    } catch {
      cleanup();
      reject(new Error('Could not start microphone.'));
    }
  });
}

export async function analyzeVoiceTranscript(
  transcript: string,
  accounts: Array<Record<string, unknown>>,
  categories: Array<Record<string, unknown>>,
): Promise<ReceiptScanOutcome> {
  const accountHints: ReceiptAccountHint[] = accounts.map((a) => ({
    id: asString(a.id),
    name: asString(a.name),
    bankName: asString(a.bank_name),
    last4: asString(a.last4),
    type: asString(a.type),
  }));

  const categoryHints: VoiceCategoryHint[] = categories.map((c) => ({
    id: asString(c.id),
    name: asString(c.name),
    type: asString(c.type) === 'income' ? 'income' : 'expense',
  }));

  const voice = parseVoiceText(transcript, accountHints, categoryHints, todayISO());
  const payeeMemoryCat = voice.payee ? await suggestCategoryForPayee(voice.payee) : null;

  const parsed: ParsedReceipt = {
    direction: voice.direction,
    amountPaise: voice.amountPaise,
    date: voice.date,
    payee: voice.payee,
    notes: voice.notes,
    referenceId: null,
    matchedAccountId: voice.accountId,
    bankHint: null,
    last4Hint: null,
    confidence: voice.amountPaise ? 'high' : 'medium',
    rawText: voice.transcript,
  };

  return {
    parsed,
    suggestedCategoryId: voice.categoryId ?? payeeMemoryCat,
    isDuplicate: false,
  };
}
