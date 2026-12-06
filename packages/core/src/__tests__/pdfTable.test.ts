import { describe, expect, it } from 'vitest';
import { reconstructPdfPagesToGrid, type PdfTextItem } from '../pdfTable.js';
import { buildStatementCandidates, detectStatementHeaderRow, suggestStatementMapping } from '../statement.js';

describe('reconstructPdfPagesToGrid', () => {
  it('reconstructs Indian bank PDF coordinates across pages, wraps narrations, and drops repeated headers', () => {
    const page1: PdfTextItem[] = [
      // Metadata above table
      { str: 'HDFC Bank Ltd · A/C XXXXXX7310', x: 40, y: 760, width: 180 },
      // Header row at y=710
      { str: 'Date', x: 40, y: 710, width: 30 },
      { str: 'Narration', x: 100, y: 710, width: 60 },
      { str: 'Withdrawal Amt.', x: 350, y: 710, width: 70 },
      { str: 'Deposit Amt.', x: 435, y: 710, width: 60 },
      { str: 'Closing Balance', x: 510, y: 710, width: 70 },
      // Tx 1 at y=685 + wrapped narration at y=672
      { str: '05/11/2026', x: 40, y: 685, width: 50 },
      { str: 'UPI-ZOMATO-ORDER', x: 100, y: 685, width: 120 },
      { str: '450.00', x: 380, y: 685, width: 35 },
      { str: '49,550.00', x: 525, y: 685, width: 50 },
      { str: 'zomato@hdfcbank Ref 633111085986', x: 100, y: 672, width: 180 },
      // Footer noise
      { str: 'Page 1 of 2', x: 260, y: 30, width: 60 },
    ];

    const page2: PdfTextItem[] = [
      // Repeated header row on Page 2
      { str: 'Date', x: 40, y: 740, width: 30 },
      { str: 'Narration', x: 100, y: 740, width: 60 },
      { str: 'Withdrawal Amt.', x: 350, y: 740, width: 70 },
      { str: 'Deposit Amt.', x: 435, y: 740, width: 60 },
      { str: 'Closing Balance', x: 510, y: 740, width: 70 },
      // Tx 2: salary credit
      { str: '10/11/2026', x: 40, y: 710, width: 50 },
      { str: 'NEFT CR-ACME CORP-SALARY', x: 100, y: 710, width: 150 },
      { str: '85,000.00', x: 445, y: 710, width: 48 },
      { str: '1,34,550.00', x: 520, y: 710, width: 55 },
    ];

    const grid = reconstructPdfPagesToGrid([page1, page2]);
    const { headerRowIndex, headers } = detectStatementHeaderRow(grid);
    expect(headerRowIndex).toBe(1);
    expect(headers).toEqual(['Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.', 'Closing Balance']);

    const mapping = suggestStatementMapping(headers);
    const candidates = buildStatementCandidates({
      grid,
      headerRowIndex,
      mapping,
      targetAccountId: 'acc-hdfc',
      existingTransactions: [],
      categories: [
        { id: 'c-food', name: 'Food & Dining', type: 'expense' },
        { id: 'c-sal', name: 'Salary', type: 'income' },
      ],
    });

    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toMatchObject({
      date: '2026-11-05',
      direction: 'expense',
      amountPaise: 45000,
      referenceId: '633111085986',
      categoryId: 'c-food',
    });
    expect(candidates[0].rawNarration).toContain('zomato@hdfcbank');
    expect(candidates[1]).toMatchObject({
      date: '2026-11-10',
      direction: 'income',
      amountPaise: 8500000,
      categoryId: 'c-sal',
    });
  });
});
