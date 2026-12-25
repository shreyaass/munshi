import { useCallback, useEffect, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  isAlreadyLoggedCapture,
  suggestStatementCategoryId,
  todayISO,
  type PendingCaptureItem,
} from '@em/core';
import { db } from './db';
import { addTransaction, softDelete } from './repo';
import { rememberPayeeCategory } from './receiptScanner';
import { loadPayeeCategoryMemory, toExistingStatementTxs, toStatementCategories } from './statementReader';
import type { Tx } from './analytics';

export type AutoCaptureMode = 'live_and_digest' | 'digest_only';

export interface AutoCaptureStatus {
  supported: boolean;
  automationReady?: boolean;
  listenerEnabled: boolean;
  notificationsGranted: boolean;
  enabled: boolean;
  mode: AutoCaptureMode;
  digestHour: number;
  digestMinute: number;
  pendingCount: number;
}

interface NativePendingCaptureRaw {
  id: string;
  sourceApp?: string;
  sourceLabel?: string;
  direction?: 'expense' | 'income';
  amountPaise?: number;
  date?: string;
  payee?: string;
  notes?: string;
  categoryId?: string;
  accountId?: string;
  referenceId?: string | null;
  rawText?: string;
  detectedAtMs?: number;
}

interface AutoCapturePluginInterface {
  getStatus(): Promise<AutoCaptureStatus>;
  getPendingCaptures(): Promise<{ items?: NativePendingCaptureRaw[] }>;
  resolvePendingCapture(options: { id: string; action: 'confirm' | 'discard' }): Promise<void>;
  clearPendingCaptures(): Promise<void>;
  consumeLaunchTarget(): Promise<{ openCatchUp?: boolean; focusId?: string }>;
  consumeConnectTarget(): Promise<{ uri?: string }>;
  setPreferences(options: {
    enabled: boolean;
    mode: AutoCaptureMode;
    digestHour: number;
    digestMinute: number;
  }): Promise<AutoCaptureStatus>;
  openNotificationAccessSettings(): Promise<void>;
  openInChrome(options: { url: string }): Promise<void>;
  openAppInfoSettings(): Promise<void>;
  requestPostNotificationsPermission(): Promise<{ granted?: boolean }>;
  addListener(
    eventName: 'pendingCapturesChanged' | 'openCatchUpRequested' | 'connectRequested',
    listenerFunc: (data: { openCatchUp?: boolean; focusId?: string; uri?: string }) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

export const AutoCapture = registerPlugin<AutoCapturePluginInterface>('AutoCapture');

const WEB_QUEUE_KEY = 'autocapture_pending_web_v1';
const CHANGED_EVENT = 'munshi-autocapture-changed';
export const OPEN_CATCHUP_EVENT = 'munshi-open-catchup';

function emitChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHANGED_EVENT));
  }
}

export function openCatchUpDeck(focusId?: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_CATCHUP_EVENT, { detail: { focusId: focusId ?? '' } }));
  }
}

async function readWebQueue(): Promise<PendingCaptureItem[]> {
  try {
    const row = await db.meta.get(WEB_QUEUE_KEY);
    if (!row?.value) return [];
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? (parsed as PendingCaptureItem[]) : [];
  } catch {
    return [];
  }
}

async function writeWebQueue(items: PendingCaptureItem[]): Promise<void> {
  await db.meta.put({ key: WEB_QUEUE_KEY, value: JSON.stringify(items) });
  emitChanged();
}

export async function loadAutoCaptureStatus(): Promise<AutoCaptureStatus> {
  if (!Capacitor.isNativePlatform()) {
    const webItems = await readWebQueue();
    return {
      supported: false,
      listenerEnabled: false,
      notificationsGranted: false,
      enabled: false,
      mode: 'live_and_digest',
      digestHour: 21,
      digestMinute: 0,
      pendingCount: webItems.length,
    };
  }
  try {
    return await AutoCapture.getStatus();
  } catch {
    return {
      supported: false,
      listenerEnabled: false,
      notificationsGranted: false,
      enabled: false,
      mode: 'live_and_digest',
      digestHour: 21,
      digestMinute: 0,
      pendingCount: 0,
    };
  }
}

export async function loadPendingCaptureQueue(
  categories: Array<Record<string, unknown>> | undefined,
  transactions: Tx[] | undefined,
  defaultAccountId: string,
): Promise<PendingCaptureItem[]> {
  let rawItems: NativePendingCaptureRaw[] = [];
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await AutoCapture.getPendingCaptures();
      rawItems = res?.items ?? [];
    } catch {
      rawItems = [];
    }
  } else {
    rawItems = await readWebQueue();
  }

  if (rawItems.length === 0) return [];

  const catLites = toStatementCategories(categories);
  const existing = toExistingStatementTxs(transactions);
  const payeeMem = await loadPayeeCategoryMemory();

  const out: PendingCaptureItem[] = [];
  for (const r of rawItems) {
    const direction = r.direction === 'income' ? 'income' : 'expense';
    const amountPaise = Number(r.amountPaise) || 0;
    if (!r.id || amountPaise <= 0) continue;

    const payee = (r.payee ?? '').trim() || (direction === 'income' ? 'Incoming credit' : 'Payment');
    const rawText = (r.rawText ?? '').trim();
    const accountId = (r.accountId ?? '').trim() || defaultAccountId;
    const date = (r.date ?? '').trim() || todayISO();
    const referenceId = (r.referenceId ?? '').trim() || null;

    if (
      isAlreadyLoggedCapture(
        { date, direction, amountPaise, accountId, referenceId },
        existing,
      )
    ) {
      // Silently clean up items already logged via widget / statement / manual entry
      if (Capacitor.isNativePlatform()) {
        void AutoCapture.resolvePendingCapture({ id: r.id, action: 'discard' }).catch(() => {});
      }
      continue;
    }

    const catValid = r.categoryId && catLites.some((c) => c.id === r.categoryId && c.type === direction);
    const categoryId = catValid
      ? r.categoryId!
      : suggestStatementCategoryId(payee, rawText, direction, catLites, payeeMem);

    out.push({
      id: r.id,
      sourceApp: r.sourceApp ?? 'sms',
      sourceLabel: r.sourceLabel ?? 'Payment Alert',
      direction,
      amountPaise,
      date,
      payee,
      notes: r.notes ?? (referenceId ? `${payee} · Ref ${referenceId}` : ''),
      categoryId,
      accountId,
      referenceId,
      rawText,
      detectedAtMs: Number(r.detectedAtMs) || Date.now(),
    });
  }

  return out;
}

export async function confirmCaptureItem(item: PendingCaptureItem): Promise<string> {
  const txId = await addTransaction({
    direction: item.direction,
    amountPaise: item.amountPaise,
    categoryId: item.categoryId,
    accountId: item.accountId,
    date: item.date || todayISO(),
    payee: item.payee.trim(),
    notes: item.notes.trim(),
  });

  if (item.payee.trim() && item.categoryId) {
    await rememberPayeeCategory(item.payee.trim(), item.categoryId);
  }

  if (Capacitor.isNativePlatform()) {
    await AutoCapture.resolvePendingCapture({ id: item.id, action: 'confirm' }).catch(() => {});
  } else {
    const webItems = await readWebQueue();
    await writeWebQueue(webItems.filter((w) => w.id !== item.id));
  }

  emitChanged();
  return txId;
}

export async function discardCaptureItem(id: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await AutoCapture.resolvePendingCapture({ id, action: 'discard' }).catch(() => {});
  } else {
    const webItems = await readWebQueue();
    await writeWebQueue(webItems.filter((w) => w.id !== id));
  }
  emitChanged();
}

export async function undoConfirmedTransaction(item: PendingCaptureItem, txId: string): Promise<void> {
  const tab = item.direction === 'income' ? 'Income' : 'Expenses';
  await softDelete(tab, txId);
}

/** Seeds realistic sample detections into the local web/demo queue to preview the Catch-Up Deck. */
export async function seedDemoPendingCaptures(
  accounts: Array<Record<string, unknown>>,
  categories: Array<Record<string, unknown>>,
): Promise<void> {
  const acc1 = String(accounts[0]?.id ?? '');
  const acc2 = String(accounts[1]?.id ?? acc1);
  const foodCat = String(categories.find((c) => /food|dining/i.test(String(c.name ?? '')))?.id ?? '');
  const transCat = String(categories.find((c) => /transport|travel/i.test(String(c.name ?? '')))?.id ?? '');
  const incCat = String(categories.find((c) => c.type === 'income')?.id ?? '');
  const now = Date.now();
  const today = todayISO();

  const samples: PendingCaptureItem[] = [
    {
      id: `demo_${now}_1`,
      sourceApp: 'com.google.android.apps.nbu.paisa.user',
      sourceLabel: 'GPay · UPI',
      direction: 'expense',
      amountPaise: 45000,
      date: today,
      payee: 'Zomato',
      notes: 'Ref 633111085986',
      categoryId: foodCat,
      accountId: acc1,
      referenceId: '633111085986',
      rawText: 'Paid ₹450.00 to Zomato via Google Pay · Ref 633111085986',
      detectedAtMs: now - 12 * 60 * 1000,
    },
    {
      id: `demo_${now}_2`,
      sourceApp: 'com.google.android.apps.messaging',
      sourceLabel: 'Kotak · SMS',
      direction: 'income',
      amountPaise: 100000,
      date: today,
      payee: 'Sarvesh Gadhave',
      notes: 'Kharcha split · Ref 633119988776',
      categoryId: incCat,
      accountId: acc2,
      referenceId: '633119988776',
      rawText: 'From Sarvesh Gadhave ₹1,000.00 credited to Kotak Mahindra Bank A/C X0510',
      detectedAtMs: now - 90 * 60 * 1000,
    },
    {
      id: `demo_${now}_3`,
      sourceApp: 'com.phonepe.app',
      sourceLabel: 'PhonePe · UPI',
      direction: 'expense',
      amountPaise: 28550,
      date: today,
      payee: 'Uber India',
      notes: '',
      categoryId: transCat,
      accountId: acc1,
      referenceId: null,
      rawText: 'Paid ₹285.50 to UBER INDIA SYSTEMS via PhonePe UPI.',
      detectedAtMs: now - 3 * 60 * 60 * 1000,
    },
  ];

  await writeWebQueue(samples);
}

export function useAutoCaptureQueue(
  accounts: Array<Record<string, unknown>> | undefined,
  categories: Array<Record<string, unknown>> | undefined,
  transactions: Tx[] | undefined,
) {
  const [items, setItems] = useState<PendingCaptureItem[]>([]);
  const [version, setVersion] = useState(0);

  const refresh = useCallback(() => {
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    const onChanged = () => refresh();
    window.addEventListener(CHANGED_EVENT, onChanged);

    let sub: { remove: () => Promise<void> } | null = null;
    if (Capacitor.isNativePlatform()) {
      void AutoCapture.addListener('pendingCapturesChanged', () => refresh())
        .then((h) => {
          sub = h;
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener(CHANGED_EVENT, onChanged);
      void sub?.remove();
    };
  }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    const defaultAccId = String(accounts?.[0]?.id ?? '');
    void loadPendingCaptureQueue(categories, transactions, defaultAccId).then((loaded) => {
      if (!cancelled) setItems(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [accounts, categories, transactions, version]);

  return { items, refresh };
}
