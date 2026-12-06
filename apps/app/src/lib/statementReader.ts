import {
  normalizeStatementGrid,
  parseCsvGrid,
  reconstructPdfPagesToGrid,
  type ExistingStatementTx,
  type PdfTextItem,
  type StatementCategoryLite,
} from '@em/core';
import { db } from './db';
import { asString, type Tx } from './analytics';

export interface ParsedStatementFile {
  fileName: string;
  fileKind: 'csv' | 'excel' | 'pdf';
  sheetNames: string[];
  activeSheet: string;
  sheets: Record<string, string[][]>;
}

export class StatementPasswordError extends Error {
  public readonly incorrect: boolean;

  constructor(incorrect: boolean) {
    super(incorrect ? 'Incorrect PDF password. Please try again.' : 'This PDF is password-protected.');
    this.name = 'StatementPasswordError';
    this.incorrect = incorrect;
  }
}

const MAX_STATEMENT_BYTES = 25 * 1024 * 1024; // 25 MB safety cap
const EXCEL_EXT_RE = /\.(xlsx|xls|xlsm|xlsb|ods)$/i;
const CSV_EXT_RE = /\.(csv|tsv|txt)$/i;
const PDF_EXT_RE = /\.pdf$/i;
const DISALLOWED_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|heic|svg|mp4|mov|mkv|avi|mp3|wav|ogg|apk|exe|dmg|docx?|pptx?|7z|rar)$/i;

function isImageBytes(b: Uint8Array): boolean {
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return true; // PNG
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true; // JPEG
  if (b.length >= 4 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return true; // GIF
  if (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return true; // WEBP
  }
  return false;
}

function isMediaOrBinaryExecutable(b: Uint8Array): boolean {
  // MP4/MOV (`....ftyp`), MZ (EXE/DLL), ELF, ID3/MP3
  if (b.length >= 8 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return true;
  if (b.length >= 2 && b[0] === 0x4d && b[1] === 0x5a) return true;
  if (b.length >= 4 && b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46) return true;
  if (b.length >= 3 && b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return true;
  return false;
}

function isPdfBytes(b: Uint8Array): boolean {
  return b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d; // %PDF-
}

async function readPdfGrid(file: File, password?: string): Promise<string[][]> {
  const [pdfjs, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;

  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({
    data,
    password: password || undefined,
    useWorkerFetch: false,
  });

  let pdf;
  try {
    pdf = await loadingTask.promise;
  } catch (err) {
    const e = err as { name?: string; code?: number; message?: string };
    if (e?.name === 'PasswordException' || /password/i.test(e?.message ?? '')) {
      // pdfjs PasswordResponses: NEED_PASSWORD = 1, INCORRECT_PASSWORD = 2
      throw new StatementPasswordError(e?.code === 2);
    }
    throw new Error('Could not open this PDF file. It may be corrupted or unsupported.');
  }

  try {
    const pages: PdfTextItem[][] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const items: PdfTextItem[] = [];
      for (const rawItem of content.items) {
        if ('str' in rawItem && Array.isArray(rawItem.transform) && rawItem.transform.length >= 6) {
          const text = rawItem.str;
          if (text && text.trim()) {
            items.push({
              str: text,
              x: Number(rawItem.transform[4]) || 0,
              y: Number(rawItem.transform[5]) || 0,
              width: typeof rawItem.width === 'number' ? rawItem.width : undefined,
              height: typeof rawItem.height === 'number' ? rawItem.height : undefined,
            });
          }
        }
      }
      pages.push(items);
    }

    const totalTextItems = pages.reduce((sum, p) => sum + p.length, 0);
    if (totalTextItems === 0) {
      throw new Error(
        'This PDF has no selectable text (it looks like a scanned photo PDF). Please export CSV/Excel from your bank or use Screenshot Scan.',
      );
    }

    const grid = reconstructPdfPagesToGrid(pages);
    if (grid.length === 0) {
      throw new Error('No statement table rows could be extracted from this PDF.');
    }
    return grid;
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

/**
 * Reads a bank statement (CSV / TSV / XLSX / XLS / PDF) 100% locally in the browser or Android WebView.
 * Performs strict size, magic-byte, and binary checks and lazy-loads `xlsx` / `pdfjs-dist` on demand.
 */
export async function readStatementFile(
  file: File,
  options?: { password?: string },
): Promise<ParsedStatementFile> {
  const name = file.name || 'statement';
  const lower = name.toLowerCase();

  if (file.size === 0) {
    throw new Error('This file is empty. Please choose a valid CSV, Excel, or PDF bank statement.');
  }
  if (file.size > MAX_STATEMENT_BYTES) {
    throw new Error('File is larger than 25 MB. Please upload a smaller CSV, Excel, or PDF statement.');
  }

  const headerSlice = new Uint8Array(await file.slice(0, 16).arrayBuffer());

  if (isImageBytes(headerSlice) || file.type.startsWith('image/')) {
    throw new Error(
      'That looks like an image file. To scan a payment screenshot, use Add → Scan screenshot instead.',
    );
  }

  if (isMediaOrBinaryExecutable(headerSlice) || (DISALLOWED_EXT_RE.test(lower) && !PDF_EXT_RE.test(lower))) {
    throw new Error('Unsupported file type. Please choose a bank statement in CSV, Excel (.xlsx/.xls), or PDF format.');
  }

  // PDF bank statement path
  if (isPdfBytes(headerSlice) || PDF_EXT_RE.test(lower) || file.type === 'application/pdf') {
    if (!isPdfBytes(headerSlice)) {
      throw new Error('This file has a .pdf name, but is not a valid PDF document.');
    }
    const grid = await readPdfGrid(file, options?.password);
    return {
      fileName: name,
      fileKind: 'pdf',
      sheetNames: ['PDF Statement'],
      activeSheet: 'PDF Statement',
      sheets: { 'PDF Statement': grid },
    };
  }

  // Sniff magic bytes (ZIP PK.. = xlsx, D0 CF 11 E0 = BIFF .xls) in case mobile file pickers drop extension
  const isZip = headerSlice[0] === 0x50 && headerSlice[1] === 0x4b;
  const isOle = headerSlice[0] === 0xd0 && headerSlice[1] === 0xcf && headerSlice[2] === 0x11 && headerSlice[3] === 0xe0;

  if (EXCEL_EXT_RE.test(lower) || isZip || isOle || (!CSV_EXT_RE.test(lower) && file.type.includes('spreadsheet'))) {
    const XLSX = await import('xlsx');
    const buf = await file.arrayBuffer();
    let workbook;
    try {
      workbook = XLSX.read(buf, { type: 'array', cellDates: true });
    } catch {
      throw new Error('Could not open this Excel file. If it is password-locked, save it unlocked or export as CSV/PDF.');
    }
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
      throw new Error('No readable spreadsheet rows were found inside this file.');
    }

    return {
      fileName: name,
      fileKind: 'excel',
      sheetNames: validNames,
      activeSheet: validNames[0],
      sheets,
    };
  }

  // Reject binary blobs masquerading with unknown/text extensions before decoding
  const sampleBuf = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  let nulCount = 0;
  for (let i = 0; i < sampleBuf.length; i++) {
    if (sampleBuf[i] === 0) nulCount++;
  }
  // Allow UTF-16 BOM (`FF FE` / `FE FF`) which has alternating NUL bytes, reject raw binary otherwise
  const isUtf16Bom =
    (sampleBuf[0] === 0xff && sampleBuf[1] === 0xfe) || (sampleBuf[0] === 0xfe && sampleBuf[1] === 0xff);
  if (nulCount > 4 && !isUtf16Bom) {
    throw new Error('Unsupported binary file. Please upload a valid CSV, Excel (.xlsx/.xls), or PDF statement.');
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
    throw new Error('This file looks empty or could not be parsed as CSV, Excel, or PDF.');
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
