import { describe, expect, it } from 'vitest';
import { parseReceiptText, type ReceiptAccountHint } from '../receipt.js';

const ACCOUNTS: ReceiptAccountHint[] = [
  { id: 'acc-kotak', name: 'Kotak · 0510', bankName: 'Kotak Mahindra Bank', last4: '0510', type: 'bank' },
  { id: 'acc-ippb', name: 'India Post', bankName: 'India Post Payments Bank', last4: '6613', type: 'bank' },
  { id: 'acc-hdfc', name: 'HDFC Savings', bankName: 'HDFC Bank', last4: '7310', type: 'bank' },
];

describe('parseReceiptText', () => {
  it('parses a GPay Paid screenshot', () => {
    const raw = `
      ✓
      ₹2,907
      Paid to
      SARVESH VIDYANAND GADHAVE
      Banking name: SARVESH VIDYANAND GADH...
      26 November 2026, 2:53 pm
      POWERED BY
      UPI
    `;

    const res = parseReceiptText(raw, ACCOUNTS);
    expect(res.direction).toBe('expense');
    expect(res.amountPaise).toBe(290700);
    expect(res.payee).toBe('SARVESH VIDYANAND GADHAVE');
    expect(res.date).toBe('2026-11-26');
    expect(res.matchedAccountId).toBeNull();
    expect(res.confidence).toBe('high');
  });

  it('parses a GPay Received detail screenshot with note pill, bank last4, and UPI ID', () => {
    const raw = `
      S
      From SHREYAS VISHVANATH DHAVALE
      ₹1,000
      Kharcha
      Completed
      27 Nov 2026, 12:26 pm
      Kotak Mahindra Bank 0510
      UPI transaction ID
      633111085986
      To: SHREYAS VISHVANATH DHAVALE
      ····123@okicici on Google Pay
      From: SHREYAS VISHVANATH DHAVALE
      ······4203@postbank
      Google transaction ID
      CICAgPiHpsf8PA
    `;

    const res = parseReceiptText(raw, ACCOUNTS);
    expect(res.direction).toBe('income');
    expect(res.amountPaise).toBe(100000);
    expect(res.payee).toBe('SHREYAS VISHVANATH DHAVALE');
    expect(res.date).toBe('2026-11-27');
    expect(res.referenceId).toBe('633111085986');
    expect(res.last4Hint).toBe('0510');
    expect(res.matchedAccountId).toBe('acc-kotak');
    expect(res.notes).toContain('Kharcha');
    expect(res.notes).toContain('633111085986');
    expect(res.confidence).toBe('high');
  });

  it('parses an India Post Payments Bank screenshot even with OCR kerning drop in Beneficiary', () => {
    const raw = `
      India Post Payments Bank
      Transaction Successful
      Date: 13 Aug 2026 10:36 PM
      Amount
      ₹ 10,000.00
      Debit Account
      Savings A/C: XXXXXX6613
      Benef ciary Name
      SARVESH VIDYANAND GADHAVE
      Benef ciary BHIM UPI ID
      sarveshgadhave1206-6@okaxis
      Ref No:- 622591677085
    `;

    const res = parseReceiptText(raw, ACCOUNTS);
    expect(res.direction).toBe('expense');
    expect(res.amountPaise).toBe(1000000);
    expect(res.payee).toBe('SARVESH VIDYANAND GADHAVE');
    expect(res.date).toBe('2026-08-13');
    expect(res.last4Hint).toBe('6613');
    expect(res.matchedAccountId).toBe('acc-ippb');
    expect(res.referenceId).toBe('622591677085');
    expect(res.notes).toBe('Ref: 622591677085');
  });

  it('parses an Indian bank debit SMS pasted by the user', () => {
    const raw =
      'HDFC Bank: Rs 459.50 debited from A/c **7310 on 28-11-26 to Zomato. UPI Ref No 432187654321.';

    const res = parseReceiptText(raw, ACCOUNTS);
    expect(res.direction).toBe('expense');
    expect(res.amountPaise).toBe(45950);
    expect(res.payee).toBe('Zomato');
    expect(res.date).toBe('2026-11-28');
    expect(res.matchedAccountId).toBe('acc-hdfc');
    expect(res.referenceId).toBe('432187654321');
  });

  it('handles PhonePe / Paytm generic receipts cleanly', () => {
    const raw = `
      Paid to
      Tea Post Cafe
      ₹85
      Debited from
      HDFC Bank XX7310
      UTR: 511234567890
      28 Nov 2026
    `;

    const res = parseReceiptText(raw, ACCOUNTS);
    expect(res.direction).toBe('expense');
    expect(res.amountPaise).toBe(8500);
    expect(res.payee).toBe('Tea Post Cafe');
    expect(res.matchedAccountId).toBe('acc-hdfc');
    expect(res.referenceId).toBe('511234567890');
    expect(res.date).toBe('2026-11-28');
  });

  it('parses Paytm Order ID & UPI Reference Number and HDFC NetBanking receipt terms', () => {
    const paytm = `
      Paid Successfully
      ₹ 640
      To
      Metro Mart
      UPI Reference Number
      612398745610
      Order ID
      20261128111212
      28-Nov-26
    `;
    const res1 = parseReceiptText(paytm, ACCOUNTS);
    expect(res1.direction).toBe('expense');
    expect(res1.amountPaise).toBe(64000);
    expect(res1.payee).toBe('Metro Mart');
    expect(res1.referenceId).toBe('612398745610');
    expect(res1.date).toBe('2026-11-28');

    const hdfcReceipt = `
      HDFC Bank Acknowledgment Receipt
      From Account: A/c *7310
      Beneficiary Details
      Rohan Traders
      Transfer Amount: Rs. 2,450.00
      Remark: Office supplies
      RRN: 619988776655
      Date: 28/11/2026
    `;
    const res2 = parseReceiptText(hdfcReceipt, ACCOUNTS);
    expect(res2.direction).toBe('expense');
    expect(res2.amountPaise).toBe(245000);
    expect(res2.payee).toBe('Rohan Traders');
    expect(res2.matchedAccountId).toBe('acc-hdfc');
    expect(res2.referenceId).toBe('619988776655');
    expect(res2.notes).toContain('Office supplies');
    expect(res2.date).toBe('2026-11-28');
  });

  it('parses ICICI UPI-VPA-Ref SMS (ignoring Avl Bal) and HDFC/SBI credit SMS', () => {
    const iciciSms =
      'Acct XX7310 debited for Rs 320.00 on 28-11-26- UPI-swiggy@okaxis-614455667788-Swiggy. Avl Bal: Rs 45,200.00.';
    const res1 = parseReceiptText(iciciSms, ACCOUNTS);
    expect(res1.direction).toBe('expense');
    expect(res1.amountPaise).toBe(32000);
    expect(res1.payee).toBe('Swiggy');
    expect(res1.matchedAccountId).toBe('acc-hdfc');
    expect(res1.referenceId).toBe('614455667788');

    const hdfcCredit =
      'Info: UPI/RAHUL SHARMA. Rs 1,500 Credited to A/c *0510 on 28-11-26 UPI Ref 615566778899.';
    const res2 = parseReceiptText(hdfcCredit, ACCOUNTS);
    expect(res2.direction).toBe('income');
    expect(res2.amountPaise).toBe(150000);
    expect(res2.payee).toBe('RAHUL SHARMA');
    expect(res2.matchedAccountId).toBe('acc-kotak');
    expect(res2.referenceId).toBe('615566778899');
  });

  it('parses mobile bank share cards (Kotak 811 / YONO / iMobile / CRED / Super.money)', () => {
    const kotakBillShare = `
      Kotak 811
      Payment Successful
      ₹1,299.00
      Biller Name
      Airtel Fiber Broadband
      Sent From
      Savings Account - 0510
      UPI Ref. No.: 629911223344
      28 Nov 2026, 09:15 PM
      Share Receipt
    `;

    const res = parseReceiptText(kotakBillShare, ACCOUNTS);
    expect(res.direction).toBe('expense');
    expect(res.amountPaise).toBe(129900);
    expect(res.payee).toBe('Airtel Fiber Broadband');
    expect(res.matchedAccountId).toBe('acc-kotak');
    expect(res.referenceId).toBe('629911223344');
    expect(res.date).toBe('2026-11-28');
  });

  it('recovers amount when Tesseract OCR garbles or drops the Rupee symbol on UPI screenshots', () => {
    const droppedRupeeHero = `
      180
      Paid to
      Tea Post Cafe
      Completed
      25 Dec 2026, 4:10 pm
      HDFC Bank 7310
      UPI transaction ID
      633111085986
    `;
    const res1 = parseReceiptText(droppedRupeeHero, ACCOUNTS);
    expect(res1.amountPaise).toBe(18000);
    expect(res1.payee).toBe('Tea Post Cafe');

    const garbledRupee = `
      ¥ 2,907
      Paid to
      SARVESH VIDYANAND GADHAVE
      26 November 2026
    `;
    const res2 = parseReceiptText(garbledRupee, ACCOUNTS);
    expect(res2.amountPaise).toBe(290700);
    expect(res2.payee).toBe('SARVESH VIDYANAND GADHAVE');

    const splitRupeeLine = `
      Paid to
      Blue Tokai Coffee
      ₹
      340.50
      Completed
    `;
    const res3 = parseReceiptText(splitRupeeLine, ACCOUNTS);
    expect(res3.amountPaise).toBe(34050);
    expect(res3.payee).toBe('Blue Tokai Coffee');

    const zPrefixGarble = `
      Z 450
      To
      Metro Mart
      Completed
    `;
    const res4 = parseReceiptText(zPrefixGarble, ACCOUNTS);
    expect(res4.amountPaise).toBe(45000);
    expect(res4.payee).toBe('Metro Mart');
  });
});
