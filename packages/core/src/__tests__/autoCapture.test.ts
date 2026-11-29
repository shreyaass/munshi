import { describe, expect, it } from 'vitest';
import {
  isAlreadyLoggedCapture,
  isNoiseNotificationText,
  mergePendingCaptureQueue,
  parseNotificationCapture,
} from '../autoCapture.js';
import type { ReceiptAccountHint } from '../receipt.js';
import type { ExistingStatementTx } from '../statement.js';

const ACCOUNTS: ReceiptAccountHint[] = [
  { id: 'acc-hdfc', name: 'HDFC 7310', bankName: 'HDFC Bank', last4: '7310', type: 'bank' },
  { id: 'acc-kotak', name: 'Kotak 0510', bankName: 'Kotak Mahindra Bank', last4: '0510', type: 'bank' },
];

describe('isNoiseNotificationText', () => {
  it('filters OTPs, promo cashback notifications, and bill reminders', () => {
    expect(isNoiseNotificationText('482910 is your OTP for Rs.450.00 transaction on HDFC')).toBe(true);
    expect(isNoiseNotificationText('Congratulations! Win upto ₹500 cashback scratch card on GPay')).toBe(true);
    expect(isNoiseNotificationText('Your Airtel bill of ₹799 is generated, due on 05 Dec')).toBe(true);
    expect(
      isNoiseNotificationText('INR 450.00 debited from A/C X7310 for UPI/ZOMATO Ref 633111085986'),
    ).toBe(false);
  });
});

describe('parseNotificationCapture & deduplication', () => {
  it('parses bank SMS & GPay alerts and merges dual notifications for one payment', () => {
    const gpay = parseNotificationCapture({
      rawText: 'Paid ₹450 to Zomato via Google Pay',
      sourcePackage: 'com.google.android.apps.nbu.paisa.user',
      sourceLabel: 'GPay',
      accounts: ACCOUNTS,
      detectedAtMs: 1_700_000_000_000,
      id: 'c1',
    });
    expect(gpay).not.toBeNull();
    expect(gpay!.item.amountPaise).toBe(45000);
    expect(gpay!.item.direction).toBe('expense');

    const hdfcSms = parseNotificationCapture({
      rawText: 'Rs.450.00 debited from HDFC Bank A/c xx7310 to ZOMATO on 29-11-26 Ref 633111085986',
      sourcePackage: 'com.google.android.apps.messaging',
      sourceLabel: 'Messages',
      accounts: ACCOUNTS,
      detectedAtMs: 1_700_000_012_000, // 12 seconds later
      id: 'c2',
    });
    expect(hdfcSms).not.toBeNull();
    expect(hdfcSms!.item.accountId).toBe('acc-hdfc');
    expect(hdfcSms!.item.referenceId).toBe('633111085986');

    const first = mergePendingCaptureQueue([], gpay!.item);
    expect(first.nextQueue).toHaveLength(1);
    expect(first.merged).toBe(false);

    const second = mergePendingCaptureQueue(first.nextQueue, hdfcSms!.item);
    expect(second.nextQueue).toHaveLength(1);
    expect(second.merged).toBe(true);
    expect(second.nextQueue[0].accountId).toBe('acc-hdfc');
    expect(second.nextQueue[0].referenceId).toBe('633111085986');
  });

  it('detects already-logged captures by UTR or same date+amount', () => {
    const existing: ExistingStatementTx[] = [
      {
        id: 't1',
        direction: 'expense',
        date: '2026-11-29',
        amountPaise: 45000,
        accountId: 'acc-hdfc',
        payee: 'Zomato',
        notes: 'Ref 633111085986',
      },
    ];

    expect(
      isAlreadyLoggedCapture(
        {
          date: '2026-11-29',
          direction: 'expense',
          amountPaise: 45000,
          accountId: 'acc-hdfc',
          referenceId: '633111085986',
        },
        existing,
      ),
    ).toBe(true);

    expect(
      isAlreadyLoggedCapture(
        {
          date: '2026-11-29',
          direction: 'expense',
          amountPaise: 99900,
          accountId: 'acc-hdfc',
          referenceId: null,
        },
        existing,
      ),
    ).toBe(false);
  });
});
