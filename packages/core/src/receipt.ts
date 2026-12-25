import { parseToPaise } from './money.js';

export interface ReceiptAccountHint {
  id: string;
  name: string;
  bankName?: string;
  last4?: string;
  type?: string;
}

export interface ParsedReceipt {
  direction: 'expense' | 'income';
  amountPaise: number | null;
  date: string | null; // YYYY-MM-DD
  payee: string;
  notes: string;
  referenceId: string | null;
  matchedAccountId: string | null;
  bankHint: string | null;
  last4Hint: string | null;
  confidence: 'high' | 'medium' | 'low';
  rawText: string;
}

const MONTHS: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

const BANK_KEYWORDS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(?:kotak|kotak mahindra)\b/i, label: 'Kotak' },
  { pattern: /\b(?:india post|ippb|postbank)\b/i, label: 'India Post' },
  { pattern: /\bhdfc\b/i, label: 'HDFC' },
  { pattern: /\b(?:sbi|state bank(?:\s+of\s+india)?)\b/i, label: 'SBI' },
  { pattern: /\bicici\b/i, label: 'ICICI' },
  { pattern: /\baxis\b/i, label: 'Axis' },
  { pattern: /\bpnb\b|punjab national/i, label: 'PNB' },
  { pattern: /\b(?:bob|bank of baroda)\b/i, label: 'Bank of Baroda' },
  { pattern: /\byes\s*bank\b/i, label: 'Yes Bank' },
  { pattern: /\b(?:idfc|idfc first)\b/i, label: 'IDFC' },
  { pattern: /\bindusind\b/i, label: 'IndusInd' },
  { pattern: /\bfederal\b/i, label: 'Federal' },
  { pattern: /\bcanara\b/i, label: 'Canara' },
  { pattern: /\bunion\s*bank\b/i, label: 'Union Bank' },
  { pattern: /\bau\s*small\s*finance\b/i, label: 'AU Bank' },
  { pattern: /\bbandhan\b/i, label: 'Bandhan' },
  { pattern: /\bpaytm\s*payments?\s*bank\b/i, label: 'Paytm Bank' },
];

const IGNORE_PAYEE_LINES = [
  /^(?:transaction\s+successful|transfer\s+successful|payment\s+successful|paid\s+successfully|money\s+sent\s+successfully|completed|paid|received|success|failed|pending|powered\s+by|upi|google\s*pay|phonepe|paytm|bhim|cred|amazon\s*pay|super\.?money|navi|payzapp|yono(?:\s+sbi)?|imobile(?:\s+pay)?|kotak\s*811|axis\s+mobile)$/i,
  /^(?:share\s+receipt|share\s+details|download\s+pdf|save\s+to\s+gallery|view\s+details|repeat\s+payment|done)$/i,
  /^(?:banking\s+name|transfer\s+amount|transaction\s+amount|amount|amt|date|debit\s+account|credit\s+account|from\s+account|debited\s+from|paid\s+from|sent\s+from|upi\s+transaction\s+id|google\s+transaction\s+id|transaction\s+id|order\s+id|ref\s*no|ref\s*id|utr|rrn|approval\s+number|remark|remarks)/i,
  /^[\u2022•·*xX\d\s.\-_]+@[a-z0-9._-]+/i, // Masked UPI handles like ···123@okicici
  /^[a-z0-9._-]+@[a-z0-9._-]+$/i,
  /^(?:savings|current)\s*(?:a\/?c|account)/i,
  /^(?:a\/?c|acct)\b/i,
  /^payments?\s+may\s+take/i,
];

function cleanLine(line: string): string {
  return line.replace(/\s+/g, ' ').trim();
}

function isUsefulPayee(candidate: string): boolean {
  const s = cleanLine(candidate);
  if (!s || s.length < 2) return false;
  if (/^\d[\d\s,.:/-]*$/.test(s)) return false;
  if (/^[₹$€£]/.test(s)) return false;
  if (IGNORE_PAYEE_LINES.some((re) => re.test(s))) return false;
  return true;
}

function cleanPayeeValue(raw: string): string {
  return cleanLine(raw)
    .replace(/\s+on\s+(?:google\s*pay|phonepe|paytm|bhim)$/i, '')
    .replace(/\.{3,}$/, '')
    .trim();
}

function normalizeYear(rawYear: string): string {
  if (rawYear.length === 2) {
    const n = Number(rawYear);
    return n >= 70 ? `19${rawYear}` : `20${rawYear}`;
  }
  return rawYear;
}

function extractDate(text: string): string | null {
  // 1. ISO YYYY-MM-DD
  const iso = text.match(/\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  // 2. DD Month YYYY or DD MMM YYYY (e.g. "26 November 2026", "27 Nov 2026", "13 Aug 2026")
  const named = text.match(
    /\b(0?[1-9]|[12]\d|3[01])[\s,-]+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[\s,-]+(\d{2,4})\b/i,
  );
  if (named) {
    const day = named[1].padStart(2, '0');
    const month = MONTHS[named[2].toLowerCase()];
    const year = normalizeYear(named[3]);
    if (month) return `${year}-${month}-${day}`;
  }

  // 3. DD/MM/YYYY or DD-MM-YYYY
  const numeric = text.match(/\b(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|1[0-2])[/-](\d{2,4})\b/);
  if (numeric) {
    const day = numeric[1].padStart(2, '0');
    const month = numeric[2].padStart(2, '0');
    const year = normalizeYear(numeric[3]);
    return `${year}-${month}-${day}`;
  }

  return null;
}

const CUR_PREFIX_RE = /^(?:₹|rss?\.?|res?\.?|inr|¥|€|£|\?|~|[ztfr])\s+/i;
const CUR_SYMBOL_OR_LOOKALIKE_RE = /(?:₹|rss?\.?|res?\.?|inr|¥|€|£|\?)/gi;
const ID_CONTEXT_LINE_RE =
  /\b(?:upi\s+(?:transaction|ref(?:erence)?)|google\s+transaction|transaction\s+(?:id|ref)|ref(?:erence)?\s*(?:no|id)?|utr|rrn|order\s*id|approval|account|a\/?c|acct|phone|mobile|time|date)\b/i;

function normalizeOcrAmountToken(raw: string): string {
  return raw
    .replace(/,\s+/g, ',')
    .replace(/\s+\./g, '.')
    .replace(/\.\s+/g, '.')
    .trim();
}

function parsePlausibleRupeeAmount(raw: string): number | null {
  const cleaned = normalizeOcrAmountToken(raw)
    .replace(CUR_PREFIX_RE, '')
    .replace(/^[₹¥€£?~]/, '')
    .trim();
  const match = cleaned.match(/^(\d[\d,]*(?:\.\d{1,2})?)$/);
  if (!match) return null;
  const intPart = match[1].replace(/,/g, '').split('.')[0];
  if (intPart.length > 7) return null;
  const paise = parseToPaise(match[1]);
  if (!paise || paise <= 0 || paise >= 100_00_00_000) return null;
  return paise;
}

function isStandaloneCurrencyGlyphLine(line: string): boolean {
  return /^[^\w\d₹¥€£?]*[₹¥€£?][^\w\d]*$/u.test(line) || /^(?:rs\.?|inr)$/i.test(line);
}

function extractAmountPaise(
  lines: string[],
  text: string,
  last4Hint: string | null = null,
): number | null {
  // Priority 1: Number directly inline or on the line after "Amount" / "Transfer Amount" / "Paid" / "Received"
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^(?:(?:transfer|transaction|total)\s+)?(?:amount|amt)\b[:\-\s]*$/i.test(line) && i + 1 < lines.length) {
      const paise = parsePlausibleRupeeAmount(lines[i + 1]);
      if (paise) return paise;
    }
    const inlineAmount = line.match(
      /\b(?:(?:transfer|transaction|total)\s+)?(?:amount|amt)\b[:\-\s]*(?:₹|rss?\.?|res?\.?|inr|¥|€|£|\?)?\s*([\d, ]+(?:\.\d{1,2})?)/i,
    );
    if (inlineAmount) {
      const paise = parsePlausibleRupeeAmount(inlineAmount[1]);
      if (paise) return paise;
    }
  }

  // Priority 2a: Explicit currency or common Tesseract ₹-lookalike (₹, Rs, INR, ¥, €, £, ?)
  const withoutBalance = text.replace(
    /\b(?:avbl|avl|available)?\s*bal(?:ance)?\s*[:\-]?\s*(?:₹|rss?\.?|res?\.?|inr|¥|€|£|\?)?\s*[\d, ]+(?:\.\d{1,2})?/gi,
    '',
  );
  const currencyRegex = new RegExp(
    `${CUR_SYMBOL_OR_LOOKALIKE_RE.source}\\s*([\\d,]+(?:\\s*\\.\\s*\\d{1,2})?)`,
    'gi',
  );
  for (const m of withoutBalance.matchAll(currencyRegex)) {
    const paise = parsePlausibleRupeeAmount(m[1]);
    if (paise) return paise;
  }

  // Priority 2b: Standalone currency symbol on line i followed immediately by number on line i+1,
  // OR line starting with single OCR Rupee-lookalike letter ("Z 450", "R 1,250", "F 299", "t 180")
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isStandaloneCurrencyGlyphLine(line) && i + 1 < lines.length) {
      const paise = parsePlausibleRupeeAmount(lines[i + 1]);
      if (paise) return paise;
    }
    const lookalikeLine = line.match(
      /^[ztfr]\s*([\d,]+(?:\.\d{1,2})?)$/i,
    );
    if (lookalikeLine) {
      const candidateRaw = lookalikeLine[1];
      if (candidateRaw.includes(',') || candidateRaw.includes('.') || candidateRaw.length <= 5) {
        const paise = parsePlausibleRupeeAmount(candidateRaw);
        if (paise) return paise;
      }
    }
  }

  // Priority 3: Standalone line with formatted number + decimals or Indian comma grouping (e.g. "10,000.00" or "2,907")
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const prev = i > 0 ? lines[i - 1] : '';
    if (ID_CONTEXT_LINE_RE.test(prev)) continue;
    const formatted = line.match(/^(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|[\d,]+\.\d{2})$/);
    if (formatted) {
      const paise = parsePlausibleRupeeAmount(formatted[1]);
      if (paise) return paise;
    }
  }

  // Priority 4: Contextual clean integer fallback (e.g., GPay/PhonePe hero "180" when OCR dropped ₹ entirely)
  const UPI_HERO_ANCHOR_RE =
    /^(?:paid(?:\s+to)?|received(?:\s+from)?|from\s+.+|to\s+.+|completed|transaction\s+successful|transfer\s+successful|payment\s+successful|paid\s+successfully|pay\s+again|✓|✔)$/i;

  let bestPaise: number | null = null;
  let bestScore = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const numMatch = line.match(/^(\d{1,6}(?:\.\d{1,2})?)$/);
    if (!numMatch) continue;

    const rawToken = numMatch[1];
    if (last4Hint && rawToken === last4Hint) continue;

    const prev = i > 0 ? lines[i - 1] : '';
    const next = i + 1 < lines.length ? lines[i + 1] : '';
    const nearWindow = lines.slice(Math.max(0, i - 2), Math.min(lines.length, i + 3));
    const hasHeroAnchor = nearWindow.some((w) => UPI_HERO_ANCHOR_RE.test(w));

    // Skip reference/account numbers and date years unless directly next to a payment hero anchor
    if (ID_CONTEXT_LINE_RE.test(prev)) continue;
    const intVal = Number(rawToken.split('.')[0]);
    if (/^(?:19\d{2}|20\d{2})$/.test(rawToken) && !hasHeroAnchor) continue;
    if (intVal <= 0 || intVal > 500_000) continue;

    // Require at least some receipt context (hero anchor OR early position before ID lines)
    if (!hasHeroAnchor && i > 5) continue;

    let score = 0;
    if (UPI_HERO_ANCHOR_RE.test(prev) || UPI_HERO_ANCHOR_RE.test(next)) score += 4;
    else if (hasHeroAnchor) score += 2;
    if (i <= 4) score += 2;
    if (rawToken.includes('.')) score += 1;

    if (score > bestScore) {
      const paise = parsePlausibleRupeeAmount(rawToken);
      if (paise) {
        bestScore = score;
        bestPaise = paise;
      }
    }
  }

  return bestPaise;
}

function extractReferenceId(lines: string[], text: string): string | null {
  // Stacked labels across GPay, PhonePe, Paytm, BHIM, CRED, Amazon Pay, Super.money, Navi, YONO, iMobile, Kotak 811, Axis
  for (let i = 0; i < lines.length - 1; i++) {
    if (
      /^(?:upi\s+(?:transaction|reference|ref\.?)\s*(?:id|no\.?|number)?|(?:google|npci|google\/npci)\s+transaction\s+(?:id|ref\.?)|transaction\s+(?:reference\s*(?:no\.?|number|id)?|id)|utr(?:\s*(?:no\.?|number|id))?|rrn|approval\s+(?:no\.?|number)|order\s*id|ref(?:erence)?\s*(?:no\.?|number|id)?|txn\s*id)$/i.test(
        lines[i],
      )
    ) {
      const next = lines[i + 1].match(/^([A-Z0-9]{8,24})$/i);
      if (next) return next[1];
    }
  }

  // Inline labels like "Ref No:- 622591677085", "UPI Ref. No.: ...", "Ref ID: ...", "Approval Number: ..."
  const inline = text.match(
    /(?:upi[ \t]+(?:ref(?:erence)?\.?|txn|transaction)[ \t]*(?:no\.?|number|id)?|(?:google|npci|google\/npci)[ \t]+transaction[ \t]+(?:id|ref\.?)|transaction[ \t]+(?:reference[ \t]*(?:no\.?|number|id)?|id)|ref(?:erence)?\.?[ \t]*(?:no\.?|number|id)?|approval[ \t]+(?:no\.?|number)|order[ \t]*id|utr(?:[ \t]*(?:no\.?|id))?|rrn|txn[ \t]*id)[ \t]*[:\-#]*[ \t]*([A-Z0-9]{8,24})(?![@\-a-zA-Z0-9_])/i,
  );
  if (inline) return inline[1];

  // ICICI SMS pattern: UPI-vpa-123456789012-Merchant
  const iciciRef = text.match(/\bUPI-[^-\s]+-(\d{10,16})\b/i);
  if (iciciRef) return iciciRef[1];

  return null;
}

function extractBankAndLast4(text: string): { bankHint: string | null; last4Hint: string | null } {
  let bankHint: string | null = null;
  for (const entry of BANK_KEYWORDS) {
    if (entry.pattern.test(text)) {
      bankHint = entry.label;
      break;
    }
  }

  // Prefer bank/account/A/c lines first, avoiding masked UPI handles like "····4203@postbank"
  const bankTrailing = text.match(
    /\b(?:bank|savings|current|account|acct|card)\b[^\n\d@]{0,24}(?:\*+|X+|x+)?(\d{4})\b(?!\s*@)/i,
  );
  if (bankTrailing) {
    return { bankHint, last4Hint: bankTrailing[1] };
  }

  // Match masked account ("XXXXXX6613", "XX4821", "A/c **7310", "A/c no. XX1234", "Acct *1234")
  const masked = text.match(
    /(?:[Xx*•·]{2,}|(?:a\/?c|acct)(?:\s+no\.?)?[:\s.\-*Xx]*)\s*(\d{4})\b(?!\s*@)/i,
  );
  if (masked) {
    return { bankHint, last4Hint: masked[1] };
  }

  return { bankHint, last4Hint: null };
}

function matchAccount(
  accounts: ReceiptAccountHint[],
  bankHint: string | null,
  last4Hint: string | null,
): string | null {
  if (accounts.length === 0) return null;

  if (last4Hint) {
    const byLast4 = accounts.find((a) => (a.last4 ?? '').trim() === last4Hint);
    if (byLast4) return byLast4.id;
  }

  if (bankHint) {
    const needle = bankHint.toLowerCase();
    const byBank = accounts.filter(
      (a) =>
        (a.bankName ?? '').toLowerCase().includes(needle) ||
        a.name.toLowerCase().includes(needle),
    );
    if (byBank.length === 1) return byBank[0].id;
    if (byBank.length > 1) return byBank[0].id;
  }

  return null;
}

function cleanPayeeCandidateOrVpa(raw: string): string {
  const cleaned = cleanPayeeValue(raw);
  if (isUsefulPayee(cleaned)) return cleaned;
  const vpaMatch = cleaned.match(/^([a-z0-9._-]{2,})@[a-z0-9._-]+$/i);
  if (vpaMatch && !/^[\d]+$/.test(vpaMatch[1])) {
    return vpaMatch[1];
  }
  return '';
}

function extractPayee(lines: string[], text: string, direction: 'expense' | 'income'): string {
  // Label-above-value stacked checks across GPay, PhonePe, Paytm, BHIM, SBI YONO, HDFC, ICICI, Axis, IPPB
  const stackedLabels: Array<{ pattern: RegExp }> =
    direction === 'income'
      ? [
          { pattern: /^received\s+from$/i },
          { pattern: /^credited\s+by$/i },
          { pattern: /^sender(?:\s+name)?$/i },
          { pattern: /^remitter(?:\s+(?:name|details))?$/i },
          { pattern: /^from$/i },
          { pattern: /^paid\s+to$/i },
          { pattern: /^benef.?ciary(?:\s+(?:name|details))?$/i },
        ]
      : [
          { pattern: /^paid\s+to$/i },
          { pattern: /^biller(?:\s+name)?$/i },
          { pattern: /^benef.?ciary(?:\s+(?:name|details))?$/i },
          { pattern: /^(?:sent|transfer(?:red)?|payment)\s+to$/i },
          { pattern: /^merchant(?:\s+name)?$/i },
          { pattern: /^recipient(?:\s+name)?$/i },
          { pattern: /^payee(?:\s+name)?$/i },
          { pattern: /^to$/i },
          { pattern: /^banking\s+name$/i },
        ];

  for (const { pattern } of stackedLabels) {
    for (let i = 0; i < lines.length - 1; i++) {
      if (pattern.test(lines[i])) {
        const candidate = cleanPayeeCandidateOrVpa(lines[i + 1]);
        if (candidate) return candidate;
      }
    }
  }

  // Inline key: value patterns on trimmed lines
  const inlinePatterns =
    direction === 'income'
      ? [
          /^received\s+from\s*[:\-]?\s*(.+)$/i,
          /^credited\s+by\s*[:\-]?\s*(.+)$/i,
          /^from\s*[:\-]?\s+(?!account\b)(.+)$/i,
          /^sender(?:\s+name)?\s*[:\-]\s*(.+)$/i,
          /^remitter(?:\s+name)?\s*[:\-]\s*(.+)$/i,
          /\binfo:\s*upi\/([^.\n,]+)/i,
        ]
      : [
          /^paid\s+to\s*[:\-]?\s*(.+)$/i,
          /^biller(?:\s+name)?\s*[:\-]?\s*(.+)$/i,
          /^benef.?ciary(?:\s+name)?\s*[:\-]\s*(.+)$/i,
          /^(?:sent|transfer(?:red)?|trf)\s+to\s*[:\-]?\s*(.+)$/i,
          /^payee(?:\s+name)?\s*[:\-]\s*(.+)$/i,
          /^recipient(?:\s+name)?\s*[:\-]\s*(.+)$/i,
          /^to\s*[:\-]\s*(.+)$/i,
          /^banking\s+name\s*[:\-]\s*(.+)$/i,
        ];

  for (const re of inlinePatterns) {
    for (const line of lines) {
      const m = line.match(re);
      if (m) {
        const candidate = cleanPayeeCandidateOrVpa(m[1]);
        if (candidate) return candidate;
      }
    }
  }

  // ICICI SMS pattern: UPI-vpa-ref-Merchant
  const iciciMerchant = text.match(/\bUPI-[^-\s]+-\d{10,16}-([A-Za-z0-9 &._-]{2,40}?)(?=[.,;\n]|$)/i);
  if (iciciMerchant) {
    const candidate = cleanPayeeCandidateOrVpa(iciciMerchant[1]);
    if (candidate) return candidate;
  }

  // HDFC/SBI/Axis SMS style fallback: "... trf to ZOMATO ...", "... to VPA name@ybl ...", "... by UPI:sender@sbi ..."
  if (direction === 'expense') {
    const smsPayee = text.match(
      /\b(?:trf\s+to|to\s+vpa|towards\s+vpa|by\s+upi\s+to|to|at|towards)\s+([A-Za-z][A-Za-z0-9 &._@-]{1,48}?)(?=\s+(?:on|via|ref|upi|\(upi|avbl|avl|bal|date|\d{2}[/-])|[.,;]|$)/i,
    );
    if (smsPayee) {
      const candidate = cleanPayeeCandidateOrVpa(smsPayee[1]);
      if (candidate) return candidate;
    }
  } else {
    const smsSender = text.match(
      /\b(?:from\s+vpa|by\s+vpa|by\s+upi[:\s-]+|from)\s+([A-Za-z][A-Za-z0-9 &._@-]{1,48}?)(?=\s+(?:on|via|ref|upi|\(upi|avbl|avl|bal|into|\d{2}[/-])|[.,;]|$)/i,
    );
    if (smsSender) {
      const candidate = cleanPayeeCandidateOrVpa(smsSender[1]);
      if (candidate) return candidate;
    }
  }

  return '';
}

function extractRemark(lines: string[]): string {
  for (let i = 0; i < lines.length; i++) {
    const inline = lines[i].match(/^(?:remark|remarks)\s*[:\-]\s*(.+)$/i);
    if (inline && inline[1].trim()) return inline[1].trim();
    if (/^(?:remark|remarks)\s*[:\-]?$/i.test(lines[i]) && i + 1 < lines.length) {
      const next = lines[i + 1].trim();
      if (next && !/^(?:utr|ref|date|amount)/i.test(next)) return next;
    }
  }
  return '';
}

function extractUserNotePill(lines: string[]): string {
  // GPay shows a short user memo pill between the ₹ amount and "Completed"
  const amountIdx = lines.findIndex((l) => /^(?:₹|rs\.?|inr)\s*[\d,]+/i.test(l));
  const completedIdx = lines.findIndex((l) => /^(?:completed|paid|transaction\s+successful)$/i.test(l));
  if (amountIdx >= 0 && completedIdx > amountIdx + 1 && completedIdx - amountIdx <= 3) {
    const middle = lines
      .slice(amountIdx + 1, completedIdx)
      .filter((l) => l.length >= 2 && l.length <= 40 && !/^\d+$/.test(l));
    if (middle.length === 1) return middle[0];
  }
  return '';
}

/**
 * Pure multi-bank / multi-app receipt and bank SMS parser (`₹0`, 100% on-device).
 * Normalizes stacked labels (GPay, PhonePe, IPPB, Paytm) and inline key/value SMS text
 * into pre-fill fields for human review before saving.
 */
export function parseReceiptText(
  rawText: string,
  accounts: ReceiptAccountHint[] = [],
): ParsedReceipt {
  const normalized = rawText.replace(/\r/g, '');
  const lines = normalized
    .split('\n')
    .map(cleanLine)
    .filter((l) => l.length > 0);

  // Direction detection
  const hasStrongExpense =
    /\b(?:paid\s+to|biller(?:\s+name)?|debit\s+account|debited(?:\s+from)?|debited\s+for|paid\s+from|sent\s+from|payment\s+to|sent\s+to|benef.?ciary\s+name|spent\s+at|trf\s+to|paid\s+(?:₹|rss?\.?|inr))\b/i.test(
      normalized,
    );
  const hasStrongIncome =
    /\b(?:received\s+from|received\s+(?:₹|rss?\.?|inr)|credited(?:\s+(?:to|with|by))?|credit\s+account|deposited)\b/i.test(
      normalized,
    ) || (!hasStrongExpense && lines.some((l) => /^from\s+(?!account\b)[a-z]/i.test(l)));

  const direction: 'expense' | 'income' = hasStrongIncome && !hasStrongExpense ? 'income' : 'expense';

  const { bankHint, last4Hint } = extractBankAndLast4(normalized);
  const amountPaise = extractAmountPaise(lines, normalized, last4Hint);
  const date = extractDate(normalized);
  const payee = extractPayee(lines, normalized, direction);
  const referenceId = extractReferenceId(lines, normalized);
  const matchedAccountId = matchAccount(accounts, bankHint, last4Hint);

  const noteParts: string[] = [];
  const memoPill = extractUserNotePill(lines);
  const remark = extractRemark(lines);
  if (memoPill && memoPill.toLowerCase() !== payee.toLowerCase()) {
    noteParts.push(memoPill);
  } else if (remark && remark.toLowerCase() !== payee.toLowerCase()) {
    noteParts.push(remark);
  }
  if (referenceId) {
    noteParts.push(`Ref: ${referenceId}`);
  }
  const notes = noteParts.join(' · ');

  let score = 0;
  if (amountPaise && amountPaise > 0) score += 2;
  if (payee) score += 1;
  if (date) score += 1;
  const confidence: ParsedReceipt['confidence'] =
    score >= 4 ? 'high' : score >= 2 ? 'medium' : 'low';

  return {
    direction,
    amountPaise,
    date,
    payee,
    notes,
    referenceId,
    matchedAccountId,
    bankHint,
    last4Hint,
    confidence,
    rawText,
  };
}
