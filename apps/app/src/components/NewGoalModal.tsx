import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatPaise, goalMonthlyNeed, parseToPaise, todayISO } from '@em/core';
import { ErrorBanner } from './ErrorBanner';
import { Icon } from './Icon';
import { resolveGoalIcon } from './GoalCard';
import { CustomSelect } from './CustomSelect';
import { CustomDatePicker } from './CustomDatePicker';
import { addGoal, setSpendingCap, useTabRows } from '../lib/repo';
import { asBool, asNumber, asString } from '../lib/analytics';
import { useSync } from '../lib/SyncProvider';
import { sound } from '../lib/sound';

interface NewGoalModalProps {
  open: boolean;
  onClose: () => void;
  defaultTab?: 'save' | 'cap';
}

const PRESET_GOAL_ICONS = [
  { name: 'flag', label: 'Goal' },
  { name: 'flight', label: 'Travel' },
  { name: 'smartphone', label: 'Phone' },
  { name: 'laptop', label: 'Laptop' },
  { name: 'two_wheeler', label: 'Bike' },
  { name: 'directions_car', label: 'Car' },
  { name: 'home', label: 'Home' },
  { name: 'shield', label: 'Fund' },
  { name: 'savings', label: 'Wealth' },
  { name: 'diamond', label: 'Jewelry' },
  { name: 'school', label: 'Education' },
  { name: 'beach_access', label: 'Vacation' },
  { name: 'watch', label: 'Watch' },
  { name: 'sports_esports', label: 'Gaming' },
];
const CAP_PRESETS = [15000, 20000, 25000, 30000, 50000];

function detectGoalIcon(name: string): string {
  const resolved = resolveGoalIcon(name);
  return resolved.icon;
}

export function NewGoalModal({ open, onClose, defaultTab = 'save' }: NewGoalModalProps) {
  const { syncNow } = useSync();
  const [tab, setTab] = useState<'save' | 'cap'>(defaultTab);

  // Save for a goal fields
  const [name, setName] = useState('');
  const [targetStr, setTargetStr] = useState('');
  const [recurrence, setRecurrence] = useState<'once' | 'monthly' | 'yearly'>('once');
  const [deadline, setDeadline] = useState('');
  const [linkedAccountId, setLinkedAccountId] = useState('');
  const [priority, setPriority] = useState(1);
  const [icon, setIcon] = useState('🎯');

  // Limit spending fields
  const [capCategory, setCapCategory] = useState('ALL');
  const [capLimitStr, setCapLimitStr] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accountRows = useTabRows('Accounts');
  const categoryRows = useTabRows('Categories');
  const goalRows = useTabRows('Goals');
  const budgetRows = useTabRows('Budgets');

  const liveGoals = useMemo(() => {
    return (goalRows ?? []).filter((g) => !asBool(g.deleted));
  }, [goalRows]);

  // Savings accounts only
  const savingsAccounts = useMemo(() => {
    return (accountRows ?? []).filter((a) => !asBool(a.deleted) && asBool(a.is_savings));
  }, [accountRows]);

  // Categories for caps
  const categories = useMemo(() => {
    return (categoryRows ?? []).filter((c) => !asBool(c.deleted) && asString(c.type) === 'expense');
  }, [categoryRows]);

  useEffect(() => {
    if (open) {
      setName('');
      setTargetStr('');
      setRecurrence('once');
      const nextYear = new Date();
      nextYear.setMonth(nextYear.getMonth() + 2);
      setDeadline(nextYear.toISOString().slice(0, 10));
      setPriority(liveGoals.length + 1);
      setIcon('flag');
      if (savingsAccounts.length > 0) {
        setLinkedAccountId(asString(savingsAccounts[0].id));
      } else if (accountRows && accountRows.length > 0) {
        setLinkedAccountId(asString(accountRows[0].id));
      }
      setCapCategory('ALL');

      // Prefill cap limit from existing overall cap if available
      const overallCap = (budgetRows ?? []).find(
        (b) => !asBool(b.deleted) && (asString(b.category_id) === 'ALL' || asString(b.kind) === 'total'),
      );
      if (overallCap) {
        setCapLimitStr(String(Math.round(asNumber(overallCap.amount_paise) / 100)));
      } else {
        setCapLimitStr('20000');
      }

      setTab(defaultTab);
      setError(null);
    }
  }, [open, liveGoals.length, savingsAccounts, accountRows, defaultTab, budgetRows]);

  // Live per-month need calculation
  const targetPaise = parseToPaise(targetStr) ?? 0;
  const liveNeed = useMemo(() => {
    return goalMonthlyNeed(targetPaise, 0, recurrence, deadline, todayISO());
  }, [targetPaise, recurrence, deadline]);

  const canSaveGoal =
    name.trim() !== '' &&
    targetPaise > 0 &&
    linkedAccountId !== '' &&
    !busy;

  const capLimitPaise = parseToPaise(capLimitStr) ?? 0;
  const canSaveCap = capLimitPaise > 0 && !busy;

  async function handleCreateGoal() {
    if (!canSaveGoal) return;
    setBusy(true);
    setError(null);
    try {
      await addGoal({
        name: name.trim(),
        targetPaise,
        recurrence,
        deadline: recurrence === 'once' ? deadline : undefined,
        priority,
        linkedAccountId,
        icon: icon.trim() || '🎯',
      });
      void syncNow();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create goal. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCap() {
    if (!canSaveCap) return;
    setBusy(true);
    setError(null);
    try {
      await setSpendingCap({
        categoryId: capCategory,
        amountPaise: capLimitPaise,
      });
      void syncNow();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save spending limit. Please try again.');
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
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            className="relative z-10 flex w-full max-w-[440px] max-h-[85dvh] flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-2xl"
          >
            {/* Sticky Header */}
            <div className="shrink-0 flex items-center justify-between border-b border-line/60 px-6 pt-5 pb-4">
              <h2 className="font-display text-2xl font-medium text-text">New goal</h2>
              <button
                type="button"
                onClick={() => { sound.play('click'); onClose(); }}
                className="glass-control flex h-8 w-8 items-center justify-center rounded-full text-muted hover:text-text transition"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="no-scrollbar flex-1 overflow-y-auto px-6 py-4">

            {/* Top Choice Cards */}
            <div className="grid grid-cols-2 gap-3 pb-5">
              <button
                type="button"
                onClick={() => { sound.play('click'); setTab('save'); }}
                className={`tactile-card flex flex-col text-left p-3.5 rounded-2xl border transition ${
                  tab === 'save'
                    ? 'border-accent bg-accent/10 ring-1 ring-accent'
                    : 'border-line bg-raised/50 text-muted hover:border-line/80'
                }`}
                data-ripple="true"
              >
                <Icon name="savings" size={22} className={tab === 'save' ? 'text-accent' : 'text-muted'} />
                <p className="font-semibold text-xs text-text mt-2">Save for a goal</p>
                <p className="text-[10px] text-muted leading-tight mt-0.5">Trip, gadget or a monthly target</p>
              </button>

              <button
                type="button"
                onClick={() => { sound.play('click'); setTab('cap'); }}
                className={`tactile-card flex flex-col text-left p-3.5 rounded-2xl border transition ${
                  tab === 'cap'
                    ? 'border-accent bg-accent/10 ring-1 ring-accent'
                    : 'border-line bg-raised/50 text-muted hover:border-line/80'
                }`}
                data-ripple="true"
              >
                <Icon name="speed" size={22} className={tab === 'cap' ? 'text-accent' : 'text-muted'} />
                <p className="font-semibold text-xs text-text mt-2">Limit spending</p>
                <p className="text-[10px] text-muted leading-tight mt-0.5">Cap a category</p>
              </button>
            </div>

            {tab === 'save' ? (
              <div className="space-y-4">
                {/* Name */}
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      const newName = e.target.value;
                      setName(newName);
                      const detected = detectGoalIcon(newName);
                      if (detected && detected !== 'flag') {
                        setIcon(detected);
                      }
                    }}
                    onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                    placeholder="e.g. Travel fund, Tech upgrade"
                    className="mt-1 w-full rounded-xl border border-line bg-raised px-4 py-2.5 text-sm text-text placeholder:text-muted outline-none focus:border-accent"
                  />
                </div>

                {/* Vector SVG Icon Selection */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Goal Icon
                    </label>
                    <span className="text-[10px] text-muted">Pick a theme vector icon</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-accent/40 bg-accent/15 text-accent shadow-sm">
                      <Icon name={icon} size={24} />
                    </div>
                    <div className="flex-1 text-xs text-muted">
                      Clean vector symbol matching the app's brass theme
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {PRESET_GOAL_ICONS.map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => { sound.play('click'); setIcon(item.name); }}
                        title={item.label}
                        className={`glass-control h-9 w-9 rounded-xl flex items-center justify-center transition ${
                          icon === item.name
                            ? '!bg-accent/25 !border-accent !text-accent ring-1 ring-accent'
                            : 'text-muted hover:text-text'
                        }`}
                      >
                        <Icon name={item.name} size={18} />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target */}
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Target</label>
                  <div className="mt-1 flex items-center rounded-xl border border-line bg-raised px-4 py-2.5 focus-within:border-accent">
                    <span className="font-mono text-muted mr-1">₹</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={targetStr}
                      onChange={(e) => setTargetStr(e.target.value.replace(/[^0-9.]/g, ''))}
                      placeholder="0"
                      className="money w-full bg-transparent font-mono text-base font-medium text-text outline-none"
                    />
                  </div>
                </div>

                {/* How often */}
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">How often</label>
                  <div className="mt-1 flex gap-2">
                    {(['once', 'monthly', 'yearly'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRecurrence(r)}
                        className={`flex-1 rounded-full border py-1.5 text-xs font-medium transition ${
                          recurrence === r
                            ? 'border-accent bg-accent text-on-accent font-semibold'
                            : 'border-line bg-raised text-muted hover:text-text'
                        }`}
                      >
                        {r === 'once' ? 'Once' : r === 'monthly' ? 'Every month' : 'Every year'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Deadline (for once) */}
                {recurrence === 'once' && (
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Deadline</label>
                    <CustomDatePicker
                      value={deadline}
                      onChange={setDeadline}
                      className="mt-1"
                    />
                  </div>
                )}

                {/* Linked savings account */}
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Linked savings account
                  </label>
                  <CustomSelect
                    value={linkedAccountId}
                    onChange={setLinkedAccountId}
                    className="mt-1"
                    options={
                      savingsAccounts.length > 0
                        ? savingsAccounts.map((a) => ({
                            value: asString(a.id),
                            label: asString(a.name),
                            sublabel: a.last4 ? `•• ${a.last4}` : undefined,
                          }))
                        : (accountRows ?? []).map((a) => ({
                            value: asString(a.id),
                            label: asString(a.name),
                          }))
                    }
                  />
                </div>

                {/* Priority */}
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Priority</label>
                  <div className="mt-1 flex items-center justify-between rounded-xl border border-line bg-raised px-4 py-2 text-sm">
                    <span className="font-medium text-text">
                      #{priority} · {name ? `${name} gets filled first` : 'Priority rank'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPriority((p) => Math.max(1, p - 1))}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface text-muted hover:text-text transition"
                      >
                        <Icon name="expand_less" size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPriority((p) => p + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface text-muted hover:text-text transition"
                      >
                        <Icon name="expand_more" size={16} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Need Line */}
                {liveNeed > 0 && (
                  <div className="rounded-xl border border-line bg-raised/70 p-3 text-center">
                    <p className="text-xs text-muted">
                      Needs about{' '}
                      <span className="font-mono font-medium text-accent">
                        {formatPaise(liveNeed, 'en-IN', 'INR', { decimals: false })}
                      </span>{' '}
                      a month
                    </p>
                  </div>
                )}
              </div>
            ) : (
              /* Limit spending form */
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Category</label>
                  <CustomSelect
                    value={capCategory}
                    onChange={setCapCategory}
                    className="mt-1"
                    options={[
                      { value: 'ALL', label: 'Overall (Total monthly spending limit)' },
                      ...categories.map((c) => ({
                        value: asString(c.id),
                        label: asString(c.name),
                        icon: asString(c.icon),
                      })),
                    ]}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Monthly limit
                  </label>
                  <div className="mt-1 flex items-center rounded-xl border border-line bg-raised px-4 py-2.5 focus-within:border-accent">
                    <span className="font-mono text-muted mr-1">₹</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={capLimitStr}
                      onChange={(e) => setCapLimitStr(e.target.value.replace(/[^0-9.]/g, ''))}
                      onFocus={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                      placeholder="0"
                      className="money w-full bg-transparent font-mono text-base font-medium text-text outline-none"
                    />
                  </div>
                </div>

                {/* Quick presets */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {CAP_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => { sound.play('click'); setCapLimitStr(String(preset)); }}
                      className={`glass-control rounded-lg px-2.5 py-1 text-xs font-mono transition ${
                        capLimitStr === String(preset)
                          ? '!border-accent !bg-accent/20 !text-accent font-semibold'
                          : 'text-muted hover:text-text'
                      }`}
                    >
                      ₹{preset.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>
            )}
            </div>

            {/* Sticky Footer */}
            <div className="shrink-0 border-t border-line/60 bg-surface px-6 pt-3.5 pb-5 space-y-2.5">
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
              {tab === 'save' ? (
                <button
                  type="button"
                  onClick={handleCreateGoal}
                  disabled={!canSaveGoal}
                  className={`w-full rounded-xl py-3 text-sm font-semibold transition active:scale-[0.99] ${
                    canSaveGoal
                      ? 'glass-fab shadow-md'
                      : 'bg-raised text-muted cursor-not-allowed border border-line opacity-60'
                  }`}
                >
                  {busy ? 'Creating…' : 'Create goal'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCreateCap}
                  disabled={!canSaveCap}
                  className={`w-full rounded-xl py-3 text-sm font-semibold transition active:scale-[0.99] ${
                    canSaveCap
                      ? 'glass-fab shadow-md'
                      : 'bg-raised text-muted cursor-not-allowed border border-line opacity-60'
                  }`}
                >
                  {busy ? 'Setting…' : 'Set spending limit'}
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
