import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  parseReceiptText,
  type ParsedReceipt,
  type ReceiptAccountHint,
} from '@em/core';
import { db } from './db';
import { asString, type Tx } from './analytics';

export interface PendingNativeShare {
  text?: string;
  error?: string;
  source?: 'image' | 'text';
}

interface ShareReceiverPlugin {
  getPendingShare(): Promise<PendingNativeShare | null>;
  clearPendingShare(): Promise<void>;
  pickAndScanImage(): Promise<{ text?: string }>;
  addListener(
    eventName: 'receiptShared',
    listenerFunc: (data: PendingNativeShare) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

export const ShareReceiver = registerPlugin<ShareReceiverPlugin>('ShareReceiver');

export const PWA_SHARE_CACHE = 'munshi-shared-receipt-v1';
export const PWA_SHARE_IMAGE_KEY = '/__shared-receipt-image';
export const PWA_SHARE_TEXT_KEY = '/__shared-receipt-text';

/** Runs free, offline OCR in the browser/PWA via lazy-loaded tesseract.js WASM. */
export async function recognizeReceiptImage(fileOrBlob: Blob): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  try {
    const result = await worker.recognize(fileOrBlob);
    return result.data.text ?? '';
  } finally {
    await worker.terminate();
  }
}

/** Pulls and deletes any image/text saved by the PWA Share Target service worker. */
export async function consumePwaSharedReceipt(): Promise<string | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(PWA_SHARE_CACHE);
    const imgResp = await cache.match(PWA_SHARE_IMAGE_KEY);
    if (imgResp) {
      const blob = await imgResp.blob();
      await cache.delete(PWA_SHARE_IMAGE_KEY);
      await cache.delete(PWA_SHARE_TEXT_KEY);
      if (blob.size > 0) {
        return await recognizeReceiptImage(blob);
      }
    }
    const textResp = await cache.match(PWA_SHARE_TEXT_KEY);
    if (textResp) {
      const text = await textResp.text();
      await cache.delete(PWA_SHARE_TEXT_KEY);
      return text.trim() || null;
    }
  } catch {
    return null;
  }
  return null;
}

/** Pulls and clears any pending receipt shared to the Android Capacitor APK. */
export async function consumeNativeSharedReceipt(): Promise<PendingNativeShare | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const pending = await ShareReceiver.getPendingShare();
    if (pending && (pending.text || pending.error)) {
      await ShareReceiver.clearPendingShare();
      return pending;
    }
  } catch {
    return null;
  }
  return null;
}

export async function clearNativeSharedReceipt(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await ShareReceiver.clearPendingShare();
  } catch {
    // Ignore when plugin isn't mounted
  }
}

function payeeMetaKey(payee: string): string {
  return `payee_cat:${payee.trim().toLowerCase().replace(/\s+/g, ' ')}`;
}

export async function suggestCategoryForPayee(payee: string): Promise<string | null> {
  const clean = payee.trim();
  if (!clean) return null;
  try {
    const row = await db.meta.get(payeeMetaKey(clean));
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export async function rememberPayeeCategory(payee: string, categoryId: string): Promise<void> {
  const clean = payee.trim();
  if (!clean || !categoryId) return;
  try {
    await db.meta.put({ key: payeeMetaKey(clean), value: categoryId });
  } catch {
    // Local preference only
  }
}

export function findDuplicateByReference(
  transactions: Tx[] | undefined,
  referenceId: string | null,
): boolean {
  if (!referenceId || !transactions) return false;
  const needle = referenceId.toLowerCase();
  return transactions.some((tx) => asString(tx.row.notes).toLowerCase().includes(needle));
}

export interface ReceiptScanOutcome {
  parsed: ParsedReceipt;
  suggestedCategoryId: string | null;
  isDuplicate: boolean;
}

export async function analyzeReceiptText(
  rawText: string,
  accounts: Array<Record<string, unknown>>,
  transactions: Tx[] | undefined,
): Promise<ReceiptScanOutcome> {
  const hints: ReceiptAccountHint[] = accounts.map((a) => ({
    id: asString(a.id),
    name: asString(a.name),
    bankName: asString(a.bank_name),
    last4: asString(a.last4),
    type: asString(a.type),
  }));

  const parsed = parseReceiptText(rawText, hints);
  const suggestedCategoryId = parsed.payee ? await suggestCategoryForPayee(parsed.payee) : null;
  const isDuplicate = findDuplicateByReference(transactions, parsed.referenceId);

  return { parsed, suggestedCategoryId, isDuplicate };
}
