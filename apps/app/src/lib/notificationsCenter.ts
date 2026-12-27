import { formatPaise, todayISO } from '@em/core';
import { asBool, asNumber, asString, findOverallBudgetRow, monthTotals, safeToSpend } from './analytics';
import { currentMonthKey, daysLeftInMonth, type Row } from '@em/core';
import {
  getCustomCatalogEntriesForTime,
  resolveCatalogNotification,
} from './notificationsCatalog';

export const OPEN_NOTIFICATIONS_EVENT = 'munshi:open-notifications';

export function openNotificationsCenter() {
  window.dispatchEvent(new CustomEvent(OPEN_NOTIFICATIONS_EVENT));
}

export type NotifLanguage = 'en' | 'hinglish' | 'mr';

export type BellActionKind =
  | 'open-catchup'
  | 'go-salary'
  | 'go-notif-lang'
  | 'open-close-month'
  | 'open-monthly-limit'
  | 'go-goals'
  | 'go-add';

export interface BellNotificationItem {
  id: string;
  tone: 'accent' | 'income' | 'expense' | 'neutral';
  badge: string;
  title: string;
  body: string;
  cta: string;
  action: BellActionKind;
}

export interface BellBuildParams {
  pendingCaptureCount: number;
  pendingCapturePreview?: string;
  salaryAmountPaise: number;
  salaryDay: string; // '' | '1'..'28' | 'last'
  autoCloseMode: string;
  notifLang?: string; // '' | 'en' | 'hinglish' | 'mr'
  transactions: { row: Row; kind: 'expense' | 'income' }[];
  budgetRows: Row[];
  goalRows: Row[];
  spendableBalance: number;
  locale: string;
  currency: string;
}

/**
 * Computes live Spend Today allowance based on remaining Monthly Limit
 * AND Spendable Balance (so incoming income boosts balance headroom, while monthly limit paces safely).
 */
export function computeSpendTodayAllowance(params: {
  monthlyLimitPaise: number;
  spentThisMonthPaise: number;
  spendableBalancePaise: number;
  daysRemaining: number;
}): {
  spendTodayPaise: number;
  cappedBy: 'limit' | 'balance' | 'over' | 'unset';
  status: 'ok' | 'warn' | 'critical';
  remainingHeadroomPaise: number;
} {
  const { monthlyLimitPaise, spentThisMonthPaise, spendableBalancePaise, daysRemaining } = params;
  const days = Math.max(1, daysRemaining);

  if (monthlyLimitPaise <= 0) {
    if (spendableBalancePaise <= 0) {
      return { spendTodayPaise: 0, cappedBy: 'over', status: 'critical', remainingHeadroomPaise: 0 };
    }
    return {
      spendTodayPaise: Math.floor(spendableBalancePaise / days),
      cappedBy: 'unset',
      status: 'ok',
      remainingHeadroomPaise: spendableBalancePaise,
    };
  }

  const limitLeft = Math.max(0, monthlyLimitPaise - spentThisMonthPaise);
  if (limitLeft === 0 || spendableBalancePaise <= 0) {
    return { spendTodayPaise: 0, cappedBy: 'over', status: 'critical', remainingHeadroomPaise: 0 };
  }

  const effectiveRemaining = Math.min(limitLeft, spendableBalancePaise);
  const cappedBy = spendableBalancePaise < limitLeft ? 'balance' : 'limit';
  const daily = safeToSpend(monthlyLimitPaise - effectiveRemaining, monthlyLimitPaise, days);
  const ratioUsed = spentThisMonthPaise / monthlyLimitPaise;
  const baselineDaily = monthlyLimitPaise / 30;
  const isTight = cappedBy === 'balance' || ratioUsed >= 0.8 || daily < baselineDaily * 0.6;

  return {
    spendTodayPaise: daily,
    cappedBy,
    status: isTight ? 'warn' : 'ok',
    remainingHeadroomPaise: effectiveRemaining,
  };
}

/** Resolves fraction (0..1) of the user's current salary cycle elapsed based on salaryDay (or calendar month if unset). */
function salaryCycleElapsedRatio(salaryDay: string, now: Date): number {
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const anchorDay =
    !salaryDay || salaryDay === '1'
      ? 1
      : salaryDay === 'last'
        ? lastDay
        : Math.min(lastDay, Math.max(1, parseInt(salaryDay, 10) || 1));

  const dom = now.getDate();
  if (anchorDay === 1) {
    return Math.min(1, Math.max(0, dom / lastDay));
  }
  const daysSincePayday = dom >= anchorDay ? dom - anchorDay + 1 : lastDay - anchorDay + dom + 1;
  return Math.min(1, Math.max(0, daysSincePayday / lastDay));
}

function resolveLang(raw?: string): NotifLanguage {
  if (raw === 'hinglish' || raw === 'mr') return raw;
  return 'en';
}

/** Builds prioritized open items & Zomato-style playful localized alerts for the Dashboard Bell Center. */
export function buildBellNotifications(params: BellBuildParams): BellNotificationItem[] {
  const items: BellNotificationItem[] = [];
  const month = currentMonthKey();
  const today = todayISO();
  const now = new Date();
  const dayOfMonth = now.getDate();
  const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const lang = resolveLang(params.notifLang);

  // 1. Detected auto-captured entries waiting for swipe review
  if (params.pendingCaptureCount > 0) {
    items.push({
      id: 'pending-captures',
      tone: 'accent',
      badge: `${params.pendingCaptureCount} NEW`,
      title: `${params.pendingCaptureCount} detected ${params.pendingCaptureCount === 1 ? 'entry' : 'entries'} waiting`,
      body: params.pendingCapturePreview || 'Swipe right to save or left to skip.',
      cta: 'Review deck',
      action: 'open-catchup',
    });
  }

  // 2. Notification language picker onboarding nudge (shown until explicitly selected in Settings)
  if (!params.notifLang) {
    const pick = resolveCatalogNotification('notif-lang-setup', lang);
    if (pick) items.push(pick);
  }

  // 3. Salary & Payday reminder setup / Day-before close check
  if (!params.salaryDay || params.salaryAmountPaise <= 0) {
    const sal = resolveCatalogNotification('salary-setup', lang);
    if (sal) items.push(sal);
  } else {
    const targetDay =
      params.salaryDay === 'last'
        ? lastDayOfMonth
        : Math.min(lastDayOfMonth, Math.max(1, parseInt(params.salaryDay, 10) || 1));

    const daysUntilPayday =
      targetDay >= dayOfMonth ? targetDay - dayOfMonth : lastDayOfMonth - dayOfMonth + targetDay;

    const totals = monthTotals(params.transactions, month);
    const surplus = Math.max(0, totals.earned - totals.spent);

    if (daysUntilPayday === 1) {
      const id = surplus > 0 ? 'payday-tomorrow' : 'payday-tomorrow-clean';
      const item = resolveCatalogNotification(id, lang, {
        surplus: formatPaise(surplus, params.locale, params.currency, { decimals: false }),
      });
      if (item) items.push(item);
    } else if (daysUntilPayday === 0) {
      const item = resolveCatalogNotification('payday-today', lang, {
        salary: formatPaise(params.salaryAmountPaise, params.locale, params.currency, { decimals: false }),
      });
      if (item) items.push(item);
    }
  }

  // 4. Daily Spendable + Pace-Aware Monthly Limit Check (from NOTIFICATIONS.md)
  const overallRow = findOverallBudgetRow(params.budgetRows);
  const limitPaise = overallRow ? asNumber(overallRow.amount_paise) : 0;
  const totals = monthTotals(params.transactions, month);

  if (limitPaise <= 0) {
    const setLim = resolveCatalogNotification('set-limit', lang);
    if (setLim) items.push(setLim);
  } else {
    const ratio = totals.spent / limitPaise;
    const pct = Math.round(ratio * 100);
    const daysLeft = daysLeftInMonth(month);
    const cycleElapsed = salaryCycleElapsedRatio(params.salaryDay, now);
    const daysElapsed = Math.max(1, Math.round(cycleElapsed * 30));
    const spendToday = computeSpendTodayAllowance({
      monthlyLimitPaise: limitPaise,
      spentThisMonthPaise: totals.spent,
      spendableBalancePaise: params.spendableBalance,
      daysRemaining: daysLeft,
    });
    const spendFmt = formatPaise(spendToday.spendTodayPaise, params.locale, params.currency, { decimals: false });
    const vars = {
      spendToday: spendFmt,
      daysLeft,
      daysElapsed,
      pct,
      overBy: formatPaise(Math.max(0, totals.spent - limitPaise), params.locale, params.currency, { decimals: false }),
    };

    const brief = resolveCatalogNotification(
      spendToday.cappedBy === 'over' ? 'spend-today-over' : 'spend-today',
      lang,
      vars,
      {
        tone: spendToday.status === 'critical' ? 'expense' : spendToday.status === 'warn' ? 'accent' : 'income',
        badge: spendToday.status === 'critical' ? 'LIMIT HIT' : spendToday.status === 'warn' ? 'CAUTION' : 'SPEND TODAY',
      },
    );
    if (brief) items.push(brief);

    if (ratio >= 1) {
      const over = resolveCatalogNotification('limit-100', lang, vars);
      if (over) items.push(over);
    } else if (ratio >= 0.8) {
      const warn = resolveCatalogNotification('limit-80', lang, vars);
      if (warn) items.push(warn);
    } else if (ratio >= 0.5 && cycleElapsed < 0.4) {
      const early = resolveCatalogNotification('limit-50-early', lang, vars);
      if (early) items.push(early);
    } else if (ratio >= 0.5 && cycleElapsed >= 0.4 && cycleElapsed <= 0.65) {
      const fair = resolveCatalogNotification('limit-50-fair', lang, vars);
      if (fair) items.push(fair);
    }
  }

  // 5. Zero entries logged today (evening) or no goals set
  const hasEntryToday = params.transactions.some((t) => asString(t.row.date) === today);
  if (!hasEntryToday && now.getHours() >= 18) {
    const chk = resolveCatalogNotification('no-entry-today', lang);
    if (chk) items.push(chk);
  }

  const liveGoals = params.goalRows.filter((g) => !asBool(g.deleted));
  if (liveGoals.length === 0) {
    const fg = resolveCatalogNotification('first-goal', lang);
    if (fg) items.push(fg);
  }

  // 6. Any user-added custom scheduled entries in NOTIFICATIONS.md matching this time window
  for (const custom of getCustomCatalogEntriesForTime(now)) {
    const built = resolveCatalogNotification(custom.id, lang);
    if (built) items.push(built);
  }

  return items;
}
