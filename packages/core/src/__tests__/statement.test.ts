import { describe, expect, it } from 'vitest';
import {
  buildStatementCandidates,
  detectStatementHeaderRow,
  extractStatementAccountHint,
  normalizeStatementDate,
  parseCsvGrid,
  parseStatementAmount,
  suggestStatementMapping,
  type ExistingStatementTx,
  type StatementCategoryLite,
} from '../statement.js';
import type { ReceiptAccountHint } from '../receipt.js';

const ACCOUNTS: ReceiptAccountHint[] = [
  { id: 'acc-hdfc', name: 'HDFC Salary', bankName: 'HDFC Bank', last4: '7310', type: 'bank' },
  { id: 'acc-kotak', name: 'Kotak 0510', bankName: 'Kotak Mahindra Bank', last4: '0510', type: 'bank' },
];

const CATEGORIES: StatementCategoryLite[] = [
  { id: 'cat-food', name: 'Food & Dining', type: 'expense' },
  { id: 'cat-transport', name: 'Transport', type: 'expense' },
  { id: 'cat-bills', name: 'Bills & Utilities', type: 'expense' },
  { id: 'cat-other-exp', name: 'Other', type: 'expense' },
  { id: 'cat-salary', name: 'Salary', type: 'income' },
  { id: 'cat-other-inc', name: 'Other Income', type: 'income' },
];

describe('normalizeStatementDate', () => {
  it('normalizes Indian, ISO, text, and Excel serial dates', () => {
    expect(normalizeStatementDate('29/11/2026')).toBe('2026-11-29');
    expect(normalizeStatementDate('29-11-26 14:35:00')).toBe('2026-11-29');
    expect(normalizeStatementDate('05-Nov-2026')).toBe('2026-11-05');
    expect(normalizeStatementDate('2026-11-28T08:00:00Z')).toBe('2026-11-28');
    // Excel serial 46355 -> 2026-11-29
    expect(normalizeStatementDate(46355)).toBe('2026-11-29');
    expect(normalizeStatementDate('not a date')).toBeNull();
  });
});

describe('parseStatementAmount', () => {
  it('parses Indian commas, currency symbols, parentheses, and DR/CR signs', () => {
    expect(parseStatementAmount('₹ 1,25,000.50')).toEqual({
      paise: 12500050,
      directionHint: undefined,
    });
    expect(parseStatementAmount('(450.00)')).toEqual({
      paise: 45000,
      directionHint: 'expense',
    });
    expect(parseStatementAmount('320.00 Cr')).toEqual({
      paise: 32000,
      directionHint: 'income',
    });
    expect(parseStatementAmount(-180.5)).toEqual({
      paise: 18050,
      directionHint: 'expense',
    });
    expect(parseStatementAmount('0.00')).toBeNull();
    expect(parseStatementAmount('--')).toBeNull();
  });
});

describe('statement CSV parsing, mapping, and duplicate detection', () => {
  it('detects headers below bank metadata lines, suggests account, and flags exact duplicates cleanly', () => {
    const csv = `\uFEFFAccount Holder,SHREYAS DHAVALE
Bank Name,HDFC Bank Ltd
Account No,XXXXXX7310
Statement Period,01/11/2026 to 29/11/2026

Date,Narration,Chq./Ref.No.,Value Date,Withdrawal Amt.,Deposit Amt.,Closing Balance
01/11/2026,Opening Balance,,,,,50000.00
05/11/2026,"UPI-ZOMATO-zomato@hdfcbank-633111085986-Lunch",633111085986,05/11/2026,"450.00",,"49,550.00"
05/11/2026,"UPI-ZOMATO-zomato@hdfcbank-633111099999-Dinner",633111099999,05/11/2026,"450.00",,"49,100.00"
10/11/2026,"NEFT CR-HDFC0000123-ACME CORP-SALARY",NEFT991201,10/11/2026,,"85,000.00","1,34,100.00"
15/11/2026,"AIRTEL POSTPAID BILL",99887766,15/11/2026,"799.00",,"1,33,301.00"
`;

    const grid = parseCsvGrid(csv);
    const { headerRowIndex, headers } = detectStatementHeaderRow(grid);
    expect(headerRowIndex).toBe(4);
    expect(headers).toContain('Narration');

    const hint = extractStatementAccountHint(grid, headerRowIndex, ACCOUNTS);
    expect(hint.accountId).toBe('acc-hdfc');
    expect(hint.last4).toBe('7310');

    const mapping = suggestStatementMapping(headers);
    expect(mapping.dateIndex).toBe(0);
    expect(mapping.narrationIndex).toBe(1);
    expect(mapping.referenceIndex).toBe(2);
    expect(mapping.debitIndex).toBe(4);
    expect(mapping.creditIndex).toBe(5);

    const existing: ExistingStatementTx[] = [
      {
        id: 'tx-1',
        direction: 'expense',
        date: '2026-11-05',
        amountPaise: 45000,
        accountId: 'acc-hdfc',
        payee: 'Zomato',
        notes: 'UPI 633111085986',
      },
    ];

    const payeeMemory = new Map<string, string>([['airtel postpaid bill', 'cat-bills']]);

    const candidates = buildStatementCandidates({
      grid,
      headerRowIndex,
      mapping,
      targetAccountId: 'acc-hdfc',
      existingTransactions: existing,
      categories: CATEGORIES,
      payeeMemory,
    });

    // Opening balance row skipped -> 4 transactions
    expect(candidates).toHaveLength(4);

    // First Zomato row matches existing UTR and (date, amount) -> flagged duplicate & unselected
    expect(candidates[0].date).toBe('2026-11-05');
    expect(candidates[0].amountPaise).toBe(45000);
    expect(candidates[0].direction).toBe('expense');
    expect(candidates[0].categoryId).toBe('cat-food');
    expect(candidates[0].isDuplicate).toBe(true);
    expect(candidates[0].selected).toBe(false);

    // Second ₹450 expense on same day has different Ref & consumable counter already spent -> NOT duplicate!
    expect(candidates[1].amountPaise).toBe(45000);
    expect(candidates[1].isDuplicate).toBe(false);
    expect(candidates[1].selected).toBe(true);

    // Salary row -> income & Salary category
    expect(candidates[2].direction).toBe('income');
    expect(candidates[2].amountPaise).toBe(8500000);
    expect(candidates[2].categoryId).toBe('cat-salary');
    expect(candidates[2].isDuplicate).toBe(false);

    // Airtel row matched payeeMemory
    expect(candidates[3].categoryId).toBe('cat-bills');
    expect(candidates[3].selected).toBe(true);
  });

  it('supports single Amount + Dr/Cr column statements', () => {
    const csv = `Txn Date;Description;Amount;Dr / Cr;Ref No
2026-11-18;UBER TRIP MUMBAI;245.50;DR;112233445566
2026-11-19;REFUND AMAZON;1,200.00;CR;665544332211
`;
    const grid = parseCsvGrid(csv);
    const { headerRowIndex, headers } = detectStatementHeaderRow(grid);
    const mapping = suggestStatementMapping(headers);
    expect(mapping.amountIndex).toBe(2);
    expect(mapping.typeIndex).toBe(3);

    const candidates = buildStatementCandidates({
      grid,
      headerRowIndex,
      mapping,
      targetAccountId: 'acc-kotak',
      existingTransactions: [],
      categories: CATEGORIES,
    });

    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toMatchObject({
      date: '2026-11-18',
      direction: 'expense',
      amountPaise: 24550,
      categoryId: 'cat-transport',
    });
    expect(candidates[1]).toMatchObject({
      date: '2026-11-19',
      direction: 'income',
      amountPaise: 120000,
    });
  });
});
