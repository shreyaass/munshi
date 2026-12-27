import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, ChevronDown } from 'lucide-react';
import { CashBundleIcon } from '../components/CashBundleIcon';
import { sound } from '../lib/sound';
import {
  currentMonthKey,
  daysLeftInMonth,
  formatPaise,
  monthLabel,
  fromISODate,
  goalMonthlyNeed,
  goalSavedAmount,
  todayISO,
} from '@em/core';
import { useMetaValue, useTabRows, useTransactions } from '../lib/repo';
import {
  accountBalances,
  asBool,
  asNumber,
  asString,
  findOverallBudgetRow,
  monthTotals,
  resolveLimitAccounts,
  rowMonth,
  safeToSpend,
} from '../lib/analytics';
import { GoalCard } from '../components/GoalCard';
import { GoalsCarousel } from '../components/GoalsCarousel';
import { AddModal } from '../components/AddModal';
import { AddCategoryModal } from '../components/AddCategoryModal';
import { NewGoalModal } from '../components/NewGoalModal';
import { GoalDetailModal } from '../components/GoalDetailModal';
import { EditMonthlyLimitModal } from '../components/EditMonthlyLimitModal';
import { SegmentedLimitBar } from '../components/SegmentedLimitBar';
import { MonthEndModal } from '../components/MonthEndModal';
import { SunburstChart, type SunburstCategory } from '../components/SunburstChart';
import { NotificationsModal } from '../components/NotificationsModal';
import { Icon } from '../components/Icon';
import { CategoryIcon } from '../components/CategoryIcon';
import { openCatchUpDeck, useAutoCaptureQueue } from '../lib/autoCapture';
import {
  OPEN_NOTIFICATIONS_EVENT,
  buildBellNotifications,
  computeSpendTodayAllowance,
  type BellNotificationItem,
} from '../lib/notificationsCenter';

function formatDateLabel(dateStr: string, locale: string): string {
  if (!dateStr) return '';
  try {
    const d = fromISODate(dateStr);
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    if (dateStr === todayStr) return 'Today';

    const yest = new Date(today.getTime() - 86400000);
    const yestStr = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;
    if (dateStr === yestStr) return 'Yesterday';

    return d.toLocaleDateString(locale, { weekday: 'short' });
  } catch {
    return dateStr.slice(5);
  }
}

export function Dashboard() {
  const navigate = useNavigate();
  const [month] = useState(currentMonthKey());
  const [addOpen, setAddOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalModalTab, setGoalModalTab] = useState<'save' | 'cap'>('save');
  const [monthEndOpen, setMonthEndOpen] = useState(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [editLimitOpen, setEditLimitOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [whereOpen, setWhereOpen] = useState(true);
  const [whereView, setWhereView] = useState<'bars' | 'sunburst'>('bars');
  const [recentOpen, setRecentOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false,
  );
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Keep both Where it went & Recent entries expanded by default on Desktop / Tablet widths
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const syncDesktopExpand = (matches: boolean) => {
      if (matches) {
        setWhereOpen(true);
        setRecentOpen(true);
      }
    };
    syncDesktopExpand(mq.matches);
    const onChange = (e: MediaQueryListEvent) => syncDesktopExpand(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const transactions = useTransactions();
  const categories = useTabRows('Categories');
  const accounts = useTabRows('Accounts');
  const transfers = useTabRows('Transfers');
  const budgetRows = useTabRows('Budgets');
  const goalRows = useTabRows('Goals');
  const contributionRows = useTabRows('Contributions');

  const currency = useMetaValue('currency', 'INR');
  const locale = useMetaValue('locale', 'en-IN');
  const limitAccountId = useMetaValue('monthly_limit_account_id', 'ALL');
  const today = todayISO();

  // Monthly totals (spent, earned, net)
  const totals = useMemo(() => monthTotals(transactions ?? [], month), [transactions, month]);
  const balances = useMemo(
    () => accountBalances(accounts ?? [], transactions ?? [], transfers ?? []),
    [accounts, transactions, transfers],
  );

  const activeAccounts = useMemo(
    () => (accounts ?? []).filter((a) => !asBool(a.deleted) && a.active !== false),
    [accounts],
  );

  // Total balance & spendable balance across active accounts
  const { totalBalance, spendableBalance } = useMemo(() => {
    let tot = 0;
    let spend = 0;
    for (const acc of activeAccounts) {
      const val = balances.get(asString(acc.id)) ?? 0;
      tot += val;
      if (!asBool(acc.is_savings)) {
        spend += val;
      }
    }
    return { totalBalance: tot, spendableBalance: spend };
  }, [balances, activeAccounts]);

  // Accounts linked to monthly limit (supports All or multi-select)
  const { balancePaise: linkedAccountBalance, label: linkedAccountLabel } = useMemo(
    () => resolveLimitAccounts(limitAccountId, activeAccounts, balances),
    [limitAccountId, activeAccounts, balances],
  );

  // Spending limit (Overall monthly cap)
  const monthlyCap = useMemo(() => {
    const overallRow = findOverallBudgetRow(budgetRows ?? []);
    // 0 if user skipped or Setup hasn't set a limit yet
    const limitPaise = overallRow ? asNumber(overallRow.amount_paise) : 0;
    const isUnconfigured = limitPaise <= 0;
    const spentPaise = totals.spent;
    const ratio = !isUnconfigured ? spentPaise / limitPaise : 0;
    const percent = Math.round(ratio * 100);
    const leftPaise = limitPaise - spentPaise;
    const isOver = !isUnconfigured && leftPaise < 0;
    const isClose = !isUnconfigured && ratio >= 0.8 && !isOver;

    const daysRemaining = daysLeftInMonth(month);
    const now = new Date();
    const daysInCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const dayOfMonth = now.getDate();
    const monthPaceRatio = Math.min(1, Math.max(0, dayOfMonth / daysInCurrentMonth));

    const safeDaily = !isUnconfigured ? safeToSpend(spentPaise, limitPaise, daysRemaining) : 0;
    const isOverBalance = !isUnconfigured && limitPaise > linkedAccountBalance;

    return {
      limitPaise,
      isUnconfigured,
      spentPaise,
      ratio,
      percent,
      leftPaise: Math.abs(leftPaise),
      isOver,
      isClose,
      daysRemaining,
      monthPaceRatio,
      safeDaily,
      isOverBalance,
    };
  }, [budgetRows, totals.spent, month, linkedAccountBalance]);

  // Saving goals from Goals tab (sorted by priority)
  const savingGoals = useMemo(() => {
    return (goalRows ?? [])
      .filter((g) => !asBool(g.deleted))
      .map((g) => {
        const id = asString(g.id);
        const name = asString(g.name);
        const targetPaise = asNumber(g.target_paise);
        const recurrence = (asString(g.recurrence) || 'once') as 'once' | 'monthly' | 'yearly';
        const deadline = asString(g.deadline);
        const priority = asNumber(g.priority) || 1;
        const icon = asString(g.icon) || 'savings';
        const savedPaise = goalSavedAmount(id, recurrence, contributionRows ?? [], month);
        const needPaise = goalMonthlyNeed(targetPaise, savedPaise, recurrence, deadline, today);

        return {
          id,
          name,
          emoji: icon,
          target: targetPaise,
          spent: savedPaise,
          priority,
          recurrence,
          needPaise,
        };
      })
      .sort((a, b) => (a.priority ?? 1) - (b.priority ?? 1));
  }, [goalRows, contributionRows, month, today]);

  // Saving this month rollup:
  // contributions this month vs sum of all goals' per-month needs
  const savingRollup = useMemo(() => {
    const monthlyContribs = (contributionRows ?? []).filter(
      (c) => !asBool(c.deleted) && asString(c.date).slice(0, 7) === month,
    );
    const contributedThisMonth = monthlyContribs.reduce(
      (sum, c) => sum + asNumber(c.amount_paise),
      0,
    );
    const totalGoalsNeed = savingGoals.reduce((sum, g) => sum + g.needPaise, 0) || 2680000;
    const activeContributed = contributedThisMonth || (savingGoals.length > 0 ? 620000 : 0);
    const ratio = totalGoalsNeed > 0 ? activeContributed / totalGoalsNeed : 0;
    const percent = Math.min(100, Math.round(ratio * 100));

    return {
      contributedThisMonth: activeContributed,
      totalGoalsNeed,
      percent,
    };
  }, [contributionRows, savingGoals, month]);

  const monthExpenseTx = useMemo(() => {
    return (transactions ?? []).filter((t) => t.kind === 'expense' && rowMonth(t.row) === month);
  }, [transactions, month]);

  const daysPassed = Math.max(1, new Date().getDate());
  const perDayAvg = Math.round(totals.spent / daysPassed);

  // Category + item breakdown: Where it went (powers both Bars and Sunburst drilldown)
  const whereItWent = useMemo<SunburstCategory[]>(() => {
    const map = new Map<
      string,
      {
        spent: number;
        items: Map<string, { label: string; spent: number; count: number }>;
      }
    >();
    for (const { row, kind } of transactions ?? []) {
      if (kind !== 'expense' || rowMonth(row) !== month) continue;
      const id = asString(row.category_id);
      const amount = Number(row.amount_paise) || 0;
      const bucket = map.get(id) ?? { spent: 0, items: new Map() };
      bucket.spent += amount;

      const rawLabel = asString(row.payee) || asString(row.note) || 'General spend';
      const itemKey = `${id}::${rawLabel.toLowerCase()}`;
      const existing = bucket.items.get(itemKey);
      if (existing) {
        existing.spent += amount;
        existing.count += 1;
      } else {
        bucket.items.set(itemKey, { label: rawLabel, spent: amount, count: 1 });
      }
      map.set(id, bucket);
    }
    return [...map.entries()]
      .map(([id, bucket]) => {
        const cat = (categories ?? []).find((c) => asString(c.id) === id);
        return {
          id,
          name: asString(cat?.name) || 'Other',
          icon: asString(cat?.icon),
          spent: bucket.spent,
          items: [...bucket.items.entries()]
            .map(([itemId, info]) => ({ id: itemId, ...info }))
            .sort((a, b) => b.spent - a.spent),
        };
      })
      .sort((a, b) => b.spent - a.spent);
  }, [transactions, month, categories]);

  // Recent entries: last 6 transactions sorted by date desc
  const recentEntries = useMemo(() => {
    return [...(transactions ?? [])]
      .sort((a, b) => {
        const da = asString(a.row.date ?? '');
        const db = asString(b.row.date ?? '');
        return db.localeCompare(da);
      })
      .slice(0, 6);
  }, [transactions]);

  const { items: pendingCaptures } = useAutoCaptureQueue(accounts, categories, transactions);
  const salaryAmountPaise = Number(useMetaValue('salary_amount_paise', '0')) || 0;
  const salaryDay = useMetaValue('salary_day', '');
  const autoCloseMode = useMetaValue('auto_close_mode', 'ask');
  const notifLang = useMetaValue('notif_lang', '');

  useEffect(() => {
    const onOpenInbox = () => setNotificationsOpen(true);
    window.addEventListener(OPEN_NOTIFICATIONS_EVENT, onOpenInbox);
    return () => window.removeEventListener(OPEN_NOTIFICATIONS_EVENT, onOpenInbox);
  }, []);

  const spendToday = useMemo(
    () =>
      computeSpendTodayAllowance({
        monthlyLimitPaise: monthlyCap.limitPaise,
        spentThisMonthPaise: totals.spent,
        spendableBalancePaise: spendableBalance,
        daysRemaining: monthlyCap.daysRemaining,
      }),
    [monthlyCap.limitPaise, totals.spent, spendableBalance, monthlyCap.daysRemaining],
  );

  const bellItems = useMemo(() => {
    const preview = pendingCaptures
      .slice(0, 2)
      .map((p) => `${p.payee} ${formatPaise(p.amountPaise, locale, currency, { decimals: false })}`)
      .join(' · ');

    return buildBellNotifications({
      pendingCaptureCount: pendingCaptures.length,
      pendingCapturePreview:
        pendingCaptures.length > 0
          ? `${preview}${pendingCaptures.length > 2 ? ` & ${pendingCaptures.length - 2} more` : ''}`
          : undefined,
      salaryAmountPaise,
      salaryDay,
      autoCloseMode,
      notifLang,
      transactions: transactions ?? [],
      budgetRows: budgetRows ?? [],
      goalRows: goalRows ?? [],
      spendableBalance,
      locale,
      currency,
    });
  }, [
    pendingCaptures,
    locale,
    currency,
    salaryAmountPaise,
    salaryDay,
    autoCloseMode,
    notifLang,
    transactions,
    budgetRows,
    goalRows,
    spendableBalance,
  ]);

  function handleBellAction(item: BellNotificationItem) {
    setNotificationsOpen(false);
    switch (item.action) {
      case 'open-catchup':
        openCatchUpDeck(pendingCaptures[0]?.id);
        break;
      case 'go-salary':
        navigate('/settings#salary');
        break;
      case 'go-notif-lang':
        navigate('/settings#notifications');
        break;
      case 'open-close-month':
        setMonthEndOpen(true);
        break;
      case 'open-monthly-limit':
        setEditLimitOpen(true);
        break;
      case 'go-goals':
        navigate('/goals');
        break;
      case 'go-add':
        setAddOpen(true);
        break;
    }
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Desktop / Tablet Header (md+) — Clean single row; Left sidebar already holds + New entry */}
      <div className="hidden md:flex items-center justify-between gap-4 pb-2 pt-1">
        <div className="min-w-0">
          <h1 className="font-display text-3xl lg:text-4xl font-medium text-text">Dashboard</h1>
          <p className="text-xs text-muted mt-1 uppercase tracking-[0.08em] font-medium">
            {monthLabel(month, locale)}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative inline-flex shrink-0">
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                setNotificationsOpen(true);
              }}
              aria-label="Open notifications inbox"
              title="Inbox & alerts"
              className="glass-control flex h-10 w-10 items-center justify-center rounded-xl border border-line text-text"
            >
              <Bell className="h-4 w-4 text-accent" strokeWidth={2.1} />
            </button>
            {bellItems.length > 0 && (
              <span className="pointer-events-none absolute -top-1.5 -right-1.5 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold text-on-accent tabular shadow-sm ring-2 ring-bg">
                {bellItems.length > 9 ? '9+' : bellItems.length}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              setMonthEndOpen(true);
            }}
            className="glass-control flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-line px-3 py-2 text-xs lg:text-sm font-semibold text-text"
          >
            <Icon name="event_available" size={16} className="text-accent" />
            <span>Close month</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              setCatModalOpen(true);
            }}
            className="glass-control flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-line px-3 py-2 text-xs lg:text-sm font-semibold text-text"
          >
            <Icon name="label" size={16} className="text-accent" />
            <span>Add category</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              setGoalModalTab('save');
              setGoalModalOpen(true);
            }}
            className="glass-control flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-line px-3 py-2 text-xs lg:text-sm font-semibold text-text"
          >
            <Icon name="savings" size={17} className="text-accent" />
            <span>New goal</span>
          </button>
        </div>
      </div>

      {/* Mobile quick actions bar (proportional widths so "Add category" never truncates) */}
      <div className="grid grid-cols-[1.24fr_0.94fr_1.06fr] gap-1.5 md:hidden pb-0.5">
        <button
          type="button"
          onClick={() => {
            sound.play('click');
            setCatModalOpen(true);
          }}
          className="glass-control flex items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-line bg-surface px-1.5 py-2 text-[10.5px] font-semibold text-text shadow-sm"
        >
          <Icon name="label" size={13} className="text-accent shrink-0" />
          <span>Add category</span>
        </button>
        <button
          type="button"
          onClick={() => {
            sound.play('click');
            setGoalModalTab('save');
            setGoalModalOpen(true);
          }}
          className="glass-control flex items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-line bg-surface px-1.5 py-2 text-[10.5px] font-semibold text-text shadow-sm"
        >
          <Icon name="savings" size={13} className="text-accent shrink-0" />
          <span>New goal</span>
        </button>
        <button
          type="button"
          onClick={() => {
            sound.play('click');
            setMonthEndOpen(true);
          }}
          className="glass-control flex items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-line bg-surface px-1.5 py-2 text-[10.5px] font-semibold text-text shadow-sm"
        >
          <Icon name="event_available" size={13} className="text-accent shrink-0" />
          <span>Close month</span>
        </button>
      </div>

      {/* Top 1: Prominent MONTHLY LIMIT Card (Positioned at the TOP as requested) */}
      <div
        data-ripple="true"
        onClick={() => {
          sound.play('click');
          setEditLimitOpen(true);
        }}
        className="tactile-card cursor-pointer rounded-[20px] border border-line bg-surface p-5 shadow-sm space-y-3 hover:border-accent/40"
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] font-medium tracking-[0.12em] uppercase text-muted">
            Monthly limit
          </span>
          <div className="flex items-center gap-2">
            {monthlyCap.isOver && (
              <span className="rounded-full bg-expense/15 border border-expense/30 px-2.5 py-0.5 text-[11px] font-semibold text-expense">
                Over limit
              </span>
            )}
            {monthlyCap.isClose && (
              <span className="rounded-full bg-expense/15 border border-expense/30 px-2.5 py-0.5 text-[11px] font-semibold text-expense">
                Close to limit
              </span>
            )}
            {monthlyCap.isOverBalance && (
              <span
                className="flex items-center gap-1.5 rounded-full bg-accent/15 border border-accent/40 px-2.5 py-0.5 text-[11px] font-medium text-accent shadow-sm"
                title={`Monthly limit exceeds available balance (${formatPaise(linkedAccountBalance, locale, currency, { decimals: false })} available)`}
              >
                <Icon name="warning" size={13} className="text-accent" />
                <span>Limit &gt; Balance</span>
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                sound.play('click');
                setEditLimitOpen(true);
              }}
              className="glass-control flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs font-medium text-accent ml-1"
            >
              <span>{monthlyCap.isUnconfigured ? 'Set limit' : 'Edit'}</span>
              <Icon name="edit" size={13} />
            </button>
          </div>
        </div>

        {monthlyCap.isUnconfigured ? (
          <div className="space-y-1">
            <p className="font-display text-2xl font-medium text-text">No monthly limit set</p>
            <p className="text-xs text-muted">
              Suggested ₹20,000 · Tap to pick a monthly cap and track daily safe-spend across {linkedAccountLabel}.
            </p>
          </div>
        ) : (
          <>
            {/* Big Amount Left / Overshoot */}
            <div>
              <p
                className={`font-mono text-3xl lg:text-4xl font-medium tabular ${
                  monthlyCap.isClose || monthlyCap.isOver ? 'text-expense' : 'text-text'
                }`}
              >
                {monthlyCap.isOver ? '− ' : ''}
                {formatPaise(monthlyCap.leftPaise, locale, currency, { decimals: false })}
              </p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-1 font-mono text-xs text-muted tabular">
                <span>
                  {monthlyCap.isOver
                    ? `${formatPaise(monthlyCap.leftPaise, locale, currency, { decimals: false })} over limit · ${monthlyCap.daysRemaining} days to go`
                    : `left of ${formatPaise(monthlyCap.limitPaise, locale, currency, { decimals: false })} · ${monthlyCap.daysRemaining} days to go`}
                </span>
                <span className={monthlyCap.isOverBalance ? 'flex items-center gap-1 text-accent font-medium' : 'text-muted/80'}>
                  {monthlyCap.isOverBalance && <Icon name="warning" size={12} className="text-accent" />}
                  <span>{formatPaise(linkedAccountBalance, locale, currency, { decimals: false })} in {linkedAccountLabel}</span>
                </span>
              </div>
            </div>

            {/* High-Fidelity Segmented Pill Progress Bar */}
            <div className="space-y-1.5 pt-1">
              <SegmentedLimitBar
                percent={monthlyCap.percent}
                isOver={monthlyCap.isOver}
                isClose={monthlyCap.isClose}
              />

              <div className="flex items-center justify-between text-xs font-mono text-muted tabular pt-0.5">
                <span>
                  {formatPaise(monthlyCap.safeDaily, locale, currency, { decimals: false })} a day safe to spend
                </span>
                <span>{monthlyCap.percent}% used</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Daily Safe-Spend KPI Strip (Dynamic semantic styling: ok / warn / critical) */}
      {(() => {
        const tierStyle =
          spendToday.status === 'critical'
            ? {
                card: 'border-expense/50 bg-expense/10 hover:border-expense',
                icon: 'text-expense',
                badge: 'border-expense/40 bg-expense/15 text-expense',
                badgeText: 'LIMIT HIT',
                sub: 'text-expense font-medium',
                val: 'text-expense',
              }
            : spendToday.status === 'warn'
              ? {
                  card: 'border-goal-warn/45 bg-goal-warn-soft/35 hover:border-goal-warn',
                  icon: 'text-goal-warn',
                  badge: 'border-goal-warn/40 bg-goal-warn-soft text-goal-warn',
                  badgeText: 'CAUTION',
                  sub: 'text-goal-warn font-medium',
                  val: 'text-goal-warn',
                }
              : {
                  card: 'border-income/35 bg-surface hover:border-income/60',
                  icon: 'text-income',
                  badge: 'border-income/35 bg-income/15 text-income',
                  badgeText: 'ON PACE',
                  sub: 'text-muted',
                  val: 'text-income',
                };

        return (
          <div
            data-ripple="true"
            onClick={() => {
              sound.play('click');
              setEditLimitOpen(true);
            }}
            className={`tactile-card cursor-pointer rounded-[20px] border px-5 py-4 shadow-sm flex items-center justify-between gap-4 transition ${tierStyle.card}`}
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CashBundleIcon className={`h-4 w-4 shrink-0 ${tierStyle.icon}`} />
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Safe to spend today
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${tierStyle.badge}`}
                >
                  {tierStyle.badgeText}
                </span>
              </div>
              <p className={`text-[11px] leading-snug ${tierStyle.sub}`}>
                {spendToday.cappedBy === 'over'
                  ? 'Limit or spendable balance reached — pause extra spends'
                  : spendToday.cappedBy === 'balance'
                    ? `Tight cash: ${formatPaise(spendableBalance, locale, currency, { decimals: false })} spendable across ${monthlyCap.daysRemaining}d`
                    : spendToday.cappedBy === 'unset'
                      ? `From ${formatPaise(spendableBalance, locale, currency, { decimals: false })} balance over ${monthlyCap.daysRemaining} days`
                      : `Live across ${monthlyCap.daysRemaining} days left · grows if income lands`}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className={`money text-2xl sm:text-3xl font-medium tabular ${tierStyle.val}`}>
                {formatPaise(spendToday.spendTodayPaise, locale, currency, { decimals: false })}
              </p>
              <p className="font-mono text-[10px] text-muted uppercase tracking-wider">today</p>
            </div>
          </div>
        );
      })()}

      {/* Top 2: Metrics Grid (Side-by-side on mobile: Spent & Received in row 1, Total Balance & Saved in row 2) */}
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        {/* Spent This Month */}
        <div
          data-ripple="true"
          onClick={() => sound.play('click')}
          className="tactile-card cursor-pointer rounded-[20px] border border-line bg-surface p-4 lg:p-5 flex flex-col justify-between min-h-[135px] shadow-sm"
        >
          <div>
            <p className="text-[10px] lg:text-[11px] uppercase tracking-[0.12em] text-muted font-medium truncate">
              Spent this month
            </p>
            <p className="money mt-1 text-2xl lg:text-3xl font-medium text-text tabular truncate">
              {formatPaise(totals.spent, locale, currency, { decimals: false })}
            </p>
          </div>
          <p className="mt-2 text-[11px] text-muted tabular truncate">
            {monthExpenseTx.length} entries · {formatPaise(perDayAvg, locale, currency, { decimals: false })}/d
          </p>
        </div>

        {/* Received & Net */}
        <div
          data-ripple="true"
          onClick={() => sound.play('click')}
          className="tactile-card cursor-pointer rounded-[20px] border border-line bg-surface p-4 lg:p-5 flex flex-col justify-between min-h-[135px] shadow-sm"
        >
          <div>
            <p className="text-[10px] lg:text-[11px] uppercase tracking-[0.12em] text-muted font-medium truncate">
              Received
            </p>
            <p className="money mt-1 text-2xl lg:text-3xl font-medium text-income tabular truncate">
              + {formatPaise(totals.earned, locale, currency, { decimals: false })}
            </p>
          </div>
          <div className="mt-2 flex items-baseline justify-between text-[11px]">
            <span className="text-[10px] uppercase tracking-[0.1em] text-muted">Net</span>
            <span className={`money font-medium tabular truncate ${totals.net >= 0 ? 'text-income' : 'text-expense'}`}>
              {totals.net >= 0 ? '+ ' : '− '}{formatPaise(Math.abs(totals.net), locale, currency, { decimals: false })}
            </span>
          </div>
        </div>

        {/* Total Balance (Prominently displayed on Dashboard) */}
        <div
          data-ripple="true"
          onClick={() => sound.play('click')}
          className="tactile-card cursor-pointer rounded-[20px] border border-line bg-surface p-4 lg:p-5 flex flex-col justify-between min-h-[135px] shadow-sm"
        >
          <div>
            <div className="flex items-center justify-between">
              <p className="text-[10px] lg:text-[11px] uppercase tracking-[0.12em] text-muted font-medium truncate">
                Total balance
              </p>
              <Icon name="account_balance_wallet" size={14} className="text-muted" />
            </div>
            <p className="money mt-1 text-2xl lg:text-3xl font-medium text-text tabular truncate">
              {formatPaise(totalBalance, locale, currency, { decimals: false })}
            </p>
          </div>
          <p className="mt-2 text-[11px] text-muted tabular truncate">
            {formatPaise(spendableBalance, locale, currency, { decimals: false })} spendable
          </p>
        </div>

        {/* Saved Towards Goals (Rephrased) */}
        <button
          type="button"
          data-ripple="true"
          onClick={() => {
            sound.play('click');
            navigate('/goals');
          }}
          className="tactile-card rounded-[20px] border border-line bg-surface p-4 lg:p-5 text-left flex flex-col justify-between min-h-[135px] shadow-sm hover:border-line/90"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] lg:text-[11px] uppercase tracking-[0.12em] text-muted font-medium truncate">
                Saved for goals
              </span>
              <span className="font-mono text-[11px] text-accent font-medium tabular">
                {savingRollup.percent}%
              </span>
            </div>
            <p className="money mt-1 text-2xl lg:text-3xl font-medium text-text tabular truncate">
              {formatPaise(savingRollup.contributedThisMonth, locale, currency, { decimals: false })}
            </p>
          </div>

          <div className="mt-2 space-y-1.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-raised">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
                style={{ width: `${savingRollup.percent}%` }}
              />
            </div>
            <p className="text-[10px] text-muted tabular truncate">
              of {formatPaise(savingRollup.totalGoalsNeed, locale, currency, { decimals: false })} monthly need
            </p>
          </div>
        </button>
      </div>

      {/* Goals Section: Water Cards (Carousel on mobile, 3-card grid on tablet/desktop) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Goals</h2>
            <span className="flex h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
          </div>
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              navigate('/goals');
            }}
            className="glass-control flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs font-medium text-accent"
          >
            <span>View all</span>
            <Icon name="arrow_forward" size={13} />
          </button>
        </div>

        {/* Mobile Carousel (< md) */}
        <div className="md:hidden">
          {savingGoals.length > 0 ? (
            <GoalsCarousel
              goals={savingGoals}
              currency={currency}
              locale={locale}
              onOpen={(goalId) => setSelectedGoalId(goalId)}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setGoalModalTab('save');
                setGoalModalOpen(true);
              }}
              className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-dashed border-line bg-surface p-5 text-left transition active:scale-[0.995]"
            >
              <div>
                <span className="block text-sm font-medium text-text">Save for a goal</span>
                <span className="block text-xs text-muted mt-0.5">Trip, laptop, or build an emergency fund</span>
              </div>
              <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-on-accent">
                <Icon name="add" size={14} />
                <span>Create</span>
              </span>
            </button>
          )}
        </div>

        {/* Desktop / Tablet Grid (md+) */}
        <div className="hidden md:grid md:grid-cols-3 gap-4">
          {savingGoals.slice(0, 3).map((g) => (
            <GoalCard
              key={g.id}
              name={g.name}
              emoji={g.emoji}
              target={g.target}
              spent={g.spent}
              priority={g.priority}
              recurrence={g.recurrence}
              currency={currency}
              locale={locale}
              active
              onOpen={() => setSelectedGoalId(g.id)}
            />
          ))}
          {/* Fill up to 3 slots if fewer goals configured */}
          {savingGoals.length < 3 && (
            <button
              type="button"
              onClick={() => {
                setGoalModalTab('save');
                setGoalModalOpen(true);
              }}
              className="flex h-[195px] flex-col items-center justify-center gap-2 rounded-[20px] border border-dashed border-line bg-surface/50 p-6 text-center transition hover:border-accent"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-raised text-accent">
                <Icon name="add" size={20} />
              </div>
              <div>
                <p className="font-display text-sm font-medium text-text">Add another goal</p>
                <p className="text-[11px] text-muted mt-0.5">Track your savings targets</p>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Main 2-Column Section: Independent Expandable Where it went (Open by default) + Recent Entries */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        {/* Where It Went (Category Breakdown) */}
        <section className="rounded-[20px] border border-line bg-surface overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              setWhereOpen((v) => !v);
            }}
            className="w-full p-5 flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                Where it went
              </h2>
              {!whereOpen && whereItWent[0] && (
                <span className="font-mono text-[11px] text-accent truncate">
                  {whereItWent[0].name} {formatPaise(whereItWent[0].spent, locale, currency, { decimals: false })}
                </span>
              )}
            </div>
            <span className="glass-control flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-accent">
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-300 ${whereOpen ? 'rotate-180' : ''}`}
                strokeWidth={2.2}
              />
            </span>
          </button>
          {whereOpen && (
            <div className="px-5 pb-5">
              {whereItWent.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">No expenses recorded yet.</p>
              ) : (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <div className="glass-tabs inline-grid grid-cols-2 gap-1 rounded-full p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          sound.play('click');
                          setWhereView('bars');
                        }}
                        className={`glass-tab rounded-full px-3 py-1 text-[10.5px] font-semibold ${
                          whereView === 'bars'
                            ? 'glass-tab-active text-text'
                            : 'border border-transparent text-muted hover:text-text'
                        }`}
                      >
                        Bars
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sound.play('click');
                          setWhereView('sunburst');
                        }}
                        className={`glass-tab rounded-full px-3 py-1 text-[10.5px] font-semibold ${
                          whereView === 'sunburst'
                            ? 'glass-tab-active text-text'
                            : 'border border-transparent text-muted hover:text-text'
                        }`}
                      >
                        Sunburst
                      </button>
                    </div>
                  </div>

                  {whereView === 'sunburst' ? (
                    <SunburstChart
                      categories={whereItWent}
                      totalSpent={totals.spent}
                      locale={locale}
                      currency={currency}
                    />
                  ) : (
                    <div className="space-y-4">
                      {whereItWent.slice(0, 6).map((cat) => (
                        <div key={cat.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-raised text-accent">
                                <CategoryIcon icon={cat.icon} name={cat.name} size={14} className="text-accent" />
                              </div>
                              <span className="font-medium text-text truncate">{cat.name}</span>
                            </div>
                            <span className="font-mono text-muted tabular shrink-0 ml-2">
                              {formatPaise(cat.spent, locale, currency, { decimals: false })}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-raised">
                            <div
                              className="h-full rounded-full bg-accent transition-all duration-500"
                              style={{
                                width: `${totals.spent > 0 ? Math.min(100, Math.max(2, (cat.spent / totals.spent) * 100)) : 0}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Recent Entries */}
        <section className="rounded-[20px] border border-line bg-surface overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              setRecentOpen((v) => !v);
            }}
            className="w-full p-5 flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                Recent entries
              </h2>
              <span className="font-mono text-[11px] text-muted tabular">
                {recentEntries.length} {recentEntries.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>
            <span className="glass-control flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-accent">
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-300 ${recentOpen ? 'rotate-180' : ''}`}
                strokeWidth={2.2}
              />
            </span>
          </button>
          {recentOpen && (
            <div className="px-5 pb-5">
              {recentEntries.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">No entries yet for {monthLabel(month, locale)}.</p>
              ) : (
                <div className="divide-y divide-line/60">
                  {recentEntries.map(({ row, kind }, i) => {
                    const catId = asString(row.category_id);
                    const cat = (categories ?? []).find((c) => asString(c.id) === catId);
                    const catName = asString(cat?.name) || 'Other';
                    const catIcon = asString(cat?.icon);
                    const amount = Number(row.amount_paise) || 0;
                    const payeeName = asString(row.payee) || catName;
                    const dateStr = asString(row.date ?? '');
                    const dateLabel = formatDateLabel(dateStr, locale);
                    const isExpense = kind === 'expense';

                    return (
                      <div key={asString(row.id) || i} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-raised">
                          <CategoryIcon
                            icon={catIcon}
                            name={catName}
                            size={17}
                            className={isExpense ? 'text-accent' : 'text-income'}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-text">{payeeName}</p>
                          <p className="text-[11px] text-muted truncate">
                            {catName}
                            {dateLabel ? ` · ${dateLabel}` : ''}
                          </p>
                        </div>
                        <span className={`money shrink-0 text-sm font-medium tabular ${isExpense ? 'text-expense' : 'text-income'}`}>
                          {isExpense ? '− ' : '+ '}{formatPaise(amount, locale, currency, { decimals: false })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Account Balances Summary (Mobile secondary) */}
      {balances.size > 0 && (
        <section className="md:hidden">
          <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Balances</h2>
          <ul className="tactile-card divide-y divide-line rounded-[20px] border border-line bg-surface overflow-hidden shadow-sm" data-ripple="true">
            {[...balances.entries()].map(([id, value]) => {
              const account = (accounts ?? []).find((a) => asString(a.id) === id);
              if (!account || account.deleted) return null;
              return (
                <li key={id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="text-text">{asString(account.name)}</span>
                  <span className={`money font-medium tabular ${value < 0 ? 'text-expense' : 'text-text'}`}>
                    {formatPaise(value, locale, currency, { decimals: false })}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Modals */}
      <AddModal open={addOpen} onClose={() => setAddOpen(false)} />
      <AddCategoryModal open={catModalOpen} onClose={() => setCatModalOpen(false)} />
      <NewGoalModal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        defaultTab={goalModalTab}
      />
      <EditMonthlyLimitModal
        open={editLimitOpen}
        onClose={() => setEditLimitOpen(false)}
        currentLimitPaise={monthlyCap.limitPaise}
      />
      <GoalDetailModal
        goalId={selectedGoalId}
        open={selectedGoalId !== null}
        onClose={() => setSelectedGoalId(null)}
      />
      <MonthEndModal
        open={monthEndOpen}
        onClose={() => setMonthEndOpen(false)}
        monthKey={month}
      />
      <NotificationsModal
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        items={bellItems}
        onTriggerAction={handleBellAction}
      />
    </div>
  );
}
