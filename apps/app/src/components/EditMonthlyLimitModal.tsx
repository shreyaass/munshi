import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatPaise, parseToPaise } from '@em/core';
import { ErrorBanner } from './ErrorBanner';
import { Icon } from './Icon';
import { setLocalMeta, setSpendingCap, useMetaValue, useTabRows, useTransactions } from '../lib/repo';
import {
  accountBalances,
  asBool,
  asString,
  parseLimitAccountIds,
  resolveLimitAccounts,
  serializeLimitAccountIds,
} from '../lib/analytics';
import { useSync } from '../lib/SyncProvider';
import { sound } from '../lib/sound';

interface EditMonthlyLimitModalProps {
  open: boolean;
  onClose: () => void;
  currentLimitPaise: number;
}

const PRESET_LIMITS = [1500000, 2000000, 2500000, 3000000, 4000000, 5000000];

export function EditMonthlyLimitModal({
  open,
  onClose,
  currentLimitPaise,
}: EditMonthlyLimitModalProps) {
  const { syncNow } = useSync();
  const [amountStr, setAmountStr] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const savedAccountMeta = useMetaValue('monthly_limit_account_id', 'ALL');
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);

  const accountRows = useTabRows('Accounts');
  const transactions = useTransactions();
  const transferRows = useTabRows('Transfers');

  const balances = useMemo(
    () => accountBalances(accountRows ?? [], transactions ?? [], transferRows ?? []),
    [accountRows, transactions, transferRows],
  );

  const activeAccounts = useMemo(() => {
    return (accountRows ?? []).filter((a) => !asBool(a.deleted) && a.active !== false);
  }, [accountRows]);

  const totalBalance = useMemo(() => {
    let sum = 0;
    for (const acc of activeAccounts) {
      sum += balances.get(asString(acc.id)) ?? 0;
    }
    return sum;
  }, [balances, activeAccounts]);

  useEffect(() => {
    if (open) {
      setAmountStr(currentLimitPaise > 0 ? String(Math.round(currentLimitPaise / 100)) : '20000');
      setSelectedIds(parseLimitAccountIds(savedAccountMeta));
      setError(null);
    }
  }, [open, currentLimitPaise, savedAccountMeta]);

  const parsedPaise = parseToPaise(amountStr) ?? 0;
  const now = new Date();
  const daysInCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const safeDaily = parsedPaise > 0 ? Math.round(parsedPaise / daysInCurrentMonth) : 0;

  // Selected account balance & readable summary across All or multiple selected accounts
  const { balancePaise: selectedAccountBalance, label: selectedAccountName, selectedIds: normalizedSelectedIds } =
    useMemo(
      () => resolveLimitAccounts(serializeLimitAccountIds(selectedIds), activeAccounts, balances),
      [selectedIds, activeAccounts, balances],
    );

  const isOverBalance = parsedPaise > selectedAccountBalance;
  const canSave = parsedPaise > 0 && !busy && !isOverBalance;

  function toggleAccount(id: string) {
    if (normalizedSelectedIds === null) {
      setSelectedIds([id]);
      return;
    }
    const exists = normalizedSelectedIds.includes(id);
    const next = exists
      ? normalizedSelectedIds.filter((item) => item !== id)
      : [...normalizedSelectedIds, id];
    if (next.length === 0 || next.length === activeAccounts.length) {
      setSelectedIds(null);
    } else {
      setSelectedIds(next);
    }
  }

  async function handleSave() {
    if (!canSave) return;
    setBusy(true);
    setError(null);
    try {
      await setSpendingCap({
        categoryId: 'ALL',
        amountPaise: parsedPaise,
      });
      await setLocalMeta('monthly_limit_account_id', serializeLimitAccountIds(normalizedSelectedIds));
      void syncNow();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update monthly limit. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-[24px] border border-line bg-surface shadow-2xl"
          >
            <div className="no-scrollbar max-h-[85dvh] overflow-y-auto p-6 space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-medium text-text">Monthly limit</h2>
                <p className="text-xs text-muted mt-0.5">Overall spending ceiling for this month</p>
              </div>
              <button
                type="button"
                onClick={() => { sound.play('click'); onClose(); }}
                className="glass-control flex h-8 w-8 items-center justify-center rounded-full text-muted hover:text-text transition"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            {/* Multi-select Account Selector */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 pr-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Track against account(s)
                </span>
                <span className="font-mono text-[11px] text-muted tabular">
                  {formatPaise(selectedAccountBalance, 'en-IN', 'INR', { decimals: false })} available
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto py-0.5 pr-1">
                <button
                  type="button"
                  onClick={() => { sound.play('click'); setSelectedIds(null); }}
                  className={`glass-control flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    normalizedSelectedIds === null
                      ? '!border-accent !bg-accent/15 !text-accent'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  {normalizedSelectedIds === null && <Icon name="check" size={14} />}
                  <span>All accounts</span>
                  <span className="font-mono text-[10px] opacity-80">
                    ({formatPaise(totalBalance, 'en-IN', 'INR', { decimals: false })})
                  </span>
                </button>
                {activeAccounts.map((a) => {
                  const id = asString(a.id);
                  const bal = balances.get(id) ?? 0;
                  const isSelected = normalizedSelectedIds !== null && normalizedSelectedIds.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => { sound.play('click'); toggleAccount(id); }}
                      className={`glass-control flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                        isSelected
                          ? '!border-accent !bg-accent/15 !text-accent'
                          : 'text-muted hover:text-text'
                      }`}
                    >
                      {isSelected && <Icon name="check" size={14} />}
                      <span>{asString(a.name)}</span>
                      <span className="font-mono text-[10px] opacity-80">
                        ({formatPaise(bal, 'en-IN', 'INR', { decimals: false })})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Amount input */}
            <div className="py-1 text-center">
              <div className="relative inline-flex items-center justify-center">
                <span className="font-mono text-3xl font-medium text-muted mr-1.5">₹</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value.replace(/\D/g, ''))}
                  onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && canSave) void handleSave();
                  }}
                  placeholder="20000"
                  className="money w-52 bg-transparent text-center font-mono text-4xl font-medium text-text outline-none"
                />
              </div>
              <p className="font-mono text-xs text-muted mt-2 tabular">
                ~ {formatPaise(safeDaily, 'en-IN', 'INR', { decimals: false })} a day over {daysInCurrentMonth} days
              </p>
            </div>

            {/* Warning if limit exceeds account balance (Themed in plain brass/gold) */}
            {isOverBalance && parsedPaise > 0 && (
              <div className="rounded-xl border border-accent/40 bg-accent/10 p-3.5 text-xs text-text space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-accent">
                  <Icon name="warning" size={16} className="text-accent" />
                  <span>Limit exceeds available balance</span>
                </div>
                <p className="text-[11px] leading-relaxed text-muted">
                  Monthly limit ({formatPaise(parsedPaise, 'en-IN', 'INR', { decimals: false })}) is greater than the available balance ({formatPaise(selectedAccountBalance, 'en-IN', 'INR', { decimals: false })}) in {selectedAccountName}. You cannot set a limit greater than your available funds.
                </p>
              </div>
            )}

            {/* Quick Presets */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted mb-2">Quick presets</p>
              <div className="flex flex-wrap gap-2">
                {PRESET_LIMITS.map((preset) => {
                  const isSelected = parsedPaise === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => { sound.play('click'); setAmountStr(String(preset / 100)); }}
                      className={`glass-control rounded-full px-3 py-1.5 text-xs font-mono transition ${
                        isSelected
                          ? '!border-accent !bg-accent !text-on-accent font-semibold'
                          : 'text-muted hover:text-text'
                      }`}
                    >
                      {formatPaise(preset, 'en-IN', 'INR', { decimals: false })}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CTA */}
            <div className="pt-2 space-y-2.5">
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
              <button
                type="button"
                onClick={handleSave}
                disabled={!canSave}
                className={`w-full rounded-[14px] py-3 text-sm font-semibold transition active:scale-[0.99] shadow-md ${
                  canSave
                    ? 'glass-fab cursor-pointer'
                    : 'bg-raised text-muted cursor-not-allowed border border-line opacity-60'
                }`}
              >
                {busy
                  ? 'Saving…'
                  : isOverBalance && parsedPaise > 0
                    ? 'Limit exceeds available balance'
                    : 'Save monthly limit'}
              </button>
            </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
