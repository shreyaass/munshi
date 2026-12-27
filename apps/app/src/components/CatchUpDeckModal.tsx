import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  RotateCcw,
  X,
} from 'lucide-react';
import { formatPaise, parseToPaise, type PendingCaptureItem } from '@em/core';
import { ErrorBanner } from './ErrorBanner';
import { asString } from '../lib/analytics';
import {
  confirmCaptureItem,
  discardCaptureItem,
  undoConfirmedTransaction,
} from '../lib/autoCapture';
import { useMetaValue, useTabRows } from '../lib/repo';
import { useSync } from '../lib/SyncProvider';
import { sound } from '../lib/sound';

interface CatchUpDeckModalProps {
  open: boolean;
  onClose: () => void;
  items: PendingCaptureItem[];
  focusId?: string;
  onQueueChanged: () => void;
}

interface HistoryEntry {
  action: 'confirm' | 'discard';
  item: PendingCaptureItem;
  txId?: string;
}

function formatTimeLabel(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function CatchUpDeckModal({
  open,
  onClose,
  items,
  focusId,
  onQueueChanged,
}: CatchUpDeckModalProps) {
  const { syncNow } = useSync();
  const currency = useMetaValue('currency', 'INR');
  const locale = useMetaValue('locale', 'en-IN');

  const accountRows = useTabRows('Accounts');
  const categoryRows = useTabRows('Categories');

  const accounts = useMemo(
    () => (accountRows ?? []).filter((a) => !a.deleted),
    [accountRows],
  );
  const categories = useMemo(
    () => (categoryRows ?? []).filter((c) => !c.deleted && c.active !== false),
    [categoryRows],
  );

  const [deck, setDeck] = useState<PendingCaptureItem[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dragX = useMotionValue(0);
  const cardRotate = useTransform(dragX, [-150, 0, 150], [-4.5, 0, 4.5]);
  const discardOverlayOpacity = useTransform(dragX, [-130, -20, 0], [0.95, 0.28, 0]);
  const confirmOverlayOpacity = useTransform(dragX, [0, 20, 130], [0, 0.28, 0.95]);

  // Sync incoming items into local triage deck while preserving user edits on open
  useEffect(() => {
    if (!open) return;
    setDeck((prev) => {
      if (prev.length === 0) {
        if (focusId) {
          const idx = items.findIndex((i) => i.id === focusId);
          if (idx > 0) {
            return [items[idx], ...items.slice(0, idx), ...items.slice(idx + 1)];
          }
        }
        return items;
      }
      const existingIds = new Set(prev.map((p) => p.id));
      const additions = items.filter((i) => !existingIds.has(i.id));
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  }, [open, items, focusId]);

  useEffect(() => {
    if (!open) {
      setDeck([]);
      setHistory([]);
      setError(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, busy, onClose]);

  const current = deck[0] ?? null;
  const [amountInput, setAmountInput] = useState('');

  useEffect(() => {
    dragX.set(0);
    if (!current) {
      setAmountInput('');
      return;
    }
    const rupees = current.amountPaise / 100;
    setAmountInput(current.amountPaise % 100 === 0 ? String(rupees) : rupees.toFixed(2));
  }, [current?.id, dragX]);

  function patchCurrent(patch: Partial<PendingCaptureItem>) {
    if (!current) return;
    setDeck((prev) =>
      prev.map((c, idx) => {
        if (idx !== 0) return c;
        const next = { ...c, ...patch };
        if (patch.direction && patch.direction !== c.direction && !patch.categoryId) {
          const fallback = categories.find((cat) => asString(cat.type) === patch.direction);
          if (fallback) next.categoryId = asString(fallback.id);
        }
        return next;
      }),
    );
  }

  function keepUnread() {
    if (deck.length <= 1) return;
    sound.play('click');
    setDeck((prev) => [...prev.slice(1), prev[0]]);
  }

  async function handleAction(action: 'confirm' | 'discard') {
    if (!current || busy) return;
    setBusy(true);
    setError(null);
    try {
      const parsedPaise = parseToPaise(amountInput) ?? current.amountPaise;
      const resolvedItem: PendingCaptureItem = {
        ...current,
        amountPaise: parsedPaise > 0 ? parsedPaise : current.amountPaise,
      };

      if (action === 'confirm') {
        const txId = await confirmCaptureItem(resolvedItem);
        sound.play('sync');
        setHistory((h) => [...h, { action: 'confirm', item: resolvedItem, txId }]);
        void syncNow();
      } else {
        await discardCaptureItem(resolvedItem.id);
        sound.play('delete');
        setHistory((h) => [...h, { action: 'discard', item: resolvedItem }]);
      }

      setDeck((prev) => prev.slice(1));
      onQueueChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update detection. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    if (history.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const last = history[history.length - 1];
      if (last.action === 'confirm' && last.txId) {
        await undoConfirmedTransaction(last.item, last.txId);
        void syncNow();
      }
      sound.play('click');
      setHistory((h) => h.slice(0, -1));
      setDeck((prev) => [last.item, ...prev]);
      onQueueChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not undo last action.');
    } finally {
      setBusy(false);
    }
  }

  const dirCats = useMemo(() => {
    if (!current) return [];
    return categories.filter((c) => asString(c.type) === current.direction);
  }, [categories, current]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <motion.div
            className="absolute inset-0 bg-bg/85 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !busy && onClose()}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Catch-up confirmation deck"
            className="relative flex w-full max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-line bg-bg shadow-2xl max-h-[92dvh]"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
          >
            {/* Slack-style Top Bar: Close | N left | Undo */}
            <div className="flex items-center justify-between px-4 pt-4 pb-1.5">
              <button
                type="button"
                onClick={() => { sound.play('click'); onClose(); }}
                disabled={busy}
                aria-label="Close"
                className="glass-control flex h-9 w-9 items-center justify-center rounded-full border text-muted hover:text-text transition active:scale-95"
              >
                <X className="h-4 w-4" strokeWidth={2.2} />
              </button>

              <div className="text-center">
                <span className="font-mono text-sm font-semibold text-text tabular">
                  {deck.length > 0 ? `${deck.length} left` : 'All caught up'}
                </span>
                {current && (
                  <p className="text-[10px] font-medium text-muted tracking-wide">
                    ← Swipe left discard · confirm right →
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0 || busy}
                className="glass-control inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold text-accent transition disabled:opacity-35"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>Undo</span>
              </button>
            </div>

            {/* Active Card Area with 20% Left Red / Right Green Edge Swipe Tints */}
            <div className="relative flex-1 overflow-x-hidden overflow-y-auto no-scrollbar px-4 py-2">
              {current && (
                <>
                  <motion.div
                    aria-hidden="true"
                    style={{ opacity: discardOverlayOpacity }}
                    className="pointer-events-none fixed sm:absolute inset-y-0 left-0 w-[20%] z-0 bg-gradient-to-r from-expense/25 to-transparent"
                  />
                  <motion.div
                    aria-hidden="true"
                    style={{ opacity: confirmOverlayOpacity }}
                    className="pointer-events-none fixed sm:absolute inset-y-0 right-0 w-[20%] z-0 bg-gradient-to-l from-income/25 to-transparent"
                  />
                  {/* Permanent subtle 20% ambient edge cues so swipe gesture is unmistakable */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-2 left-0 w-[20%] rounded-r-2xl bg-gradient-to-r from-expense/[0.11] to-transparent flex items-center pl-1.5"
                  >
                    <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-expense/60 -rotate-90 origin-left translate-y-4">
                      Discard
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-2 right-0 w-[20%] rounded-l-2xl bg-gradient-to-l from-income/[0.11] to-transparent flex items-center justify-end pr-1.5"
                  >
                    <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-income/60 rotate-90 origin-right translate-y-4">
                      Confirm
                    </span>
                  </div>
                </>
              )}

              {!current ? (
                <div className="my-8 rounded-2xl border border-line bg-surface p-6 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-goal-ok-soft text-goal-ok">
                    <CheckCircle2 className="h-6 w-6" strokeWidth={2.2} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-xl text-text">All caught up!</h3>
                    <p className="text-xs text-muted">
                      Every detected notification has been reviewed.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { sound.play('click'); onClose(); }}
                    className="glass-fab rounded-xl px-5 py-2.5 text-xs font-semibold transition"
                  >
                    Back to Munshi
                  </button>
                </div>
              ) : (
                <motion.div
                  key={current.id}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.42}
                  style={{ x: dragX, rotate: cardRotate }}
                  onDragEnd={(_, info) => {
                    if (info.offset.x > 85 || info.velocity.x > 380) void handleAction('confirm');
                    else if (info.offset.x < -85 || info.velocity.x < -380) void handleAction('discard');
                  }}
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                  className="relative z-10 w-full min-w-0 overflow-hidden rounded-2xl border border-line bg-surface p-4 space-y-3.5 shadow-lg cursor-grab active:cursor-grabbing select-none"
                >
                  {/* Dynamic swipe stamps inside card while dragging */}
                  <motion.div
                    aria-hidden="true"
                    style={{ opacity: discardOverlayOpacity }}
                    className="pointer-events-none absolute top-3 right-3 z-20 rounded-lg border border-expense/60 bg-expense/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-expense"
                  >
                    Discard ✕
                  </motion.div>
                  <motion.div
                    aria-hidden="true"
                    style={{ opacity: confirmOverlayOpacity }}
                    className="pointer-events-none absolute top-3 left-3 z-20 rounded-lg border border-income/60 bg-income/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-income"
                  >
                    ✓ Confirm
                  </motion.div>

                  {/* Source Pill + Account Picker */}
                  <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5 min-w-0">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-text min-w-0 flex-1 truncate">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent text-[11px] font-bold">
                        ₹
                      </span>
                      <span className="truncate">{current.sourceLabel}</span>
                    </span>

                    <select
                      value={current.accountId}
                      onChange={(e) => patchCurrent({ accountId: e.target.value })}
                      aria-label="Account"
                      className="max-w-[132px] shrink-0 rounded-full border border-line bg-raised px-2.5 py-1 text-[11px] font-medium text-text focus:border-accent focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={asString(a.id)} value={asString(a.id)}>
                          {asString(a.name)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Date + Time + New Tag */}
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="rounded-full border border-line bg-raised px-2.5 py-0.5 font-mono text-muted">
                      {current.date} · {formatTimeLabel(current.detectedAtMs)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-accent">
                      <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                      <span>Detected</span>
                    </span>
                  </div>

                  {/* Amount & Direction Toggle */}
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-baseline gap-1 min-w-0 flex-1">
                      <span
                        className={`font-mono text-2xl font-medium shrink-0 ${
                          current.direction === 'income' ? 'text-income' : 'text-expense'
                        }`}
                      >
                        {current.direction === 'income' ? '+₹' : '−₹'}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value.replace(/[^0-9.]/g, ''))}
                        aria-label="Amount"
                        className={`money w-full min-w-0 max-w-[140px] bg-transparent font-mono text-3xl font-medium outline-none border-b border-transparent focus:border-accent ${
                          current.direction === 'income' ? 'text-income' : 'text-expense'
                        }`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        sound.play('click');
                        patchCurrent({
                          direction: current.direction === 'expense' ? 'income' : 'expense',
                        });
                      }}
                      className={`glass-control shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                        current.direction === 'income'
                          ? '!bg-income/15 !border-income/40 text-income'
                          : '!bg-expense/15 !border-expense/40 text-expense'
                      }`}
                    >
                      {current.direction === 'income' ? 'Money Received' : 'Expense'}
                    </button>
                  </div>

                  {/* Editable Payee */}
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-muted mb-1">
                      Payee / Merchant
                    </label>
                    <input
                      type="text"
                      value={current.payee}
                      onChange={(e) => patchCurrent({ payee: e.target.value })}
                      className="w-full rounded-xl border border-line bg-raised px-3 py-2 text-sm font-semibold text-text outline-none focus:border-accent"
                    />
                  </div>

                  {/* 1-Tap Category Chips */}
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-muted mb-1.5">
                      Category
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {dirCats.slice(0, 8).map((cat) => {
                        const cid = asString(cat.id);
                        const selected = current.categoryId === cid;
                        return (
                          <button
                            key={cid}
                            type="button"
                            onClick={() => { sound.play('click'); patchCurrent({ categoryId: cid }); }}
                            className={`glass-control rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                              selected
                                ? '!bg-accent !text-on-accent !border-accent'
                                : 'text-muted hover:text-text'
                            }`}
                          >
                            {asString(cat.name)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Raw Notification Text */}
                  {current.rawText && (
                    <div className="rounded-xl border border-line bg-raised px-3 py-2 text-[11px] text-muted leading-relaxed break-words">
                      &ldquo;{current.rawText}&rdquo;
                    </div>
                  )}

                  {/* Keep Unread / Skip */}
                  {deck.length > 1 && (
                    <div className="flex items-center justify-between pt-0.5 text-[11px]">
                      <span className="font-mono text-muted">
                        {formatPaise(parseToPaise(amountInput) ?? current.amountPaise, locale, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={keepUnread}
                        className="font-medium text-muted hover:text-text underline"
                      >
                        Keep unread (review later)
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </div>

            {/* Bottom Dual Action Bar with Subtle Edge Tints */}
            {error && (
              <div className="px-4 pb-2">
                <ErrorBanner message={error} onDismiss={() => setError(null)} />
              </div>
            )}

            {current && (
              <div className="safe-bottom grid grid-cols-2 gap-3 px-4 pt-2 pb-4 border-t border-line/50 bg-bg">
                <button
                  type="button"
                  onClick={() => void handleAction('discard')}
                  disabled={busy}
                  className="glass-control group flex items-center justify-center gap-2 rounded-2xl border !border-expense/40 !bg-expense/15 py-3.5 text-sm font-semibold text-expense transition active:scale-95 disabled:opacity-50"
                >
                  <X className="h-4 w-4" strokeWidth={2.5} />
                  <span>← Discard</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleAction('confirm')}
                  disabled={busy}
                  className="glass-control group flex items-center justify-center gap-2 rounded-2xl border !border-income/45 !bg-income/20 py-3.5 text-sm font-semibold text-income shadow-sm transition active:scale-95 disabled:opacity-50"
                >
                  <span>Confirm →</span>
                  <Check className="h-4 w-4" strokeWidth={2.7} />
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
