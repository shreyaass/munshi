import { describe, expect, it } from 'vitest';
import { parseVoiceText, type VoiceCategoryHint } from '../voice.js';
import type { ReceiptAccountHint } from '../receipt.js';

const ACCOUNTS: ReceiptAccountHint[] = [
  { id: 'acc-kotak', name: 'Kotak · 0510', bankName: 'Kotak Mahindra Bank', last4: '0510', type: 'bank' },
  { id: 'acc-cash', name: 'Cash', type: 'cash' },
  { id: 'acc-hdfc', name: 'HDFC Savings', bankName: 'HDFC Bank', last4: '7310', type: 'bank' },
];

const CATEGORIES: VoiceCategoryHint[] = [
  { id: 'cat-food', name: 'Food', type: 'expense' },
  { id: 'cat-trans', name: 'Transport', type: 'expense' },
  { id: 'cat-groc', name: 'Groceries', type: 'expense' },
  { id: 'cat-bills', name: 'Bills', type: 'expense' },
  { id: 'cat-sal', name: 'Salary', type: 'income' },
  { id: 'cat-ref', name: 'Refund', type: 'income' },
];

describe('parseVoiceText', () => {
  it('parses full spoken expense with amount, synonym category, bank, and explicit remark', () => {
    const res = parseVoiceText(
      'Spent 120 rupees on chai from Kotak remark canteen with friends',
      ACCOUNTS,
      CATEGORIES,
      '2026-11-29',
    );
    expect(res.direction).toBe('expense');
    expect(res.amountPaise).toBe(12000);
    expect(res.categoryId).toBe('cat-food');
    expect(res.accountId).toBe('acc-kotak');
    expect(res.payee).toBe('canteen with friends');
    expect(res.date).toBe('2026-11-29');
  });

  it('parses income dictation with yesterday and bank name', () => {
    const res = parseVoiceText(
      'Received 50000 salary in HDFC yesterday',
      ACCOUNTS,
      CATEGORIES,
      '2026-11-29',
    );
    expect(res.direction).toBe('income');
    expect(res.amountPaise).toBe(5000000);
    expect(res.categoryId).toBe('cat-sal');
    expect(res.accountId).toBe('acc-hdfc');
    expect(res.date).toBe('2026-11-28');
  });

  it('parses spoken word numbers, Cash account, and transport synonyms', () => {
    const res = parseVoiceText(
      'Paid two hundred fifty for auto via Cash',
      ACCOUNTS,
      CATEGORIES,
      '2026-11-29',
    );
    expect(res.direction).toBe('expense');
    expect(res.amountPaise).toBe(25000);
    expect(res.categoryId).toBe('cat-trans');
    expect(res.accountId).toBe('acc-cash');
  });

  it('parses shorthand amounts like 1.5k and merchant context', () => {
    const res = parseVoiceText(
      '1.5k groceries at BigBasket',
      ACCOUNTS,
      CATEGORIES,
      '2026-11-29',
    );
    expect(res.direction).toBe('expense');
    expect(res.amountPaise).toBe(150000);
    expect(res.categoryId).toBe('cat-groc');
    expect(res.payee).toBe('BigBasket');
  });
});
