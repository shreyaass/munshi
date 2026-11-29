import {
  normalizeStatementGrid,
  parseCsvGrid,
} from '@em/core';
import { db } from './db';
import { asString, type Tx } from './analytics';
import type { ExistingStatementTx, StatementCategoryLite } from '@em/core';

export interface ParsedStatementFile {
  fileName: string;
  fileKind: 'csv' | 'excel';
  sheetNames: string[];
  activeSheet: string;
  sheets: Record<string, string[][]>;
}

const EXCEL_EXT_RE = /\.(xlsx|xls|xlsm|xlsb|ods)$/i;
const CSV_EXT_RE = /\.(csv|tsv|txt)$/i;

/**
 * Reads a bank statement (CSV / TSV / XLSX / XLS) 100% locally in the browser or Android WebView.
 * Lazy-loads `xlsx` only when opening spreadsheet files so initial app bundle stays fast.
 */
export async function readStatementFile(file: File): Promise<ParsedStatementFile> {
  const name = file.name || 'statement';
  const lower = name.toLowerCase();

  // Sniff magic bytes (ZIP PK.. = xlsx, D0 CF 11 E0 = BIFF .xls) in case mobile file pickers drop extension
  const headerSlice = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const isZip = headerSlice[0] === 0x50 && headerSlice[1] === 0x4b;
  const isOle = headerSlice[0] === 0xd0 && headerSlice[1] === 0xcf && headerSlice[2] === 0x11 && headerSlice[3] === 0xe0;

  if (EXCEL_EXT_RE.test(lower) || isZip || isOle || (!CSV_EXT_RE.test(lower) && file.type.includes('spreadsheet'))) {
    const XLSX = await import('xlsx');
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(buf, { type: 'array', cellDates: true });
    const sheets: Record<string, string[][]> = {};
    const validNames: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const ws = workbook.Sheets[sheetName];
      if (!ws) continue;
      const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, {
        header: 1,
        raw: true,
        defval: '',
        blankrows: false,
      });
      const grid = normalizeStatementGrid(raw);
      if (grid.length > 0) {
        sheets[sheetName] = grid;
        validNames.push(sheetName);
      }
    }

    if (validNames.length === 0) {
      throw new Error('No readable rows were found inside this spreadsheet.');
    }

    return {
      fileName: name,
      fileKind: 'excel',
      sheetNames: validNames,
      activeSheet: validNames[0],
      sheets,
    };
  }

  const text = await file.text();
  // Some Indian banks serve HTML tables inside .xls/.csv downloads; delegate HTML tables to SheetJS
  if (/^\s*(?:<!doctype\s+html|<html|<table)/i.test(text.slice(0, 400))) {
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(text, { type: 'string', cellDates: true });
    const sheets: Record<string, string[][]> = {};
    const validNames: string[] = [];
    for (const sheetName of workbook.SheetNames) {
      const ws = workbook.Sheets[sheetName];
      if (!ws) continue;
      const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, {
        header: 1,
        raw: true,
        defval: '',
        blankrows: false,
      });
      const grid = normalizeStatementGrid(raw);
      if (grid.length > 0) {
        sheets[sheetName] = grid;
        validNames.push(sheetName);
      }
    }
    if (validNames.length === 0) {
      throw new Error('No table rows were found inside this statement file.');
    }
    return {
      fileName: name,
      fileKind: 'excel',
      sheetNames: validNames,
      activeSheet: validNames[0],
      sheets,
    };
  }

  const grid = parseCsvGrid(text);
  if (grid.length === 0) {
    throw new Error('This file looks empty or could not be parsed as CSV/XLSX.');
  }

  return {
    fileName: name,
    fileKind: 'csv',
    sheetNames: ['Statement'],
    activeSheet: 'Statement',
    sheets: { Statement: grid },
  };
}

/** Loads remembered `payee -> categoryId` mappings from IndexedDB for statement prefill. */
export async function loadPayeeCategoryMemory(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const rows = await db.meta.where('key').startsWith('payee_cat:').toArray();
    for (const r of rows) {
      const payee = r.key.slice('payee_cat:'.length).trim();
      if (payee && r.value) map.set(payee, r.value);
    }
  } catch {
    // Local preference only
  }
  return map;
}

export function toExistingStatementTxs(transactions: Tx[] | undefined): ExistingStatementTx[] {
  return (transactions ?? []).map((tx) => ({
    id: asString(tx.row.id),
    direction: tx.kind,
    date: asString(tx.row.date),
    amountPaise: Number(tx.row.amount_paise) || 0,
    accountId: asString(tx.row.account_id),
    payee: asString(tx.row.payee),
    notes: asString(tx.row.notes),
  }));
}

export function toStatementCategories(categories: Array<Record<string, unknown>> | undefined): StatementCategoryLite[] {
  return (categories ?? [])
    .filter((c) => c.active !== false)
    .map((c) => ({
      id: asString(c.id),
      name: asString(c.name),
      type: asString(c.type) === 'income' ? 'income' : 'expense',
    }));
}
