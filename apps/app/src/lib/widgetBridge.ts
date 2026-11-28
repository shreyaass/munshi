import { useCallback, useEffect } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { currentMonthKey, daysLeftInMonth, goalSavedAmount, todayISO } from '@em/core';
import { useTheme } from './theme';
import { addTransaction, useTabRows, useTransactions } from './repo';
import { useSync } from './SyncProvider';
import {
  asBool,
  asNumber,
  asString,
  findOverallBudgetRow,
  monthTotals,
  safeToSpend,
  spentOn,
} from './analytics';
import { resolveGoalIcon } from '../components/GoalCard';
import { rememberPayeeCategory } from './receiptScanner';

interface PendingWidgetEntry {
  direction: 'expense' | 'income';
  amountPaise: number;
  categoryId: string;
  accountId: string;
  date?: string;
  remark?: string;
}

interface MunshiWidgetPlugin {
  updateWidgetState(options: {
    theme: 'dark' | 'light';
    limitLeftPaise: number;
    limitTotalPaise: number;
    safeDailyPaise: number;
    spentTodayPaise: number;
    daysLeft: number;
    percentUsed: number;
    hasLimit: boolean;
    categoriesJson: string;
    accountsJson: string;
    goalsJson: string;
  }): Promise<void>;
  consumePendingEntries(): Promise<{ entries?: PendingWidgetEntry[] }>;
  recognizeSpeech(): Promise<{ transcript?: string }>;
  addListener(
    eventName: 'widgetEntrySaved',
    listenerFunc: () => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

const MunshiWidget = registerPlugin<MunshiWidgetPlugin>('MunshiWidget');

export async function nativeRecognizeSpeech(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const res = await MunshiWidget.recognizeSpeech();
  return res?.transcript?.trim() || null;
}

/**
 * Mirrors Munshi's resolved theme (system | light | dark), live monthly limit metrics,
 * favorite categories, and accounts into the native Android Home-Screen Widget,
 * and drains any entries queued by the Quick-Add floating overlay into Dexie + Google Sheet.
 */
export function useWidgetSync(enabled: boolean): void {
  const { resolved } = useTheme();
  const { syncNow } = useSync();
  const accounts = useTabRows('Accounts');
  const categories = useTabRows('Categories');
  const budgets = useTabRows('Budgets');
  const goalRows = useTabRows('Goals');
  const contributionRows = useTabRows('Contributions');
  const transactions = useTransactions();

  const drainPending = useCallback(async () => {
    if (!enabled || !Capacitor.isNativePlatform()) return;
    try {
      const res = await MunshiWidget.consumePendingEntries();
      const entries = res?.entries ?? [];
      if (entries.length === 0) return;

      for (const e of entries) {
        if (!e.amountPaise || e.amountPaise <= 0 || !e.categoryId || !e.accountId) continue;
        await addTransaction({
          direction: e.direction === 'income' ? 'income' : 'expense',
          amountPaise: Math.round(e.amountPaise),
          categoryId: e.categoryId,
          accountId: e.accountId,
          date: e.date || todayISO(),
          payee: (e.remark ?? '').trim(),
          notes: '',
        });
        if (e.remark?.trim()) {
          await rememberPayeeCategory(e.remark.trim(), e.categoryId);
        }
      }
      void syncNow();
    } catch {
      // Native plugin unavailable on web
    }
  }, [enabled, syncNow]);

  // Drain pending entries on mount, app foreground, and live widget event
  useEffect(() => {
    if (!enabled || !Capacitor.isNativePlatform()) return;
    void drainPending();

    const onVisible = () => {
      if (document.visibilityState === 'visible') void drainPending();
    };
    document.addEventListener('visibilitychange', onVisible);

    let sub: { remove: () => Promise<void> } | null = null;
    void MunshiWidget.addListener('widgetEntrySaved', () => {
      void drainPending();
    })
      .then((handle) => {
        sub = handle;
      })
      .catch(() => {});

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void sub?.remove();
    };
  }, [enabled, drainPending]);

  // Push live theme + limit metrics + categories/accounts to the native Android widget
  useEffect(() => {
    if (!enabled || !Capacitor.isNativePlatform()) return;
    if (accounts === undefined || categories === undefined) return;

    const month = currentMonthKey();
    const today = todayISO();
    const totals = monthTotals(transactions ?? [], month);
    const spentTodayPaise = spentOn(transactions ?? [], today);
    const overallRow = findOverallBudgetRow(budgets ?? []);
    const limitTotalPaise = overallRow ? asNumber(overallRow.amount_paise) : 0;
    const hasLimit = limitTotalPaise > 0;
    const limitLeftPaise = hasLimit ? limitTotalPaise - totals.spent : 0;
    const daysLeft = daysLeftInMonth(month);
    const safeDailyPaise = hasLimit ? safeToSpend(totals.spent, limitTotalPaise, daysLeft) : 0;
    const percentUsed = hasLimit ? Math.max(0, Math.round((totals.spent / limitTotalPaise) * 100)) : 0;

    const activeAccounts = accounts
      .filter((a) => !asBool(a.deleted) && a.active !== false)
      .map((a) => ({
        id: asString(a.id),
        name: asString(a.name),
        bankName: asString(a.bank_name),
        last4: asString(a.last4),
        type: asString(a.type),
      }));

    const activeCats = categories
      .filter((c) => !asBool(c.deleted) && c.active !== false)
      .sort((a, b) => {
        const pinDiff = (b.pinned === true ? 1 : 0) - (a.pinned === true ? 1 : 0);
        if (pinDiff !== 0) return pinDiff;
        const orderDiff = (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
        if (orderDiff !== 0) return orderDiff;
        return asString(a.name).localeCompare(asString(b.name));
      })
      .map((c) => ({
        id: asString(c.id),
        name: asString(c.name),
        icon: asString(c.icon),
        type: asString(c.type) || 'expense',
      }));

    const activeGoals = (goalRows ?? [])
      .filter((g) => !asBool(g.deleted))
      .map((g) => {
        const id = asString(g.id);
        const name = asString(g.name);
        const targetPaise = asNumber(g.target_paise);
        const recurrence = (asString(g.recurrence) || 'once') as 'once' | 'monthly' | 'yearly';
        const priority = asNumber(g.priority) || 1;
        const savedPaise = goalSavedAmount(id, recurrence, contributionRows ?? [], month);
        const percent = targetPaise > 0 ? Math.max(0, Math.min(100, Math.round((savedPaise / targetPaise) * 100))) : 0;
        const resolvedIcon = resolveGoalIcon(name, asString(g.icon));
        return {
          id,
          name,
          iconName: resolvedIcon.icon,
          savedPaise,
          targetPaise,
          percent,
          priority,
          recurrence,
        };
      })
      .sort((a, b) => a.priority - b.priority);

    void MunshiWidget.updateWidgetState({
      theme: resolved,
      limitLeftPaise,
      limitTotalPaise,
      safeDailyPaise,
      spentTodayPaise,
      daysLeft,
      percentUsed,
      hasLimit,
      categoriesJson: JSON.stringify(activeCats),
      accountsJson: JSON.stringify(activeAccounts),
      goalsJson: JSON.stringify(activeGoals),
    }).catch(() => {});
  }, [enabled, resolved, accounts, categories, budgets, goalRows, contributionRows, transactions]);
}
