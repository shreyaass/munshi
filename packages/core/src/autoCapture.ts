import { todayISO } from './date.js';
import { parseReceiptText, type ParsedReceipt, type ReceiptAccountHint } from './receipt.js';
import type { ExistingStatementTx } from './statement.js';

export type AutoCaptureDirection = 'expense' | 'income';

export interface PendingCaptureItem {
  id: string;
  sourceApp: string;
  sourceLabel: string;
  direction: AutoCaptureDirection;
  amountPaise: number;
  date: string;
  payee: string;
  notes: string;
  categoryId: string;
  accountId: string;
  referenceId: string | null;
  rawText: string;
  detectedAtMs: number;
}

const OTP_OR_AUTH_RE =
  /\b(?:otp|one[\s-]*time\s*password|verification\s*code|security\s*code|auth(?:entication)?\s*code|mpin|pin\s+is|cvv|do\s+not\s+share)\b/i;

const PROMO_RE =
  /\b(?:win\s+(?:upto|up\s*to)?|won\s+(?:a|an)?|scratch\s*card|reward\s+unlocked|cashback\s+offer|pre-?approved|loan\s+up\s*to|apply\s+now|claim\s+now|flat\s+\d+%|up\s*to\s+\d+%|limited\s+period|congratulations|hurry|emi\s+starting|credit\s+card\s+offer)\b/i;

const BILL_REMINDER_OR_ENQUIRY_RE =
  /\b(?:bill\s+(?:is\s+)?generated|due\s+(?:on|date|by)|minimum\s+amount\s+due|total\s+amount\s+due|auto-?debit\s+reminder|mandate\s+reminder|available\s+bal(?:ance)?\s+as\s+on|mini\s+statement)\b/i;

const TXN_ACTION_RE =
  /\b(?:debited|credited|paid(?:\s+to|\s+via)?|received(?:\s+from)?|spent(?:\s+at|\s+on)?|withdrawn|deposited|sent\s+to|trf\s+to|upi\s+txn|txn\s+of|purchase\s+of|deducted)\b/i;

const KNOWN_UPI_PACKAGES = new Set([
  'com.google.android.apps.nbu.paisa.user', // GPay
  'com.phonepe.app',
  'net.one97.paytm',
  'in.org.npci.upiapp', // BHIM
  'com.dreamplug.androidapp', // CRED
  'in.amazon.mShop.android.shopping', // Amazon Pay
  'com.whatsapp',
  'com.freecharge.android',
  'com.mobikwik_new',
]);

/**
 * Returns true if notification text looks like an OTP, promo banner, loan ad,
 * or non-executed bill reminder rather than a completed payment/receipt.
 */
export function isNoiseNotificationText(rawText: string): boolean {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) return true;

  const hasExplicitTxnVerb = /\b(?:debited|credited|withdrawn|deposited|spent\s+at)\b/i.test(clean);

  if (OTP_OR_AUTH_RE.test(clean) && !hasExplicitTxnVerb) {
    return true;
  }
  if (PROMO_RE.test(clean) && !hasExplicitTxnVerb) {
    return true;
  }
  if (BILL_REMINDER_OR_ENQUIRY_RE.test(clean) && !hasExplicitTxnVerb) {
    return true;
  }
  return false;
}

export interface ParseNotificationOptions {
  rawText: string;
  sourcePackage: string;
  sourceLabel?: string;
  accounts: ReceiptAccountHint[];
  defaultExpenseAccountId?: string;
  detectedAtMs?: number;
  id?: string;
}

export interface ParsedNotificationCapture {
  parsed: ParsedReceipt;
  item: PendingCaptureItem;
}

/**
 * Parses an incoming payment app or bank SMS notification locally on-device.
 * Returns null when the notification is an OTP, promo, or lacks a valid payment amount/cue.
 */
export function parseNotificationCapture(
  opts: ParseNotificationOptions,
): ParsedNotificationCapture | null {
  const {
    rawText,
    sourcePackage,
    sourceLabel = 'Notification',
    accounts,
    defaultExpenseAccountId = accounts[0]?.id ?? '',
    detectedAtMs = Date.now(),
    id = `cap_${detectedAtMs}`,
  } = opts;

  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean || isNoiseNotificationText(clean)) return null;

  const isUpiApp = KNOWN_UPI_PACKAGES.has(sourcePackage);
  if (!isUpiApp && !TXN_ACTION_RE.test(clean)) {
    return null;
  }

  const parsed = parseReceiptText(clean, accounts);
  if (!parsed.amountPaise || parsed.amountPaise <= 0) {
    return null;
  }

  // Guard against tiny garbage matches without currency or action cue
  const hasCurrency = /(?:₹|rs\.?|inr)/i.test(clean);
  if (!hasCurrency && !TXN_ACTION_RE.test(clean)) {
    return null;
  }

  const accountId = parsed.matchedAccountId || defaultExpenseAccountId;
  const payee = parsed.payee?.trim() || (parsed.direction === 'income' ? 'Incoming credit' : 'Payment');

  return {
    parsed,
    item: {
      id,
      sourceApp: sourcePackage,
      sourceLabel,
      direction: parsed.direction,
      amountPaise: parsed.amountPaise,
      date: parsed.date || todayISO(),
      payee,
      notes: parsed.notes,
      categoryId: '',
      accountId,
      referenceId: parsed.referenceId,
      rawText: clean.slice(0, 320),
      detectedAtMs,
    },
  };
}

/**
 * Returns true if an incoming capture matches an already-logged transaction
 * (matching Reference/UTR or same date + direction + exact amount within the account).
 */
export function isAlreadyLoggedCapture(
  candidate: Pick<PendingCaptureItem, 'date' | 'direction' | 'amountPaise' | 'accountId' | 'referenceId'>,
  existing: ExistingStatementTx[],
): boolean {
  if (candidate.referenceId && candidate.referenceId.length >= 6) {
    const needle = candidate.referenceId.toLowerCase();
    if (existing.some((tx) => tx.notes.toLowerCase().includes(needle))) {
      return true;
    }
  }

  return existing.some(
    (tx) =>
      tx.date === candidate.date &&
      tx.direction === candidate.direction &&
      tx.amountPaise === candidate.amountPaise &&
      (!candidate.accountId || !tx.accountId || tx.accountId === candidate.accountId),
  );
}

const MERGE_WINDOW_MS = 5 * 60 * 1000;

/**
 * Merges an incoming capture into an existing pending review queue, collapsing
 * dual UPI-app + bank-SMS alerts for the same payment into a single card.
 */
export function mergePendingCaptureQueue(
  queue: PendingCaptureItem[],
  incoming: PendingCaptureItem,
): { nextQueue: PendingCaptureItem[]; merged: boolean } {
  const idx = queue.findIndex((item) => {
    if (incoming.referenceId && item.referenceId && incoming.referenceId === item.referenceId) {
      return true;
    }
    return (
      item.amountPaise === incoming.amountPaise &&
      item.direction === incoming.direction &&
      Math.abs(item.detectedAtMs - incoming.detectedAtMs) <= MERGE_WINDOW_MS
    );
  });

  if (idx === -1) {
    return { nextQueue: [...queue, incoming], merged: false };
  }

  const prev = queue[idx];
  const mergedItem: PendingCaptureItem = {
    ...prev,
    payee:
      prev.payee && prev.payee !== 'Payment' && prev.payee !== 'Incoming credit'
        ? prev.payee
        : incoming.payee,
    accountId: prev.accountId || incoming.accountId,
    referenceId: prev.referenceId || incoming.referenceId,
    notes: prev.notes.length >= incoming.notes.length ? prev.notes : incoming.notes,
    categoryId: prev.categoryId || incoming.categoryId,
  };

  const nextQueue = [...queue];
  nextQueue[idx] = mergedItem;
  return { nextQueue, merged: true };
}
