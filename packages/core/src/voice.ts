import { parseToPaise } from './money.js';
import type { ReceiptAccountHint } from './receipt.js';

export interface VoiceCategoryHint {
  id: string;
  name: string;
  type: 'expense' | 'income';
}

export interface ParsedVoiceEntry {
  direction: 'expense' | 'income';
  amountPaise: number | null;
  date: string; // YYYY-MM-DD
  categoryId: string | null;
  accountId: string | null;
  payee: string;
  notes: string;
  transcript: string;
}

const WORD_NUMBERS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const MULTIPLIERS: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  k: 1000,
  lakh: 100_000,
  lac: 100_000,
};

/** Common spoken Indian keywords -> canonical category search terms. */
const CATEGORY_SYNONYMS: Record<string, string[]> = {
  food: ['chai', 'tea', 'coffee', 'lunch', 'dinner', 'breakfast', 'snack', 'snacks', 'swiggy', 'zomato', 'restaurant', 'cafe', 'hotel', 'tiffin', 'biryani', 'pizza', 'meal', 'canteen', 'eat', 'dining'],
  groceries: ['grocery', 'groceries', 'sabzi', 'vegetables', 'fruits', 'milk', 'dairy', 'zepto', 'blinkit', 'instamart', 'bigbasket', 'dmart', 'kirana', 'ration'],
  transport: ['auto', 'rickshaw', 'cab', 'taxi', 'uber', 'ola', 'rapido', 'bus', 'metro', 'train', 'petrol', 'diesel', 'fuel', 'parking', 'toll', 'commute', 'travel', 'flight'],
  bills: ['bill', 'bills', 'electricity', 'light', 'water', 'gas', 'wifi', 'broadband', 'internet', 'recharge', 'mobile', 'phone', 'jio', 'airtel', 'rent', 'maintenance'],
  shopping: ['shop', 'shopping', 'amazon', 'flipkart', 'myntra', 'clothes', 'shoes', 'dress', 'mall', 'order'],
  health: ['doctor', 'medicine', 'medical', 'pharmacy', 'apollo', 'hospital', 'clinic', 'tablet', 'checkup', 'health', 'gym'],
  entertainment: ['movie', 'cinema', 'netflix', 'spotify', 'hotstar', 'prime', 'game', 'concert', 'party', 'outing'],
  salary: ['salary', 'paycheck', 'stipend', 'wage', 'bonus'],
  refund: ['refund', 'cashback', 'reimbursement', 'returned', 'return'],
  interest: ['interest', 'dividend', 'yield'],
};

function offsetDateISO(todayIso: string, deltaDays: number): string {
  const [y, m, d] = todayIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function parseSpokenWordNumber(text: string): number | null {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9.\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let found = false;
  let current = 0;
  let total = 0;

  for (const tok of tokens) {
    if (tok in WORD_NUMBERS) {
      current += WORD_NUMBERS[tok];
      found = true;
    } else if (tok in MULTIPLIERS) {
      if (current === 0) current = 1;
      current *= MULTIPLIERS[tok];
      if (tok === 'thousand' || tok === 'lakh' || tok === 'lac' || tok === 'k') {
        total += current;
        current = 0;
      }
      found = true;
    } else if (/^\d+(?:\.\d{1,2})?$/.test(tok)) {
      current += Number(tok);
      found = true;
    } else if (found && tok !== 'and') {
      break;
    }
  }

  const value = total + current;
  return found && value > 0 ? value : null;
}

function extractVoiceAmountPaise(text: string): number | null {
  // Handle "1.5k", "2k"
  const kMatch = text.match(/\b(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    const rupees = Number(kMatch[1]) * 1000;
    if (rupees > 0) return Math.round(rupees * 100);
  }

  // Handle "200 thousand" or numeric tokens paired with multiplier words ("5 thousand")
  const mulMatch = text.match(/\b(\d+(?:\.\d+)?)\s+(hundred|thousand|lakh|lac)\b/i);
  if (mulMatch) {
    const rupees = Number(mulMatch[1]) * (MULTIPLIERS[mulMatch[2].toLowerCase()] ?? 1);
    if (rupees > 0) return Math.round(rupees * 100);
  }

  // Standard digits ("₹120", "120 rupees", "1,500", "45.50") excluding 4-digit years/account numbers preceded by account words
  const strippedAccountNums = text.replace(/\b(?:last\s*4|ending\s*(?:in|with)|account|a\/c)\s*\d{4}\b/gi, '');
  const digitMatches = strippedAccountNums.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d{1,2})?)\b/i);
  if (digitMatches) {
    const paise = parseToPaise(digitMatches[1]);
    if (paise && paise > 0) return paise;
  }

  // Pure English number words ("two hundred fifty rupees")
  const spoken = parseSpokenWordNumber(text);
  if (spoken && spoken > 0) return Math.round(spoken * 100);

  return null;
}

function matchVoiceCategory(
  lowerText: string,
  direction: 'expense' | 'income',
  categories: VoiceCategoryHint[],
): string | null {
  const pool = categories.filter((c) => c.type === direction);
  if (pool.length === 0) return null;

  // 1. Direct category name mention (longest name first to prefer specific over short)
  const sorted = [...pool].sort((a, b) => b.name.length - a.name.length);
  for (const c of sorted) {
    const clean = c.name.trim().toLowerCase();
    if (clean && new RegExp(`\\b${clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lowerText)) {
      return c.id;
    }
  }

  // 2. Synonym keyword match -> map to matching category in user's list
  for (const [canonical, keywords] of Object.entries(CATEGORY_SYNONYMS)) {
    const matchedKeyword = keywords.find((kw) => new RegExp(`\\b${kw}\\b`, 'i').test(lowerText));
    if (!matchedKeyword) continue;

    const target =
      pool.find((c) => c.name.toLowerCase().includes(canonical)) ??
      pool.find((c) => keywords.some((kw) => c.name.toLowerCase().includes(kw)));
    if (target) return target.id;
  }

  return null;
}

function matchVoiceAccount(lowerText: string, accounts: ReceiptAccountHint[]): string | null {
  if (accounts.length === 0) return null;

  // 1. Explicit last 4 digits mentioned
  const last4Match = lowerText.match(/\b(\d{4})\b/);
  if (last4Match) {
    const byLast4 = accounts.find((a) => (a.last4 ?? '').trim() === last4Match[1]);
    if (byLast4) return byLast4.id;
  }

  // 2. Account nickname or bank name match (prefer longest match)
  const sorted = [...accounts].sort((a, b) => b.name.length - a.name.length);
  for (const a of sorted) {
    const nick = a.name.trim().toLowerCase();
    const bank = (a.bankName ?? '').trim().toLowerCase();
    const firstWord = nick.split(/[\s·-]+/)[0];
    if (nick && lowerText.includes(nick)) return a.id;
    if (bank && lowerText.includes(bank)) return a.id;
    if (firstWord && firstWord.length >= 3 && new RegExp(`\\b${firstWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lowerText)) {
      return a.id;
    }
  }

  return null;
}

function extractVoiceRemark(text: string): { payee: string; notes: string } {
  // Explicit "remark ...", "note ...", "memo ..."
  const explicitRemark = text.match(/\b(?:remark|note|notes|memo|comment)\s*(?:is|:)?\s+(.+)$/i);
  if (explicitRemark) {
    const val = explicitRemark[1].trim();
    return { payee: val, notes: '' };
  }

  // Phrases like "... at Chai Point", "... to Sarvesh", "... for team lunch"
  const contextMatch = text.match(
    /\b(?:at|to|from|for)\s+([a-z0-9][a-z0-9\s.'&-]{1,40}?)(?=\s+(?:from|via|in|using|on|today|yesterday|remark|note|account|bank)\b|$)/i,
  );
  if (contextMatch) {
    const candidate = contextMatch[1].trim();
    // Skip generic filler if it's only a preposition target like "rupees" or "food"
    if (
      candidate.length >= 2 &&
      !/^(?:rupees|rs|bucks|today|yesterday|me|my|bank|account|cash|card|upi)$/i.test(candidate)
    ) {
      return { payee: candidate, notes: '' };
    }
  }

  return { payee: '', notes: '' };
}

/**
 * Parses natural spoken dictation (e.g. "Spent 120 on chai from Kotak remark canteen"
 * or "Received 50000 salary in HDFC yesterday") into pre-filled Munshi fields.
 * ₹0 cost, 100% local.
 */
export function parseVoiceText(
  transcript: string,
  accounts: ReceiptAccountHint[] = [],
  categories: VoiceCategoryHint[] = [],
  todayIso: string = new Date().toISOString().slice(0, 10),
): ParsedVoiceEntry {
  const clean = transcript.replace(/\s+/g, ' ').trim();
  const lower = clean.toLowerCase();

  const hasIncomeCue =
    /\b(?:received|earned|credited|income|salary|refund|cashback|got|reimbursement|dividend|bonus)\b/i.test(
      lower,
    );
  const hasExpenseCue =
    /\b(?:spent|paid|expense|bought|purchased|debited|ordered|booked|bill)\b/i.test(lower);

  const direction: 'expense' | 'income' = hasIncomeCue && !hasExpenseCue ? 'income' : 'expense';
  const amountPaise = extractVoiceAmountPaise(clean);

  let date = todayIso;
  if (/\byesterday\b/i.test(lower)) {
    date = offsetDateISO(todayIso, -1);
  } else if (/\bday\s+before\s+yesterday\b/i.test(lower)) {
    date = offsetDateISO(todayIso, -2);
  }

  const categoryId = matchVoiceCategory(lower, direction, categories);
  const accountId = matchVoiceAccount(lower, accounts);
  const { payee, notes } = extractVoiceRemark(clean);

  return {
    direction,
    amountPaise,
    date,
    categoryId,
    accountId,
    payee,
    notes,
    transcript: clean,
  };
}
