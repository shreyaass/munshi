import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { formatPaise, parseToPaise, type PendingCaptureItem } from '@em/core';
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
    if (!current) {
      setAmountInput('');
      return;
    }
    const rupees = current.amountPaise / 100;
    setAmountInput(current.amountPaise % 100 === 0 ? String(rupees) : rupees.toFixed(2));
  }, [current?.id]);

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
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    if (history.length === 0 || busy) return;
    setBusy(true);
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
            <div className="flex items-center justify-between px-4 pt-4 pb-2">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-raised text-muted hover:text-text transition active:scale-95"
              >
                <X className="h-4 w-4" strokeWidth={2.2} />
              </button>

              <span className="font-mono text-sm font-semibold text-text tabular">
                {deck.length > 0 ? `${deck.length} left` : 'All caught up'}
              </span>

              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0 || busy}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-accent transition disabled:opacity-35"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>Undo</span>
              </button>
            </div>

            {/* Active Card Area */}
            <div className="flex-1 overflow-y-auto px-4 py-2">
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
                    onClick={onClose}
                    className="rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-on-accent transition hover:brightness-105"
                  >
                    Back to Munshi
                  </button>
                </div>
              ) : (
                <motion.div
                  key={current.id}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.35}
                  onDragEnd={(_, info) => {
                    if (info.offset.x > 110) void handleAction('confirm');
                    else if (info.offset.x < -110) void handleAction('discard');
                  }}
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-2xl border border-line bg-surface p-4 space-y-3.5 shadow-lg cursor-grab active:cursor-grabbing"
                >
                  {/* Source Pill + Account Picker */}
                  <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-text truncate">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent text-[11px] font-bold">
                        ₹
                      </span>
                      <span className="truncate">{current.sourceLabel}</span>
                    </span>

                    <select
                      value={current.accountId}
                      onChange={(e) => patchCurrent({ accountId: e.target.value })}
                      aria-label="Account"
                      className="max-w-[155px] rounded-full border border-line bg-raised px-2.5 py-1 text-[11px] font-medium text-text focus:border-accent focus:outline-none"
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
                      <Sparkles className="h-3 w-3" strokeWidth={2} />
                      <span>Detected</span>
                    </span>
                  </div>

                  {/* Amount & Direction Toggle */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-1 min-w-0">
                      <span
                        className={`font-mono text-2xl font-medium ${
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
                        className={`money w-36 bg-transparent font-mono text-3xl font-medium outline-none border-b border-transparent focus:border-accent ${
                          current.direction === 'income' ? 'text-income' : 'text-expense'
                        }`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        patchCurrent({
                          direction: current.direction === 'expense' ? 'income' : 'expense',
                        })
                      }
                      className={`shrink-0 rounded-full border border-line px-3 py-1 text-[11px] font-semibold transition ${
                        current.direction === 'income'
                          ? 'bg-income/15 text-income'
                          : 'bg-expense/15 text-expense'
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
                            onClick={() => patchCurrent({ categoryId: cid })}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition ${
                              selected
                                ? 'bg-accent text-on-accent border-accent'
                                : 'bg-raised border-line text-muted hover:text-text'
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
                    <div className="rounded-xl border border-line bg-raised px-3 py-2 text-[11px] text-muted leading-relaxed">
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

            {/* Bottom Dual Action Bar with Animated SVG Icons */}
            {current && (
              <div className="safe-bottom grid grid-cols-2 gap-3 px-4 pt-2 pb-4">
                <button
                  type="button"
                  onClick={() => void handleAction('discard')}
                  disabled={busy}
                  className="group flex items-center justify-center gap-2 rounded-2xl border border-line bg-raised py-3.5 text-sm font-semibold text-text transition active:scale-95 disabled:opacity-50"
                >
                  <motion.span
                    animate={{ rotate: [0, -12, 12, 0], scale: [1, 1.12, 1.12, 1] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                    className="inline-flex text-expense"
                  >
                    <X className="h-4 w-4" strokeWidth={2.5} />
                  </motion.span>
                  <span>Discard</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleAction('confirm')}
                  disabled={busy}
                  className="group flex items-center justify-center gap-2 rounded-2xl bg-accent py-3.5 text-sm font-semibold text-on-accent shadow-md transition hover:brightness-105 active:scale-95 disabled:opacity-50"
                >
                  <motion.span
                    animate={{ scale: [1, 1.2, 1], rotate: [0, -5, 0] }}
                    transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
                    className="inline-flex"
                  >
                    <Check className="h-4 w-4" strokeWidth={2.7} />
                  </motion.span>
                  <span>Confirm</span>
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
