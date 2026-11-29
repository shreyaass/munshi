import type { ReceiptAccountHint } from './receipt.js';

export type StatementDirection = 'expense' | 'income';

export interface StatementColumnMapping {
  dateIndex: number | null;
  narrationIndex: number | null;
  debitIndex: number | null;
  creditIndex: number | null;
  amountIndex: number | null;
  typeIndex: number | null;
  referenceIndex: number | null;
}

export interface StatementAccountHint {
  accountId: string | null;
  accountName: string | null;
  bankName: string | null;
  last4: string | null;
}

export interface ExistingStatementTx {
  id: string;
  direction: StatementDirection;
  date: string;
  amountPaise: number;
  accountId: string;
  payee: string;
  notes: string;
}

export interface StatementCategoryLite {
  id: string;
  name: string;
  type: 'expense' | 'income';
}

export interface StatementCandidate {
  rowIndex: number;
  date: string;
  direction: StatementDirection;
  amountPaise: number;
  payee: string;
  rawNarration: string;
  notes: string;
  referenceId: string | null;
  categoryId: string;
  isDuplicate: boolean;
  duplicateReason: string | null;
  selected: boolean;
}

const KNOWN_BANKS = [
  'HDFC',
  'KOTAK',
  'SBI',
  'STATE BANK',
  'ICICI',
  'AXIS',
  'INDIA POST',
  'IPPB',
  'IDFC',
  'YES BANK',
  'INDUSIND',
  'PNB',
  'PUNJAB NATIONAL',
  'CANARA',
  'BANK OF BARODA',
  'BOB',
  'FEDERAL',
  'UNION BANK',
  'PAYTM',
  'AIRTEL PAYMENTS',
];

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function makeValidISO(year: number, month: number, day: number): string | null {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() + 1 !== month ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function expandTwoDigitYear(y: number): number {
  return y < 100 ? (y >= 70 ? 1900 + y : 2000 + y) : y;
}

/** Converts an Excel serial day number to YYYY-MM-DD. */
function excelSerialToISO(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 25000 || serial > 80000) return null;
  const wholeDays = Math.floor(serial);
  const utcMs = Date.UTC(1899, 11, 30) + wholeDays * 86_400_000;
  const d = new Date(utcMs);
  return makeValidISO(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/**
 * Normalizes CSV / XLSX bank statement date cells to Munshi's `YYYY-MM-DD`.
 * Supports Excel serial numbers, ISO strings, `DD/MM/YYYY`, `DD-MM-YY`, `DD MMM YYYY`, etc.
 */
export function normalizeStatementDate(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return makeValidISO(raw.getFullYear(), raw.getMonth() + 1, raw.getDate());
  }
  if (typeof raw === 'number') {
    return excelSerialToISO(raw);
  }

  let s = String(raw).trim();
  if (!s) return null;

  // Numeric Excel serial string (e.g., "46355" or "46355.5")
  if (/^\d{5}(?:\.\d+)?$/.test(s)) {
    const serial = Number(s);
    const iso = excelSerialToISO(serial);
    if (iso) return iso;
  }

  // Strip trailing time components ("29/11/2026 14:35:00", "2026-11-29T09:00:00Z")
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    return makeValidISO(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  s = s.replace(/\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?$/i, '').trim();

  // DD MMM YYYY or DD-MMM-YY
  const dmyText = s.match(/^(\d{1,2})[\s/.-]+([A-Za-z]{3,9})[\s/,.-]+(\d{2,4})$/);
  if (dmyText) {
    const day = Number(dmyText[1]);
    const month = MONTHS[dmyText[2].toLowerCase()];
    const year = expandTwoDigitYear(Number(dmyText[3]));
    if (month) return makeValidISO(year, month, day);
  }

  // MMM DD, YYYY
  const mdyText = s.match(/^([A-Za-z]{3,9})[\s.-]+(\d{1,2})[\s,.-]+(\d{2,4})$/);
  if (mdyText) {
    const month = MONTHS[mdyText[1].toLowerCase()];
    const day = Number(mdyText[2]);
    const year = expandTwoDigitYear(Number(mdyText[3]));
    if (month) return makeValidISO(year, month, day);
  }

  // DD/MM/YYYY or DD-MM-YYYY (Indian banks default to D/M/Y; fallback to M/D/Y if middle > 12)
  const dmyNum = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (dmyNum) {
    const first = Number(dmyNum[1]);
    const second = Number(dmyNum[2]);
    const year = expandTwoDigitYear(Number(dmyNum[3]));
    if (second > 12 && first <= 12) {
      return makeValidISO(year, first, second);
    }
    return makeValidISO(year, second, first);
  }

  return null;
}

export interface ParsedStatementAmount {
  paise: number;
  directionHint?: StatementDirection;
}

/**
 * Parses bank statement currency strings or numbers into integer paise.
 * Recognizes commas, `₹`/`Rs.`/`INR`, accounting parentheses `(450.00)`, and `DR`/`CR` suffixes.
 */
export function parseStatementAmount(raw: unknown): ParsedStatementAmount | null {
  if (raw === null || raw === undefined || typeof raw === 'boolean') return null;

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw === 0) return null;
    const paise = Math.round(Math.abs(raw) * 100);
    if (paise <= 0) return null;
    return {
      paise,
      directionHint: raw < 0 ? 'expense' : undefined,
    };
  }

  let s = String(raw).trim();
  if (!s || /^[-–—]+$/.test(s) || /^n\/?a$/i.test(s) || /^nil$/i.test(s)) return null;

  let directionHint: StatementDirection | undefined;
  if (/\b(?:dr|debit)\b/i.test(s)) directionHint = 'expense';
  else if (/\b(?:cr|credit)\b/i.test(s)) directionHint = 'income';

  const isParensNegative = /^\(.*\)$/.test(s);
  s = s.replace(/[()]/g, '');

  // Remove currency prefixes and Dr/Cr markers
  s = s
    .replace(/(?:₹|rs\.?|inr|\$|€|£)/gi, '')
    .replace(/\b(?:dr|cr|debit|credit)\b/gi, '')
    .replace(/[,\s]/g, '');

  if (s.startsWith('-')) {
    directionHint = 'expense';
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    directionHint = directionHint ?? 'income';
    s = s.slice(1);
  } else if (isParensNegative) {
    directionHint = 'expense';
  }

  if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
  const value = Number(s);
  if (!Number.isFinite(value) || value <= 0) return null;

  const paise = Math.round(value * 100);
  if (paise <= 0) return null;

  return { paise, directionHint };
}

function countDelimiterOutsideQuotes(line: string, delim: string): number {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') i++;
      else inQuotes = !inQuotes;
    } else if (!inQuotes && ch === delim) {
      count++;
    }
  }
  return count;
}

function detectCsvDelimiter(text: string): string {
  const sampleLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 15);
  const candidates = [',', ';', '\t', '|'];
  let bestDelim = ',';
  let bestScore = 0;

  for (const delim of candidates) {
    const counts = sampleLines.map((l) => countDelimiterOutsideQuotes(l, delim));
    const nonZero = counts.filter((c) => c > 0);
    if (nonZero.length === 0) continue;
    const total = nonZero.reduce((a, b) => a + b, 0);
    if (total > bestScore) {
      bestScore = total;
      bestDelim = delim;
    }
  }
  return bestDelim;
}

/**
 * RFC-4180 CSV/TSV/delimited parser with BOM stripping and delimiter auto-detection.
 */
export function parseCsvGrid(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  if (!text.trim()) return [];

  const delim = detectCsvDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }

  return rows;
}

/** Normalizes arbitrary 2D cells (from XLSX or CSV) into trimmed string rows. */
export function normalizeStatementGrid(rawGrid: unknown[][]): string[][] {
  return rawGrid
    .map((row) =>
      (Array.isArray(row) ? row : []).map((cell) => {
        if (cell === null || cell === undefined) return '';
        if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
          return makeValidISO(cell.getFullYear(), cell.getMonth() + 1, cell.getDate()) ?? '';
        }
        return String(cell).trim();
      }),
    )
    .filter((row) => row.some((c) => c.length > 0));
}

function scoreHeaderCell(cell: string): number {
  const h = cell.toLowerCase().replace(/[^a-z0-9/.\s]/g, ' ').trim();
  if (!h) return 0;
  if (/\b(?:txn|transaction|value|tran|posting)?\s*date\b/.test(h)) return 3;
  if (/\b(?:narration|particulars|description|remarks|details|memo|payee|merchant)\b/.test(h)) return 3;
  if (/\b(?:withdrawal|debit|deposit|credit|dr|cr)\b/.test(h)) return 3;
  if (/\b(?:amount|balance|ref|utr|cheque|chq)\b/.test(h)) return 2;
  return 0;
}

/**
 * Finds the table header row in bank statements that include top account summary lines.
 */
export function detectStatementHeaderRow(grid: string[][]): {
  headerRowIndex: number;
  headers: string[];
} {
  if (grid.length === 0) return { headerRowIndex: 0, headers: [] };

  const scanLimit = Math.min(grid.length, 35);
  let bestIdx = 0;
  let bestScore = -1;

  for (let i = 0; i < scanLimit; i++) {
    const row = grid[i];
    const nonEmpty = row.filter((c) => c.length > 0);
    if (nonEmpty.length < 2) continue;
    const score = nonEmpty.reduce((sum, cell) => sum + scoreHeaderCell(cell), 0);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestScore <= 0) {
    const fallbackIdx = grid.findIndex((r) => r.filter(Boolean).length >= 2);
    bestIdx = fallbackIdx >= 0 ? fallbackIdx : 0;
  }

  const rawHeaders = grid[bestIdx] ?? [];
  const maxCols = Math.max(
    rawHeaders.length,
    ...grid.slice(bestIdx, bestIdx + 10).map((r) => r.length),
  );

  const headers: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    const label = rawHeaders[c]?.trim();
    headers.push(label || `Column ${c + 1}`);
  }

  return { headerRowIndex: bestIdx, headers };
}

/** Infers column indices from statement header names. */
export function suggestStatementMapping(headers: string[]): StatementColumnMapping {
  const norm = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());

  const findBest = (patterns: Array<{ re: RegExp; weight: number }>, exclude?: RegExp): number | null => {
    let bestIdx: number | null = null;
    let bestWeight = 0;
    norm.forEach((h, idx) => {
      if (!h || (exclude && exclude.test(h))) return;
      for (const p of patterns) {
        if (p.re.test(h) && p.weight > bestWeight) {
          bestWeight = p.weight;
          bestIdx = idx;
        }
      }
    });
    return bestIdx;
  };

  const dateIndex = findBest([
    { re: /\b(?:txn|transaction|tran|posting)\s*date\b/, weight: 10 },
    { re: /^date$/, weight: 9 },
    { re: /\bdate\b/, weight: 6 },
    { re: /\bvalue\s*date\b/, weight: 4 },
  ]);

  const narrationIndex = findBest([
    { re: /\b(?:narration|particulars|transaction\s*remarks|transaction\s*details)\b/, weight: 10 },
    { re: /\b(?:description|remarks|payee|merchant)\b/, weight: 8 },
    { re: /\b(?:details|memo)\b/, weight: 6 },
  ]);

  const debitIndex = findBest(
    [
      { re: /\b(?:withdrawal|debit)\s*(?:amt|amount)?\b/, weight: 10 },
      { re: /^dr$/, weight: 8 },
      { re: /\b(?:paid\s*out|debited)\b/, weight: 7 },
    ],
    /\b(?:balance|date|account|no|type|indicator)\b/,
  );

  const creditIndex = findBest(
    [
      { re: /\b(?:deposit|credit)\s*(?:amt|amount)?\b/, weight: 10 },
      { re: /^cr$/, weight: 8 },
      { re: /\b(?:paid\s*in|credited)\b/, weight: 7 },
    ],
    /\b(?:balance|date|account|no|type|indicator)\b/,
  );

  const amountIndex =
    debitIndex === null && creditIndex === null
      ? findBest(
          [
            { re: /\b(?:txn|transaction)?\s*(?:amount|amt)\b/, weight: 10 },
            { re: /\bvalue\b/, weight: 4 },
          ],
          /\b(?:balance|date)\b/,
        )
      : null;

  const typeIndex =
    amountIndex !== null
      ? findBest([
          { re: /\b(?:dr\s*cr|drcr|debit\s*credit|cr\s*dr)\b/, weight: 10 },
          { re: /\b(?:type|txn\s*type|transaction\s*type|indicator|sign)\b/, weight: 8 },
        ])
      : null;

  const referenceIndex = findBest([
    { re: /\b(?:utr|chq|cheque|ref)\b/, weight: 9 },
    { re: /\b(?:reference|txn\s*id|transaction\s*id)\b/, weight: 7 },
  ]);

  return {
    dateIndex,
    narrationIndex,
    debitIndex,
    creditIndex,
    amountIndex,
    typeIndex,
    referenceIndex,
  };
}

/** Matches top statement header rows (before column titles) against user Accounts. */
export function extractStatementAccountHint(
  grid: string[][],
  headerRowIndex: number,
  accounts: ReceiptAccountHint[],
): StatementAccountHint {
  const topLines = grid
    .slice(0, Math.max(1, headerRowIndex))
    .map((r) => r.filter(Boolean).join(' '))
    .filter(Boolean)
    .join('\n');

  const upper = topLines.toUpperCase();
  const bankName = KNOWN_BANKS.find((b) => upper.includes(b)) ?? null;

  const last4Match =
    topLines.match(/(?:a\/c|acct?|account|card)[^\n\d]{0,18}[x*\d]{2,14}(\d{4})\b/i) ??
    topLines.match(/[x*]{4,}(\d{4})\b/i);
  const last4 = last4Match ? last4Match[1] : null;

  let bestAcc: ReceiptAccountHint | null = null;
  let bestScore = 0;

  for (const acc of accounts) {
    let score = 0;
    const accLast4 = acc.last4?.trim();
    const accBank = acc.bankName?.trim().toLowerCase();
    const accName = acc.name.trim().toLowerCase();

    if (accLast4 && last4 && accLast4 === last4) score += 10;
    else if (accLast4 && topLines.includes(accLast4)) score += 6;

    if (accBank && bankName && (bankName.toLowerCase().includes(accBank) || accBank.includes(bankName.toLowerCase()))) {
      score += 5;
    }
    if (accName && topLines.toLowerCase().includes(accName)) {
      score += 4;
    }

    if (score > bestScore) {
      bestScore = score;
      bestAcc = acc;
    }
  }

  return {
    accountId: bestAcc?.id ?? null,
    accountName: bestAcc?.name ?? null,
    bankName,
    last4,
  };
}

function titleCaseName(raw: string): string {
  return raw
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length <= 2 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
}

/** Extracts a readable payee and reference from noisy UPI/NEFT/POS narration strings. */
export function extractNarrationDetails(
  rawNarration: string,
  explicitRef?: string,
): { payee: string; referenceId: string | null; notes: string } {
  const cleanRaw = rawNarration.replace(/\s+/g, ' ').trim();
  let referenceId: string | null = null;

  const cleanExplicit = explicitRef?.trim() ?? '';
  if (cleanExplicit && !/^0+$/.test(cleanExplicit) && !/^[-–—]+$/.test(cleanExplicit)) {
    referenceId = cleanExplicit;
  } else {
    const utrMatch = cleanRaw.match(/\b(\d{12,18})\b/);
    if (utrMatch) referenceId = utrMatch[1];
  }

  const tokens = cleanRaw
    .split(/[\/|\-]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const noisePrefix = /^(?:upi|upiar|dr|cr|neft|imps|rtgs|ach|nach|pos|atm|wdl|mb|ib|to|by|from|trf|transfer|p2m|p2a|pay|payment)$/i;
  const ifscRe = /^[A-Z]{4}0[A-Z0-9]{6}$/i;
  const maskedDigitsRe = /^[x*]{3,}\d*$/i;
  const upiHandleRe = /^[\w.-]+@[\w.-]+$/;

  let candidateName = '';
  for (const tok of tokens) {
    if (noisePrefix.test(tok)) continue;
    if (/^\d{5,}$/.test(tok)) continue;
    if (ifscRe.test(tok)) continue;
    if (maskedDigitsRe.test(tok)) continue;
    if (upiHandleRe.test(tok)) continue;
    if (/^(?:okicici|okhdfcbank|oksbi|okaxis|ybl|ibl|axl|paytm)$/i.test(tok)) continue;
    if (tok.length < 2) continue;
    candidateName = tok;
    break;
  }

  if (!candidateName) {
    const handle = tokens.find((t) => upiHandleRe.test(t));
    if (handle) {
      candidateName = handle.split('@')[0].replace(/[._-]+/g, ' ');
    } else {
      candidateName = cleanRaw;
    }
  }

  const normalizedPayee =
    candidateName === candidateName.toUpperCase() && /[A-Z]/.test(candidateName)
      ? titleCaseName(candidateName)
      : candidateName;

  const payee = normalizedPayee.slice(0, 60).trim() || 'Bank entry';

  const noteParts: string[] = [];
  if (referenceId && !cleanRaw.includes(referenceId)) {
    noteParts.push(`Ref ${referenceId}`);
  }
  if (cleanRaw && cleanRaw.toLowerCase() !== payee.toLowerCase()) {
    noteParts.push(cleanRaw.slice(0, 120));
  }

  return {
    payee,
    referenceId,
    notes: noteParts.join(' · '),
  };
}

const CATEGORY_HINTS: Array<{ keywords: RegExp; categoryNames: RegExp; direction?: StatementDirection }> = [
  {
    direction: 'expense',
    keywords: /\b(?:swiggy|zomato|eats|cafe|coffee|starbucks|chai|restaurant|hotel|bakery|pizza|burger|biryani|blinkit|zepto|instamart|dmart|bigbasket|grocery|groceries|supermarket)\b/i,
    categoryNames: /\b(?:food|dining|grocer|cafe|eat|snack)\b/i,
  },
  {
    direction: 'expense',
    keywords: /\b(?:uber|ola|rapido|metro|irctc|rail|fuel|petrol|diesel|shell|hpcl|bpcl|iocl|fastag|toll|parking|flight|indigo|airindia|bus|redbus)\b/i,
    categoryNames: /\b(?:transport|travel|commute|fuel|cab|auto)\b/i,
  },
  {
    direction: 'expense',
    keywords: /\b(?:amazon|flipkart|myntra|ajio|nykaa|meesho|decathlon|ikea|apple|croma|reliance digital|mall)\b/i,
    categoryNames: /\b(?:shop|shopping|cloth|electronic|personal)\b/i,
  },
  {
    direction: 'expense',
    keywords: /\b(?:airtel|jio|vi|vodafone|bsnl|bescom|tata power|electricity|gas|water|broadband|wifi|recharge|bill|rent|maintenance|netflix|spotify|youtube|prime)\b/i,
    categoryNames: /\b(?:bill|utilit|rent|recharg|subscri|housing|internet)\b/i,
  },
  {
    direction: 'expense',
    keywords: /\b(?:pharmacy|apollo|medplus|1mg|pharmeasy|hospital|clinic|doctor|diagnostic|dental|health)\b/i,
    categoryNames: /\b(?:health|medical|medicine|doctor)\b/i,
  },
  {
    direction: 'income',
    keywords: /\b(?:salary|payroll|stipend|payout|wage|consulting|freelance)\b/i,
    categoryNames: /\b(?:salary|pay|freelance|work|income)\b/i,
  },
  {
    direction: 'income',
    keywords: /\b(?:interest|dividend|cashback|refund|reversal|rebate)\b/i,
    categoryNames: /\b(?:interest|refund|cashback|invest|other)\b/i,
  },
];

/** Picks the best category for a statement row using payee memory first, then keyword heuristics. */
export function suggestStatementCategoryId(
  payee: string,
  rawNarration: string,
  direction: StatementDirection,
  categories: StatementCategoryLite[],
  payeeMemory?: ReadonlyMap<string, string>,
): string {
  const dirCats = categories.filter((c) => c.type === direction);
  if (dirCats.length === 0) return categories[0]?.id ?? '';

  const memKey = payee.trim().toLowerCase().replace(/\s+/g, ' ');
  if (memKey && payeeMemory?.has(memKey)) {
    const remembered = payeeMemory.get(memKey)!;
    if (dirCats.some((c) => c.id === remembered)) {
      return remembered;
    }
  }

  const hay = `${payee} ${rawNarration}`;
  for (const hint of CATEGORY_HINTS) {
    if (hint.direction && hint.direction !== direction) continue;
    if (hint.keywords.test(hay)) {
      const cat = dirCats.find((c) => hint.categoryNames.test(c.name));
      if (cat) return cat.id;
    }
  }

  const other = dirCats.find((c) => /\bother|misc|general\b/i.test(c.name));
  return other?.id ?? dirCats[0].id;
}

function isSummaryOrNoiseRow(narration: string): boolean {
  const s = narration.trim().toLowerCase();
  if (!s) return false;
  return /^(?:opening\s+balance|closing\s+balance|balance\s+b\/f|balance\s+c\/f|brought\s+forward|carried\s+forward|total\b|grand\s+total|statement\s+summary)/.test(
    s,
  );
}

export interface BuildCandidatesOptions {
  grid: string[][];
  headerRowIndex: number;
  mapping: StatementColumnMapping;
  targetAccountId: string;
  existingTransactions: ExistingStatementTx[];
  categories: StatementCategoryLite[];
  payeeMemory?: ReadonlyMap<string, string>;
}

/**
 * Converts mapped statement rows into reviewable candidates with duplicate flags.
 */
export function buildStatementCandidates(opts: BuildCandidatesOptions): StatementCandidate[] {
  const {
    grid,
    headerRowIndex,
    mapping,
    targetAccountId,
    existingTransactions,
    categories,
    payeeMemory,
  } = opts;

  if (mapping.dateIndex === null) return [];
  const hasSplitAmounts = mapping.debitIndex !== null || mapping.creditIndex !== null;
  if (!hasSplitAmounts && mapping.amountIndex === null) return [];

  // Build consumable multiset for (date, direction, amountPaise) within the selected account
  const existingCounts = new Map<string, number>();
  const existingRefs: string[] = [];

  for (const tx of existingTransactions) {
    if (targetAccountId && tx.accountId && tx.accountId !== targetAccountId) continue;
    const key = `${tx.date}|${tx.direction}|${tx.amountPaise}`;
    existingCounts.set(key, (existingCounts.get(key) ?? 0) + 1);
  }

  for (const tx of existingTransactions) {
    if (tx.notes) existingRefs.push(tx.notes.toLowerCase());
  }

  const out: StatementCandidate[] = [];

  for (let r = headerRowIndex + 1; r < grid.length; r++) {
    const row = grid[r];
    if (!row || row.every((c) => !c)) continue;

    const date = normalizeStatementDate(row[mapping.dateIndex]);
    if (!date) continue;

    const rawNarration =
      mapping.narrationIndex !== null ? (row[mapping.narrationIndex] ?? '').trim() : '';
    if (isSummaryOrNoiseRow(rawNarration)) continue;

    let direction: StatementDirection | null = null;
    let amountPaise: number | null = null;

    if (hasSplitAmounts) {
      const debit = mapping.debitIndex !== null ? parseStatementAmount(row[mapping.debitIndex]) : null;
      const credit = mapping.creditIndex !== null ? parseStatementAmount(row[mapping.creditIndex]) : null;

      if (debit && debit.paise > 0) {
        direction = 'expense';
        amountPaise = debit.paise;
      } else if (credit && credit.paise > 0) {
        direction = 'income';
        amountPaise = credit.paise;
      }
    } else if (mapping.amountIndex !== null) {
      const parsedAmt = parseStatementAmount(row[mapping.amountIndex]);
      if (parsedAmt && parsedAmt.paise > 0) {
        amountPaise = parsedAmt.paise;
        const typeRaw =
          mapping.typeIndex !== null ? (row[mapping.typeIndex] ?? '').trim().toLowerCase() : '';
        if (/\b(?:cr|credit|in|deposit)\b/.test(typeRaw)) {
          direction = 'income';
        } else if (/\b(?:dr|debit|out|withdrawal|expense)\b/.test(typeRaw)) {
          direction = 'expense';
        } else {
          direction = parsedAmt.directionHint ?? 'expense';
        }
      }
    }

    if (!direction || !amountPaise) continue;

    const explicitRef =
      mapping.referenceIndex !== null ? (row[mapping.referenceIndex] ?? '').trim() : '';
    const { payee, referenceId, notes } = extractNarrationDetails(rawNarration, explicitRef);

    let duplicateReason: string | null = null;
    if (referenceId && referenceId.length >= 6) {
      const needle = referenceId.toLowerCase();
      if (existingRefs.some((n) => n.includes(needle))) {
        duplicateReason = `Ref ${referenceId} already logged`;
      }
    }

    const matchKey = `${date}|${direction}|${amountPaise}`;
    const availableCount = existingCounts.get(matchKey) ?? 0;
    if (availableCount > 0) {
      existingCounts.set(matchKey, availableCount - 1);
      if (!duplicateReason) {
        duplicateReason = 'Already logged (same date & amount)';
      }
    }

    const isDuplicate = duplicateReason !== null;
    const categoryId = suggestStatementCategoryId(
      payee,
      rawNarration,
      direction,
      categories,
      payeeMemory,
    );

    out.push({
      rowIndex: r,
      date,
      direction,
      amountPaise,
      payee,
      rawNarration,
      notes,
      referenceId,
      categoryId,
      isDuplicate,
      duplicateReason,
      selected: !isDuplicate,
    });
  }

  return out;
}
