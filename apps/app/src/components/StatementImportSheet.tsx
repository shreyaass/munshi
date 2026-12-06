import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import {
  buildStatementCandidates,
  detectStatementHeaderRow,
  extractStatementAccountHint,
  formatPaise,
  suggestStatementMapping,
  type ReceiptAccountHint,
  type StatementCandidate,
  type StatementColumnMapping,
} from '@em/core';
import { asString } from '../lib/analytics';
import {
  addTransactionsBatch,
  useMetaValue,
  useTabRows,
  useTransactions,
} from '../lib/repo';
import { rememberPayeeCategory } from '../lib/receiptScanner';
import {
  StatementPasswordError,
  loadPayeeCategoryMemory,
  readStatementFile,
  toExistingStatementTxs,
  toStatementCategories,
  type ParsedStatementFile,
} from '../lib/statementReader';
import { useSync } from '../lib/SyncProvider';
import { sound } from '../lib/sound';

interface StatementImportSheetProps {
  open: boolean;
  onClose: () => void;
  initialAccountId?: string;
  onImported?: (count: number, accountName: string) => void;
}

type FilterMode = 'all' | 'new' | 'duplicates';

const ACCEPT_ATTR =
  '.csv,.xlsx,.xls,.pdf,.tsv,.txt,application/pdf,text/csv,text/comma-separated-values,text/plain,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,*/*';

function colIndexLabel(value: number | null): string {
  return value === null ? '' : String(value);
}

function parseColSelect(value: string): number | null {
  if (value === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export function StatementImportSheet({
  open,
  onClose,
  initialAccountId,
  onImported,
}: StatementImportSheetProps) {
  const { syncNow } = useSync();
  const currency = useMetaValue('currency', 'INR');
  const locale = useMetaValue('locale', 'en-IN');

  const accountRows = useTabRows('Accounts');
  const categoryRows = useTabRows('Categories');
  const transactions = useTransactions();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const accounts = useMemo(
    () => (accountRows ?? []).filter((a) => !a.deleted),
    [accountRows],
  );
  const categories = useMemo(
    () => toStatementCategories(categoryRows),
    [categoryRows],
  );
  const existingTxs = useMemo(
    () => toExistingStatementTxs(transactions),
    [transactions],
  );

  const accountHints: ReceiptAccountHint[] = useMemo(
    () =>
      accounts.map((a) => ({
        id: asString(a.id),
        name: asString(a.name),
        bankName: asString(a.bank_name),
        last4: asString(a.last4),
        type: asString(a.type),
      })),
    [accounts],
  );

  const [parsedFile, setParsedFile] = useState<ParsedStatementFile | null>(null);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [headerRowIndex, setHeaderRowIndex] = useState<number>(0);
  const [mapping, setMapping] = useState<StatementColumnMapping | null>(null);
  const [targetAccountId, setTargetAccountId] = useState<string>('');
  const [matchedHintLabel, setMatchedHintLabel] = useState<string | null>(null);
  const [payeeMemory, setPayeeMemory] = useState<Map<string, string>>(() => new Map());

  const [candidates, setCandidates] = useState<StatementCandidate[]>([]);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [mapperOpen, setMapperOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfPrompt, setPdfPrompt] = useState<{ file: File; incorrect: boolean } | null>(null);
  const [pdfPassword, setPdfPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [importedSummary, setImportedSummary] = useState<{ count: number; accountName: string } | null>(null);

  // Close on Escape and prevent background scroll while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !importing) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, importing, onClose]);

  // Load local payee -> category memory each time sheet opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadPayeeCategoryMemory().then((mem) => {
      if (!cancelled) setPayeeMemory(mem);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  function resetAll() {
    setParsedFile(null);
    setActiveSheet('');
    setHeaderRowIndex(0);
    setMapping(null);
    setTargetAccountId(initialAccountId || asString(accounts[0]?.id) || '');
    setMatchedHintLabel(null);
    setCandidates([]);
    setFilterMode('all');
    setMapperOpen(false);
    setError(null);
    setPdfPrompt(null);
    setPdfPassword('');
    setShowPassword(false);
    setImportedSummary(null);
  }

  function handleClose() {
    if (importing) return;
    resetAll();
    onClose();
  }

  const activeGrid = useMemo(() => {
    if (!parsedFile || !activeSheet) return [];
    return parsedFile.sheets[activeSheet] ?? [];
  }, [parsedFile, activeSheet]);

  const headers = useMemo(() => {
    if (activeGrid.length === 0) return [];
    const raw = activeGrid[headerRowIndex] ?? [];
    const maxCols = Math.max(
      raw.length,
      ...activeGrid.slice(headerRowIndex, headerRowIndex + 10).map((r) => r.length),
    );
    return Array.from({ length: maxCols }, (_, i) => raw[i]?.trim() || `Column ${i + 1}`);
  }, [activeGrid, headerRowIndex]);

  function hydrateSheet(
    file: ParsedStatementFile,
    sheetName: string,
    memOverride?: Map<string, string>,
  ) {
    const grid = file.sheets[sheetName] ?? [];
    const detected = detectStatementHeaderRow(grid);
    const suggested = suggestStatementMapping(detected.headers);
    const accHint = extractStatementAccountHint(grid, detected.headerRowIndex, accountHints);

    const chosenAccountId =
      initialAccountId ||
      accHint.accountId ||
      (targetAccountId && accounts.some((a) => asString(a.id) === targetAccountId)
        ? targetAccountId
        : asString(accounts[0]?.id));

    const hintParts = [accHint.bankName, accHint.last4 ? `••${accHint.last4}` : null].filter(Boolean);
    setMatchedHintLabel(hintParts.length > 0 ? hintParts.join(' ') : null);

    setActiveSheet(sheetName);
    setHeaderRowIndex(detected.headerRowIndex);
    setMapping(suggested);
    setTargetAccountId(chosenAccountId);

    const needsMapper =
      suggested.dateIndex === null ||
      (suggested.debitIndex === null && suggested.creditIndex === null && suggested.amountIndex === null);
    setMapperOpen(needsMapper);

    const nextCandidates = buildStatementCandidates({
      grid,
      headerRowIndex: detected.headerRowIndex,
      mapping: suggested,
      targetAccountId: chosenAccountId,
      existingTransactions: existingTxs,
      categories,
      payeeMemory: memOverride ?? payeeMemory,
    });
    setCandidates(nextCandidates);
  }

  // Recompute candidates cleanly whenever user edits mapping, headerRowIndex, or targetAccountId
  function recomputeCandidates(
    nextHeaderIdx: number,
    nextMapping: StatementColumnMapping,
    nextAccountId: string,
  ) {
    if (activeGrid.length === 0) return;
    const next = buildStatementCandidates({
      grid: activeGrid,
      headerRowIndex: nextHeaderIdx,
      mapping: nextMapping,
      targetAccountId: nextAccountId,
      existingTransactions: existingTxs,
      categories,
      payeeMemory,
    });
    setCandidates(next);
  }

  async function processFile(file: File, password?: string) {
    setParsing(true);
    setError(null);
    setImportedSummary(null);
    try {
      const [parsed, mem] = await Promise.all([
        readStatementFile(file, password ? { password } : undefined),
        loadPayeeCategoryMemory(),
      ]);
      setPayeeMemory(mem);
      setPdfPrompt(null);
      setPdfPassword('');
      setShowPassword(false);
      setParsedFile(parsed);
      hydrateSheet(parsed, parsed.activeSheet, mem);
      sound.play('click');
    } catch (err) {
      if (err instanceof StatementPasswordError) {
        setParsedFile(null);
        setPdfPrompt({ file, incorrect: err.incorrect });
        setError(null);
      } else {
        setPdfPrompt(null);
        setError(err instanceof Error ? err.message : 'Could not read that statement file.');
      }
    } finally {
      setParsing(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processFile(file);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  function updateCandidate(rowIndex: number, patch: Partial<StatementCandidate>) {
    setCandidates((prev) =>
      prev.map((c) => {
        if (c.rowIndex !== rowIndex) return c;
        const next = { ...c, ...patch };
        if (patch.direction && patch.direction !== c.direction && !patch.categoryId) {
          const fallbackCat = categories.find((cat) => cat.type === patch.direction);
          if (fallbackCat) next.categoryId = fallbackCat.id;
        }
        return next;
      }),
    );
  }

  function selectAllNew() {
    setCandidates((prev) => prev.map((c) => ({ ...c, selected: !c.isDuplicate })));
  }

  function deselectAll() {
    setCandidates((prev) => prev.map((c) => ({ ...c, selected: false })));
  }

  const stats = useMemo(() => {
    let selectedCount = 0;
    let dupCount = 0;
    let newCount = 0;
    let debitPaise = 0;
    let creditPaise = 0;
    for (const c of candidates) {
      if (c.isDuplicate) dupCount++;
      else newCount++;
      if (c.selected) {
        selectedCount++;
        if (c.direction === 'expense') debitPaise += c.amountPaise;
        else creditPaise += c.amountPaise;
      }
    }
    return { selectedCount, dupCount, newCount, debitPaise, creditPaise };
  }, [candidates]);

  const visibleCandidates = useMemo(() => {
    if (filterMode === 'new') return candidates.filter((c) => !c.isDuplicate);
    if (filterMode === 'duplicates') return candidates.filter((c) => c.isDuplicate);
    return candidates;
  }, [candidates, filterMode]);

  async function handleConfirmImport() {
    const chosen = candidates.filter((c) => c.selected);
    if (chosen.length === 0 || !targetAccountId || importing) return;

    setImporting(true);
    setError(null);
    try {
      const inputs = chosen.map((c) => ({
        direction: c.direction,
        amountPaise: c.amountPaise,
        categoryId:
          c.categoryId ||
          categories.find((cat) => cat.type === c.direction)?.id ||
          '',
        accountId: targetAccountId,
        date: c.date,
        payee: c.payee.trim(),
        notes: c.notes.trim(),
      }));

      const count = await addTransactionsBatch(inputs);

      // Remember user's chosen categories per payee for future imports & receipt scans
      await Promise.all(
        chosen
          .filter((c) => c.payee.trim() && c.categoryId)
          .slice(0, 60)
          .map((c) => rememberPayeeCategory(c.payee, c.categoryId)),
      );

      sound.play('sync');
      void syncNow();

      const accName =
        asString(accounts.find((a) => asString(a.id) === targetAccountId)?.name) || 'Account';
      setImportedSummary({ count, accountName: accName });
      onImported?.(count, accName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save imported entries.');
    } finally {
      setImporting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6">
          <motion.div
            className="absolute inset-0 bg-bg/80 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Import bank statement"
            className="relative flex w-full max-h-[92dvh] md:max-h-[86dvh] md:max-w-3xl flex-col overflow-hidden rounded-t-3xl md:rounded-2xl border-t md:border border-line bg-surface shadow-2xl"
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-line px-4 sm:px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-raised text-accent">
                  <FileSpreadsheet className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-xl sm:text-2xl font-medium text-text leading-tight">
                    Import bank statement
                  </h2>
                  <p className="text-xs text-muted truncate mt-0.5">
                    CSV, Excel (.xlsx / .xls), or PDF · Reconcile missed entries safely
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                disabled={importing}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-raised text-muted transition hover:text-text active:scale-95 disabled:opacity-40"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
              {/* Privacy notice */}
              <div className="flex items-center gap-2.5 rounded-xl border border-line bg-raised px-3.5 py-2.5 text-xs text-muted">
                <ShieldCheck className="h-4 w-4 shrink-0 text-income" strokeWidth={2} />
                <span>
                  100% on-device: your file is parsed locally in your browser/app and only confirmed entries sync to your Google Sheet.
                </span>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-expense/40 bg-goal-low-soft px-3.5 py-2.5 text-xs text-expense">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={2} />
                  <span>{error}</span>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT_ATTR}
                onChange={handleFileChange}
                className="hidden"
              />

              {/* Completion View */}
              {importedSummary ? (
                <div className="rounded-2xl border border-line bg-raised p-6 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-goal-ok-soft text-goal-ok">
                    <CheckCircle2 className="h-6 w-6" strokeWidth={2} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-xl text-text">
                      Statement reconciled
                    </h3>
                    <p className="text-sm text-muted">
                      Added{' '}
                      <span className="font-mono tabular font-semibold text-text">
                        {importedSummary.count}
                      </span>{' '}
                      {importedSummary.count === 1 ? 'entry' : 'entries'} to{' '}
                      <span className="font-medium text-text">{importedSummary.accountName}</span>.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={resetAll}
                      className="rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-text transition hover:bg-raised"
                    >
                      Import another file
                    </button>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-on-accent transition hover:brightness-105"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : pdfPrompt ? (
                /* Step 1b: Password-Protected PDF Unlock */
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!parsing && pdfPassword) void processFile(pdfPrompt.file, pdfPassword);
                  }}
                  className="rounded-2xl border border-accent/40 bg-raised p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-accent">
                      <Lock className="h-5 w-5" strokeWidth={2} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg text-text">Unlock protected PDF</h3>
                      <p className="text-xs text-muted mt-0.5 truncate font-mono">
                        {pdfPrompt.file.name}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-muted leading-relaxed">
                    Banks often lock emailed PDFs (e.g., Customer ID or Date of Birth + phone digits). Your password stays 100% on your device.
                  </p>

                  {pdfPrompt.incorrect && (
                    <div className="flex items-center gap-2 rounded-xl border border-expense/40 bg-goal-low-soft px-3 py-2 text-xs text-expense">
                      <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={2} />
                      <span>Incorrect password — please try again.</span>
                    </div>
                  )}

                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={pdfPassword}
                      onChange={(e) => setPdfPassword(e.target.value)}
                      placeholder="Enter PDF password"
                      autoFocus
                      className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 pr-10 font-mono text-sm text-text outline-none focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-text"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" strokeWidth={2} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={2} />
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={resetAll}
                      disabled={parsing}
                      className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-text hover:bg-bg transition"
                    >
                      Choose another file
                    </button>
                    <button
                      type="submit"
                      disabled={!pdfPassword || parsing}
                      className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-accent transition hover:brightness-105 disabled:opacity-50"
                    >
                      {parsing ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                          <span>Unlocking…</span>
                        </>
                      ) : (
                        <span>Unlock &amp; Read PDF</span>
                      )}
                    </button>
                  </div>
                </form>
              ) : !parsedFile ? (
                /* Step 1: File Picker / Dropzone */
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => !parsing && fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !parsing) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`group cursor-pointer rounded-2xl border-2 border-dashed p-7 sm:p-10 text-center transition ${
                    dragging
                      ? 'border-accent bg-accent/10'
                      : 'border-line bg-raised/60 hover:border-accent/60 hover:bg-raised'
                  }`}
                >
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-surface text-accent shadow-sm transition group-hover:scale-105">
                    {parsing ? (
                      <RefreshCw className="h-5 w-5 animate-spin" strokeWidth={2} />
                    ) : (
                      <Upload className="h-5 w-5" strokeWidth={2} />
                    )}
                  </div>
                  <p className="mt-3 text-sm font-semibold text-text">
                    {parsing ? 'Reading statement…' : 'Tap to choose CSV, Excel, or PDF file'}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Works with HDFC, SBI, ICICI, Kotak, Axis, IPPB &amp; password-protected bank PDFs
                  </p>
                  <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-accent shadow-sm">
                    <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Browse device files</span>
                  </div>
                </div>
              ) : (
                /* Step 2: Account, Column Mapper, and Candidate Reconciliation */
                <div className="space-y-4">
                  {/* File + Account Bar */}
                  <div className="rounded-2xl border border-line bg-raised p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileSpreadsheet className="h-4 w-4 shrink-0 text-accent" strokeWidth={2} />
                        <span className="font-mono text-xs text-text truncate">
                          {parsedFile.fileName}
                        </span>
                        {matchedHintLabel && (
                          <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[10px] font-medium text-accent">
                            Detected: {matchedHintLabel}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted hover:text-text transition"
                      >
                        <RotateCcw className="h-3 w-3" strokeWidth={2} />
                        <span>Change file</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted mb-1">
                          Import into account
                        </label>
                        <select
                          value={targetAccountId}
                          onChange={(e) => {
                            const nextAcc = e.target.value;
                            setTargetAccountId(nextAcc);
                            if (mapping) recomputeCandidates(headerRowIndex, mapping, nextAcc);
                          }}
                          className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-text focus:border-accent focus:outline-none"
                        >
                          {accounts.map((a) => (
                            <option key={asString(a.id)} value={asString(a.id)}>
                              {asString(a.name)}
                              {asString(a.last4) ? ` (••${asString(a.last4)})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      {parsedFile.sheetNames.length > 1 ? (
                        <div>
                          <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted mb-1">
                            Workbook sheet
                          </label>
                          <select
                            value={activeSheet}
                            onChange={(e) => hydrateSheet(parsedFile, e.target.value)}
                            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-text focus:border-accent focus:outline-none"
                          >
                            {parsedFile.sheetNames.map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="flex items-end">
                          <button
                            type="button"
                            onClick={() => setMapperOpen((v) => !v)}
                            className="flex w-full items-center justify-between rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-text transition hover:border-accent/50"
                          >
                            <span className="inline-flex items-center gap-2">
                              <SlidersHorizontal className="h-3.5 w-3.5 text-accent" strokeWidth={2} />
                              <span>Column mapping</span>
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 text-muted transition-transform ${
                                mapperOpen ? 'rotate-180' : ''
                              }`}
                              strokeWidth={2}
                            />
                          </button>
                        </div>
                      )}
                    </div>

                    {parsedFile.sheetNames.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setMapperOpen((v) => !v)}
                        className="flex w-full items-center justify-between rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-text transition hover:border-accent/50"
                      >
                        <span className="inline-flex items-center gap-2">
                          <SlidersHorizontal className="h-3.5 w-3.5 text-accent" strokeWidth={2} />
                          <span>Adjust column mapping</span>
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-muted transition-transform ${
                            mapperOpen ? 'rotate-180' : ''
                          }`}
                          strokeWidth={2}
                        />
                      </button>
                    )}

                    {/* Collapsible Column Mapper */}
                    {mapperOpen && mapping && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 border-t border-line pt-3">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-muted mb-1">
                            Header row #
                          </label>
                          <select
                            value={headerRowIndex}
                            onChange={(e) => {
                              const nextIdx = Number(e.target.value);
                              const nextRaw = activeGrid[nextIdx] ?? [];
                              const nextHeaders = nextRaw.map((h, i) => h.trim() || `Column ${i + 1}`);
                              const nextMap = suggestStatementMapping(nextHeaders);
                              setHeaderRowIndex(nextIdx);
                              setMapping(nextMap);
                              recomputeCandidates(nextIdx, nextMap, targetAccountId);
                            }}
                            className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-xs text-text"
                          >
                            {activeGrid.slice(0, 30).map((r, idx) => (
                              <option key={idx} value={idx}>
                                Row {idx + 1}: {(r.filter(Boolean).slice(0, 2).join(' · ') || 'Empty').slice(0, 24)}
                              </option>
                            ))}
                          </select>
                        </div>

                        {(
                          [
                            ['dateIndex', 'Date *'],
                            ['narrationIndex', 'Narration'],
                            ['debitIndex', 'Debit / Withdrawal'],
                            ['creditIndex', 'Credit / Deposit'],
                            ['amountIndex', 'Single Amount'],
                            ['typeIndex', 'Dr / Cr Column'],
                            ['referenceIndex', 'Ref / UTR'],
                          ] as Array<[keyof StatementColumnMapping, string]>
                        ).map(([field, label]) => (
                          <div key={field}>
                            <label className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-muted mb-1">
                              {label}
                            </label>
                            <select
                              value={colIndexLabel(mapping[field])}
                              onChange={(e) => {
                                const nextMap = {
                                  ...mapping,
                                  [field]: parseColSelect(e.target.value),
                                };
                                setMapping(nextMap);
                                recomputeCandidates(headerRowIndex, nextMap, targetAccountId);
                              }}
                              className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-text"
                            >
                              <option value="">None</option>
                              {headers.map((h, i) => (
                                <option key={i} value={String(i)}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Summary + Filter Controls */}
                  {candidates.length === 0 ? (
                    <div className="rounded-2xl border border-line bg-raised p-6 text-center space-y-2">
                      <p className="text-sm font-medium text-text">
                        No transactions matched these columns yet
                      </p>
                      <p className="text-xs text-muted">
                        Open <span className="font-semibold text-accent">Column mapping</span> above and select the Date and Debit/Credit or Amount columns.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 rounded-xl bg-raised p-1 border border-line">
                          {(
                            [
                              ['all', `All (${candidates.length})`],
                              ['new', `New (${stats.newCount})`],
                              ['duplicates', `Duplicates (${stats.dupCount})`],
                            ] as Array<[FilterMode, string]>
                          ).map(([mode, label]) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setFilterMode(mode)}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                filterMode === mode
                                  ? 'bg-accent text-on-accent'
                                  : 'text-muted hover:text-text'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={selectAllNew}
                            className="font-medium text-accent hover:underline"
                          >
                            Select new
                          </button>
                          <span className="text-line">·</span>
                          <button
                            type="button"
                            onClick={deselectAll}
                            className="font-medium text-muted hover:text-text"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      {/* Selection Totals Strip */}
                      <div className="grid grid-cols-3 gap-2 rounded-xl border border-line bg-raised px-3 py-2 text-center">
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.1em] text-muted">Selected</p>
                          <p className="money font-mono text-xs sm:text-sm font-semibold text-text tabular">
                            {stats.selectedCount} / {candidates.length}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.1em] text-muted">Debits</p>
                          <p className="money font-mono text-xs sm:text-sm font-semibold text-expense tabular">
                            {formatPaise(stats.debitPaise, locale, currency, { decimals: false })}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.1em] text-muted">Credits</p>
                          <p className="money font-mono text-xs sm:text-sm font-semibold text-income tabular">
                            {formatPaise(stats.creditPaise, locale, currency, { decimals: false })}
                          </p>
                        </div>
                      </div>

                      {/* Mobile-first Responsive Candidate Rows */}
                      <div className="space-y-2">
                        {visibleCandidates.map((item) => {
                          const dirCats = categories.filter((c) => c.type === item.direction);
                          return (
                            <div
                              key={item.rowIndex}
                              className={`rounded-2xl border p-3 transition ${
                                item.selected
                                  ? 'border-accent/45 bg-surface'
                                  : 'border-line bg-raised/50 opacity-75'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                {/* Checkbox */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCandidate(item.rowIndex, { selected: !item.selected })
                                  }
                                  aria-label={item.selected ? 'Deselect entry' : 'Select entry'}
                                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                                    item.selected
                                      ? 'border-accent bg-accent text-on-accent'
                                      : 'border-line bg-raised text-transparent'
                                  }`}
                                >
                                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                                </button>

                                {/* Main Details */}
                                <div className="min-w-0 flex-1 space-y-2">
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0 flex-1">
                                      <input
                                        type="text"
                                        value={item.payee}
                                        onChange={(e) =>
                                          updateCandidate(item.rowIndex, { payee: e.target.value })
                                        }
                                        aria-label="Payee"
                                        className="w-full bg-transparent text-sm font-semibold text-text outline-none border-b border-transparent focus:border-accent/60 pb-0.5 truncate"
                                      />
                                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                        <span className="font-mono text-[11px] text-muted tabular">
                                          {item.date}
                                        </span>
                                        {item.isDuplicate && item.duplicateReason && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-goal-warn-soft px-2 py-0.5 text-[10px] font-medium text-goal-warn">
                                            <AlertTriangle className="h-2.5 w-2.5 shrink-0" strokeWidth={2.2} />
                                            <span>{item.duplicateReason}</span>
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Signed Amount + Quick Direction Toggle */}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateCandidate(item.rowIndex, {
                                          direction:
                                            item.direction === 'expense' ? 'income' : 'expense',
                                        })
                                      }
                                      title="Tap to switch Expense / Income"
                                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-sm font-semibold tabular transition ${
                                        item.direction === 'income'
                                          ? 'bg-income/10 text-income'
                                          : 'bg-expense/10 text-expense'
                                      }`}
                                    >
                                      {item.direction === 'income' ? (
                                        <ArrowDownLeft className="h-3.5 w-3.5" strokeWidth={2.2} />
                                      ) : (
                                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                                      )}
                                      <span className="money">
                                        {item.direction === 'income' ? '+' : '−'}
                                        {formatPaise(item.amountPaise, locale, currency)}
                                      </span>
                                    </button>
                                  </div>

                                  {item.rawNarration && (
                                    <p className="text-[11px] text-muted line-clamp-2 leading-relaxed">
                                      {item.rawNarration}
                                    </p>
                                  )}

                                  {/* Category Picker */}
                                  <div className="flex items-center gap-2">
                                    <select
                                      value={item.categoryId}
                                      onChange={(e) =>
                                        updateCandidate(item.rowIndex, {
                                          categoryId: e.target.value,
                                        })
                                      }
                                      aria-label="Category"
                                      className="w-full sm:w-56 rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs font-medium text-text focus:border-accent focus:outline-none"
                                    >
                                      {dirCats.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                          {cat.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Footer CTA */}
            {parsedFile && !importedSummary && (
              <div className="safe-bottom border-t border-line bg-surface px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <p className="text-xs text-muted text-center sm:text-left">
                  {stats.dupCount > 0
                    ? `${stats.dupCount} duplicate${stats.dupCount === 1 ? '' : 's'} auto-skipped`
                    : 'Review categories before saving'}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={importing}
                    className="rounded-xl border border-line bg-raised px-4 py-2.5 text-xs font-semibold text-text hover:bg-line transition disabled:opacity-40"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    disabled={stats.selectedCount === 0 || !targetAccountId || importing}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-on-accent shadow-sm transition hover:brightness-105 active:scale-[0.99] disabled:bg-raised disabled:text-muted"
                  >
                    {importing ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                        <span>Importing…</span>
                      </>
                    ) : (
                      <span>
                        Import {stats.selectedCount} {stats.selectedCount === 1 ? 'entry' : 'entries'}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
