import { normalizeStatementDate, parseStatementAmount } from './statement.js';

export interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

interface TextSpan {
  x: number;
  xEnd: number;
  text: string;
}

interface VisualLine {
  pageIndex: number;
  y: number;
  spans: TextSpan[];
}

function estimateWidth(item: PdfTextItem): number {
  if (typeof item.width === 'number' && Number.isFinite(item.width) && item.width > 0) {
    return item.width;
  }
  const h = typeof item.height === 'number' && item.height > 0 ? item.height : 10;
  return item.str.length * h * 0.52;
}

function groupPageIntoLines(items: PdfTextItem[], pageIndex: number): VisualLine[] {
  const clean = items
    .filter((it) => typeof it.str === 'string' && it.str.trim().length > 0)
    .map((it) => ({ ...it, w: estimateWidth(it) }));

  if (clean.length === 0) return [];

  // PDF y-axis grows upward -> sort descending (top of page first), then left-to-right
  clean.sort((a, b) => {
    if (Math.abs(b.y - a.y) > 2.8) return b.y - a.y;
    return a.x - b.x;
  });

  const lineGroups: Array<{ baselineY: number; items: typeof clean }> = [];
  for (const item of clean) {
    const last = lineGroups[lineGroups.length - 1];
    if (last && Math.abs(item.y - last.baselineY) <= 3.0) {
      last.items.push(item);
    } else {
      lineGroups.push({ baselineY: item.y, items: [item] });
    }
  }

  return lineGroups.map((group) => {
    group.items.sort((a, b) => a.x - b.x);
    const spans: TextSpan[] = [];
    for (const item of group.items) {
      const text = item.str.trim();
      const xStart = item.x;
      const xEnd = item.x + item.w;
      const prev = spans[spans.length - 1];
      const gapThreshold = Math.max(8, (item.height ?? 10) * 0.78);

      if (prev && xStart - prev.xEnd <= gapThreshold) {
        const needsSpace = xStart - prev.xEnd > 1.2 && !prev.text.endsWith('-') && !prev.text.endsWith('/');
        prev.text = needsSpace ? `${prev.text} ${text}` : `${prev.text}${text}`;
        prev.xEnd = Math.max(prev.xEnd, xEnd);
      } else {
        spans.push({ x: xStart, xEnd, text });
      }
    }
    return { pageIndex, y: group.baselineY, spans };
  });
}

function scoreHeaderSpan(text: string): number {
  const h = text.toLowerCase().replace(/[^a-z0-9/.\s]/g, ' ').trim();
  if (!h) return 0;
  if (/\b(?:txn|transaction|value|tran|posting)?\s*date\b/.test(h)) return 3;
  if (/\b(?:narration|particulars|description|remarks|details|memo)\b/.test(h)) return 3;
  if (/\b(?:withdrawal|debit|deposit|credit|dr|cr)\b/.test(h)) return 3;
  if (/\b(?:amount|balance|ref|utr|cheque|chq)\b/.test(h)) return 2;
  return 0;
}

function isPageFooterNoise(lineText: string): boolean {
  const s = lineText.trim().toLowerCase();
  return (
    /^page\s+\d+(?:\s+of\s+\d+)?$/.test(s) ||
    /^this\s+is\s+(?:a\s+)?(?:computer|system)[\s-]+generated/.test(s) ||
    /^statement\s+generated\s+on/.test(s) ||
    /^\*\*\*end\s+of\s+statement\*\*\*$/.test(s)
  );
}

/**
 * Reconstructs tabular `string[][]` rows from positioned PDF text items across pages.
 * Handles multi-page statements, repeated page headers, right-aligned amount columns,
 * and multi-line narration wraps cleanly.
 */
export function reconstructPdfPagesToGrid(pages: PdfTextItem[][]): string[][] {
  const lines: VisualLine[] = [];
  for (let p = 0; p < pages.length; p++) {
    lines.push(...groupPageIntoLines(pages[p] ?? [], p));
  }
  if (lines.length === 0) return [];

  // Locate best statement header line within the first 50 visual lines
  let headerIdx = -1;
  let bestScore = 0;
  const scanLimit = Math.min(lines.length, 50);
  for (let i = 0; i < scanLimit; i++) {
    const l = lines[i];
    if (l.spans.length < 3) continue;
    const score = l.spans.reduce((sum, sp) => sum + scoreHeaderSpan(sp.text), 0);
    if (score > bestScore && score >= 6) {
      bestScore = score;
      headerIdx = i;
    }
  }

  if (headerIdx === -1) {
    return lines
      .filter((l) => !isPageFooterNoise(l.spans.map((s) => s.text).join(' ')))
      .map((l) => l.spans.map((s) => s.text));
  }

  const headerLine = lines[headerIdx];
  const cols = headerLine.spans.map((sp) => ({
    x: sp.x,
    xEnd: sp.xEnd,
    center: (sp.x + sp.xEnd) / 2,
    label: sp.text,
  }));

  const headerNormSignature = cols.map((c) => c.label.toLowerCase()).join('|');

  // Identify likely Date and Narration columns for continuation merging
  const dateCol = cols.findIndex((c) => /\bdate\b/i.test(c.label));
  const narrationCol = cols.findIndex((c) =>
    /\b(?:narration|particulars|description|remarks|details)\b/i.test(c.label),
  );
  const numericCols = cols
    .map((c, idx) => ({ idx, match: /\b(?:debit|credit|withdrawal|deposit|amount|amt|balance)\b/i.test(c.label) }))
    .filter((x) => x.match)
    .map((x) => x.idx);

  const grid: string[][] = [];

  // Preserve metadata lines above table header (bank name / masked A/C for account matching)
  for (let i = 0; i < headerIdx; i++) {
    const row = lines[i].spans.map((s) => s.text).filter(Boolean);
    if (row.length > 0 && !isPageFooterNoise(row.join(' '))) {
      grid.push(row);
    }
  }

  // Push table header row
  grid.push(cols.map((c) => c.label));

  const assignColumn = (span: TextSpan): number => {
    const spanCenter = (span.x + span.xEnd) / 2;

    // Step 1: check direct horizontal overlap (with 12pt padding for slight drift)
    let bestOverlapIdx = -1;
    let bestOverlap = 0;
    for (let c = 0; c < cols.length; c++) {
      const lo = Math.max(span.x, cols[c].x - 12);
      const hi = Math.min(span.xEnd, cols[c].xEnd + 12);
      const overlap = hi - lo;
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        bestOverlapIdx = c;
      }
    }
    if (bestOverlapIdx !== -1) return bestOverlapIdx;

    // Step 2: nearest column boundary or center
    let nearestIdx = 0;
    let nearestDist = Infinity;
    for (let c = 0; c < cols.length; c++) {
      const distToSpan =
        span.xEnd < cols[c].x
          ? cols[c].x - span.xEnd
          : span.x > cols[c].xEnd
            ? span.x - cols[c].xEnd
            : Math.abs(spanCenter - cols[c].center);
      if (distToSpan < nearestDist) {
        nearestDist = distToSpan;
        nearestIdx = c;
      }
    }
    return nearestIdx;
  };

  let lastRowHadDate = false;
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const l = lines[i];
    const joined = l.spans.map((s) => s.text).join(' ');
    if (isPageFooterNoise(joined)) continue;

    // Skip repeated table header on subsequent PDF pages
    const lineSig = l.spans.map((s) => s.text.toLowerCase()).join('|');
    if (lineSig === headerNormSignature) {
      lastRowHadDate = false;
      continue;
    }

    const row = Array<string>(cols.length).fill('');
    for (const sp of l.spans) {
      const colIdx = assignColumn(sp);
      row[colIdx] = row[colIdx] ? `${row[colIdx]} ${sp.text}` : sp.text;
    }

    const hasValidDate = dateCol >= 0 && normalizeStatementDate(row[dateCol]) !== null;
    const hasNumericCell = numericCols.some((cIdx) => parseStatementAmount(row[cIdx]) !== null);

    // Merge wrapped multi-line narration text onto the preceding transaction row
    if (
      lastRowHadDate &&
      !hasValidDate &&
      !hasNumericCell &&
      narrationCol >= 0 &&
      grid.length > 0 &&
      row.some((cell, idx) => idx !== dateCol && cell.length > 0)
    ) {
      const extraText = row
        .filter((cell, idx) => cell.length > 0 && idx !== dateCol)
        .join(' ')
        .trim();
      if (extraText && !/^(?:opening|closing|total|brought|carried)/i.test(extraText)) {
        const prevRow = grid[grid.length - 1];
        prevRow[narrationCol] = prevRow[narrationCol]
          ? `${prevRow[narrationCol]} ${extraText}`
          : extraText;
        continue;
      }
    }

    grid.push(row);
    lastRowHadDate = hasValidDate;
  }

  return grid;
}
