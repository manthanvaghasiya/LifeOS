import React, { useState, useMemo, useRef } from 'react';
import {
  Sparkles, Upload, FileText, CheckCircle2, AlertTriangle, XCircle,
  Plus, RotateCcw, ArrowDownLeft, ArrowUpRight, Info,
} from 'lucide-react';
import API from '../../services/api';
import { formatCurrency } from '../../utils/helpers';
import { readSpreadsheetFile } from '../../utils/readSpreadsheet';
import { useToast } from '../../context/ToastContext';
import { Card, Badge, Button, KpiCard, EmptyState } from '../ui/ds';
import FinanceAiAuditCard from './FinanceAiAuditCard';

const DEFAULT_BANKS = ['ICICI', 'Jio', 'HDFC', 'SBI'];

const normH = (h) => String(h || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const toNum = (val) => {
  if (val === undefined || val === null || val === '') return 0;
  const cleaned = String(val).replace(/[₹$,\s"()]/g, '').replace(/(dr|cr)\.?$/i, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.abs(n) : 0;
};

// Parse Indian bank statement dates: DD-MM-YYYY, DD/MM/YYYY, DD-MMM-YYYY, YYYY-MM-DD, or Excel serial
const parseIndianDate = (raw) => {
  const s = String(raw || '').trim();
  if (!s) return null;

  // Excel serial date number (e.g. 46387)
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    const dt = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString().slice(0, 10);
  }

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);

  // DD-MM-YYYY or DD/MM/YYYY or DD.MM.YY
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const mon = dmy[2].padStart(2, '0');
    const yr = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    if (Number(mon) >= 1 && Number(mon) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${yr}-${mon}-${day}`;
    }
  }

  // DD-MMM-YYYY (e.g. 24-Dec-2026)
  const fallback = new Date(s);
  if (!Number.isNaN(fallback.getTime())) {
    const y = fallback.getFullYear();
    const m = String(fallback.getMonth() + 1).padStart(2, '0');
    const d = String(fallback.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return null;
};

const pickColIdx = (headers, aliases) => {
  for (const a of aliases) {
    const idx = headers.findIndex((h) => h === a);
    if (idx >= 0) return idx;
  }
  for (const a of aliases) {
    const idx = headers.findIndex((h) => h.includes(a));
    if (idx >= 0) return idx;
  }
  return -1;
};

// Parse ICICI Bank / Jio Payments Bank / generic CSV/XLS/XLSX statement matrix
const parseBankStatementMatrix = (matrix) => {
  if (!Array.isArray(matrix) || matrix.length < 2) return [];
  const headerKeywords = ['date', 'remark', 'narration', 'description', 'particular', 'withdrawal', 'deposit', 'debit', 'credit', 'amount', 'balance'];

  let headerIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 30); i++) {
    const row = (matrix[i] || []).map(normH).filter(Boolean);
    if (row.length < 3) continue;
    const hits = row.filter((c) => headerKeywords.some((k) => c.includes(k))).length;
    if (hits >= 3) {
      headerIdx = i;
      break;
    }
  }

  const headers = (matrix[headerIdx] || []).map(normH);
  const dateCol = pickColIdx(headers, ['transaction date', 'txn date', 'value date', 'date']);
  const descCol = pickColIdx(headers, ['transaction remarks', 'remarks', 'narration', 'particulars', 'description', 'details']);
  const debitCol = pickColIdx(headers, ['withdrawal amount inr', 'withdrawal amt', 'withdrawal', 'debit amount', 'debit', 'dr']);
  const creditCol = pickColIdx(headers, ['deposit amount inr', 'deposit amt', 'deposit', 'credit amount', 'credit', 'cr']);
  const amtCol = pickColIdx(headers, ['amount inr', 'transaction amount', 'amount']);
  const typeCol = pickColIdx(headers, ['cr dr', 'dr cr', 'type']);

  if (dateCol < 0 || (debitCol < 0 && creditCol < 0 && amtCol < 0)) return [];

  const rows = [];
  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const r = matrix[i] || [];
    const date = parseIndianDate(r[dateCol]);
    if (!date) continue;
    const description = descCol >= 0 ? String(r[descCol] || '').trim() : '';
    if (/^(opening|closing|total|brought forward|carried forward)/i.test(description)) continue;

    const debit = debitCol >= 0 ? toNum(r[debitCol]) : 0;
    const credit = creditCol >= 0 ? toNum(r[creditCol]) : 0;

    if (debit > 0) {
      rows.push({ date, description, type: 'expense', amount: Math.round(debit * 100) / 100 });
    } else if (credit > 0) {
      rows.push({ date, description, type: 'income', amount: Math.round(credit * 100) / 100 });
    } else if (amtCol >= 0) {
      const amt = toNum(r[amtCol]);
      if (amt <= 0) continue;
      const rawType = String((typeCol >= 0 ? r[typeCol] : '') || r[amtCol] || '').toLowerCase();
      const isCredit = /\bcr\b|credit|deposit/.test(rawType);
      rows.push({ date, description, type: isCredit ? 'income' : 'expense', amount: Math.round(amt * 100) / 100 });
    }
  }
  return rows;
};

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read PDF file.'));
    reader.readAsDataURL(file);
  });

const ReconcileSection = ({ bankAccounts = [], expenseCategories = [], onTransactionsSynced }) => {
  const toast = useToast();
  const fileRef = useRef(null);

  const bankOptions = useMemo(() => {
    const set = new Set([...bankAccounts, ...DEFAULT_BANKS]);
    return Array.from(set).filter(Boolean);
  }, [bankAccounts]);

  const [selectedBank, setSelectedBank] = useState(() => bankOptions[0] || 'ICICI');
  const [selectedFile, setSelectedFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const [viewTab, setViewTab] = useState('missing'); // missing | mismatches | matched | extras

  // Editable missing rows & selection
  const [draftMissing, setDraftMissing] = useState([]);
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  const allCategories = useMemo(() => {
    const defaults = ['Food', 'Transport', 'Shopping', 'Bills', 'Health', 'Groceries', 'Business', 'Investment', 'Travel', 'Salary', 'Client', 'Interest', 'Refund', 'Other'];
    return Array.from(new Set([...expenseCategories, ...defaults]));
  }, [expenseCategories]);

  const resetReport = () => {
    setResult(null);
    setSelectedFile(null);
    setDraftMissing([]);
    setSelectedIds(new Set());
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleAnalyze = async () => {
    if (!selectedFile || analyzing) return;
    const isPdf = selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name);

    if (isPdf && selectedFile.size > 3.2 * 1024 * 1024) {
      toast.error('PDF must be under 3.2 MB. Download CSV/Excel from your bank or split by month.');
      return;
    }

    setAnalyzing(true);
    try {
      let payload;
      if (isPdf) {
        const pdfBase64 = await fileToBase64(selectedFile);
        payload = { bankName: selectedBank, pdfBase64, fileName: selectedFile.name };
      } else {
        const matrix = await readSpreadsheetFile(selectedFile);
        const rows = parseBankStatementMatrix(matrix);
        if (rows.length === 0) {
          toast.error('Could not detect transactions in this file. Try PDF (AI mode) or check columns.');
          setAnalyzing(false);
          return;
        }
        payload = { bankName: selectedBank, statementRows: rows, fileName: selectedFile.name };
      }

      const res = await API.post('/reconcile/analyze', payload);
      const data = res.data;
      setResult(data);
      const miss = Array.isArray(data?.missing)
        ? data.missing.map((m) => ({
            ...m,
            title: m.suggestedTitle || 'Bank Transaction',
            category: m.suggestedCategory || 'Other',
            scope: m.suggestedScope || 'personal',
            bankAccountName: selectedBank,
          }))
        : [];
      setDraftMissing(miss);
      setSelectedIds(new Set(miss.map((m) => m.id)));
      setViewTab(miss.length > 0 ? 'missing' : (data?.mismatches?.length > 0 ? 'mismatches' : 'matched'));

      toast.success(
        `Analyzed ${data?.summary?.totalStatementRows || 0} rows: ${data?.summary?.matchedCount || 0} matched · ${miss.length} missing`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not analyze bank statement.');
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === draftMissing.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(draftMissing.map((m) => m.id)));
  };

  const updateDraft = (id, patch) => {
    setDraftMissing((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const handleImportSelected = async () => {
    const picked = draftMissing.filter((m) => selectedIds.has(m.id));
    if (picked.length === 0 || importing) return;
    setImporting(true);
    try {
      const res = await API.post('/reconcile/import-missing', { transactions: picked });
      const { inserted = 0, skipped = 0, transactions } = res.data || {};
      toast.success(`Added ${inserted} transaction${inserted === 1 ? '' : 's'} to LifeOS${skipped ? ` (${skipped} skipped)` : ''}!`);
      if (Array.isArray(transactions)) onTransactionsSynced?.(transactions);

      // Move imported rows out of Missing list into Matched state visually
      const importedSet = new Set(picked.map((p) => p.id));
      setDraftMissing((prev) => prev.filter((r) => !importedSet.has(r.id)));
      setSelectedIds(new Set());
      setResult((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          summary: {
            ...prev.summary,
            matchedCount: (prev.summary.matchedCount || 0) + inserted,
            missingCount: Math.max(0, (prev.summary.missingCount || 0) - importedSet.size),
          },
          matched: [
            ...prev.matched,
            ...picked.map((p) => ({
              id: `imp-${p.id}`,
              statement: p,
              lifeos: { title: p.title, amount: p.amount, type: p.type, date: p.date, category: p.category },
              dateDiffDays: 0,
              amountDiff: 0,
            })),
          ],
        };
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add selected transactions.');
    } finally {
      setImporting(false);
    }
  };

  const summary = result?.summary;

  return (
    <div className="space-y-5">
      {/* Live Smart Spend Audit & AI Fix Other */}
      <FinanceAiAuditCard onTransactionsUpdated={onTransactionsSynced} />

      {/* Upload Card */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-accent">
              <Sparkles className="w-3.5 h-3.5" /> Month-End AI Statement Check
            </div>
            <h3 className="text-[17px] font-bold text-ink mt-0.5">
              ICICI, Jio &amp; Bank Statement Reconcile
            </h3>
            <p className="text-[12.5px] text-ink-muted mt-0.5 max-w-2xl">
              Upload your monthly <strong>PDF</strong> (AI reads it via your Gemini pool) or <strong>CSV / Excel</strong> statement.
              LifeOS matches every debit &amp; credit against your ledger and flags anything missing or mismatched.
            </p>
          </div>
          {result && (
            <Button variant="secondary" size="sm" leftIcon={RotateCcw} onClick={resetReport}>
              Check Another File
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
          {/* Bank Picker */}
          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label htmlFor="reconcile-bank-select" className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              Bank Account
            </label>
            <select
              id="reconcile-bank-select"
              value={selectedBank}
              onChange={(e) => setSelectedBank(e.target.value)}
              className="ds-input h-11 font-semibold"
            >
              {bankOptions.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          {/* File Dropzone */}
          <div className="md:col-span-6 flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              Monthly Statement (.pdf, .csv, .xls, .xlsx)
            </span>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="h-11 px-4 rounded-xl border-2 border-dashed border-line hover:border-accent/55 bg-subtle/40 flex items-center gap-2.5 text-left transition-colors min-w-0"
            >
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.csv,.tsv,.xls,.xlsx,application/pdf,text/csv"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setSelectedFile(f);
                }}
                className="hidden"
              />
              {selectedFile ? (
                <>
                  <FileText className="w-4 h-4 text-accent shrink-0" />
                  <span className="text-[13px] font-semibold text-ink truncate">{selectedFile.name}</span>
                  <span className="num text-[11px] text-ink-muted shrink-0 ml-auto">
                    {Math.round(selectedFile.size / 1024)} KB
                  </span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 text-ink-muted shrink-0" />
                  <span className="text-[13px] text-ink-muted truncate">
                    Choose ICICI or Jio statement file...
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Analyze Button */}
          <div className="md:col-span-3 flex flex-col justify-end">
            <Button
              leftIcon={Sparkles}
              loading={analyzing}
              disabled={!selectedFile}
              onClick={handleAnalyze}
              className="h-11 w-full"
            >
              {analyzing ? 'Checking...' : 'Match with AI'}
            </Button>
          </div>
        </div>

        <div className="flex items-start gap-2 text-[11.5px] text-ink-muted bg-subtle/50 rounded-xl px-3 py-2 border border-line/70">
          <Info className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
          <span>
            Tip: For <strong>password-protected bank PDFs</strong>, unlock once (Print → Save as PDF) or download the CSV/Excel statement. Nothing is added to LifeOS until you tap <strong>Add Selected</strong>.
          </span>
        </div>
      </Card>

      {/* Results View */}
      {summary && (
        <div className="space-y-4">
          {/* 4-Card Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              label="Matched (Perfect)"
              value={summary.matchedCount}
              icon={CheckCircle2}
              iconTone="positive"
              sublabel={`of ${summary.totalStatementRows} bank rows`}
            />
            <KpiCard
              label="Missing in LifeOS"
              value={draftMissing.length}
              icon={XCircle}
              iconTone={draftMissing.length > 0 ? 'negative' : 'positive'}
              sublabel={draftMissing.length > 0 ? `${formatCurrency(summary.missingTotal)} total` : 'Nothing missing!'}
            />
            <KpiCard
              label="Mismatches"
              value={result.mismatches.length}
              icon={AlertTriangle}
              iconTone={result.mismatches.length > 0 ? 'warning' : 'neutral'}
              sublabel="Amount / date diff"
            />
            <KpiCard
              label="Extra in LifeOS"
              value={result.extras.length}
              icon={Info}
              iconTone="accent"
              sublabel={`${result.dateRange.from} → ${result.dateRange.to}`}
            />
          </div>

          {/* Statement Totals Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-subtle/70 border border-line text-[12px]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-semibold text-negative num">
                <ArrowUpRight className="w-3.5 h-3.5" />
                Statement Debit: {formatCurrency(summary.statementDebit)}
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-positive num">
                <ArrowDownLeft className="w-3.5 h-3.5" />
                Statement Credit: {formatCurrency(summary.statementCredit)}
              </span>
            </div>
            {result.aiModelUsed && (
              <Badge tone="accent" className="text-[10.5px]">AI: {result.aiModelUsed}</Badge>
            )}
          </div>

          {/* Filter Tabs + Bulk Action */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl bg-subtle border border-line">
              {[
                { id: 'missing', label: `Missing (${draftMissing.length})` },
                { id: 'mismatches', label: `Mismatches (${result.mismatches.length})` },
                { id: 'matched', label: `Matched (${result.matched.length})` },
                { id: 'extras', label: `Extra in LifeOS (${result.extras.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setViewTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-colors ${
                    viewTab === t.id ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {viewTab === 'missing' && draftMissing.length > 0 && (
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={toggleAll}>
                  {selectedIds.size === draftMissing.length ? 'Clear All' : 'Select All'}
                </Button>
                <Button
                  size="sm"
                  leftIcon={Plus}
                  loading={importing}
                  disabled={selectedIds.size === 0}
                  onClick={handleImportSelected}
                >
                  Add {selectedIds.size} Selected to LifeOS
                </Button>
              </div>
            )}
          </div>

          {/* Tab Content */}
          <Card padding="none" className="overflow-hidden">
            {viewTab === 'missing' && (
              draftMissing.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="Every bank transaction is already in LifeOS!"
                  description="Nothing missing for this statement."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12.5px] border-collapse min-w-[720px]">
                    <thead className="bg-subtle/70 text-ink-muted text-[10.5px] uppercase tracking-wider border-b border-line">
                      <tr>
                        <th className="py-2.5 pl-4 pr-2 w-10">Add</th>
                        <th className="py-2.5 px-2">Date</th>
                        <th className="py-2.5 px-2">Title (Editable) &amp; Bank Narration</th>
                        <th className="py-2.5 px-2">Category</th>
                        <th className="py-2.5 px-2">Scope</th>
                        <th className="py-2.5 pr-4 pl-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {draftMissing.map((row) => {
                        const checked = selectedIds.has(row.id);
                        return (
                          <tr key={row.id} className={checked ? 'bg-accent-soft/20' : 'hover:bg-subtle/35'}>
                            <td className="py-2.5 pl-4 pr-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelect(row.id)}
                                className="w-4 h-4 accent-[#2563EB] cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 px-2 num text-ink-secondary whitespace-nowrap">{row.date}</td>
                            <td className="py-2.5 px-2 max-w-[260px]">
                              <input
                                type="text"
                                value={row.title}
                                onChange={(e) => updateDraft(row.id, { title: e.target.value })}
                                className="w-full bg-surface border border-line rounded-lg px-2 py-1 text-[12.5px] font-semibold text-ink outline-none focus:border-accent"
                              />
                              <div className="text-[10.5px] text-ink-muted truncate mt-0.5" title={row.description}>
                                {row.description}
                              </div>
                            </td>
                            <td className="py-2.5 px-2">
                              <select
                                value={row.category}
                                onChange={(e) => updateDraft(row.id, { category: e.target.value })}
                                className="h-8 px-2 rounded-lg bg-surface border border-line text-[12px] font-medium text-ink outline-none"
                              >
                                {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                              </select>
                            </td>
                            <td className="py-2.5 px-2">
                              <select
                                value={row.scope}
                                onChange={(e) => updateDraft(row.id, { scope: e.target.value })}
                                className="h-8 px-2 rounded-lg bg-surface border border-line text-[12px] font-medium text-ink outline-none"
                              >
                                <option value="personal">Personal</option>
                                <option value="business">Business</option>
                              </select>
                            </td>
                            <td className={`py-2.5 pr-4 pl-2 text-right num font-bold whitespace-nowrap ${row.type === 'income' ? 'text-positive' : 'text-negative'}`}>
                              {row.type === 'income' ? '+' : '−'}{formatCurrency(row.amount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            )}

            {viewTab === 'mismatches' && (
              result.mismatches.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="Zero mismatches" description="No amount or date discrepancies detected." />
              ) : (
                <div className="divide-y divide-line">
                  {result.mismatches.map((m) => (
                    <div key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[13.5px] font-bold text-ink">
                          Bank: {m.statement.suggestedTitle}{' '}
                          <span className="text-ink-muted font-normal">({m.statement.date})</span>
                        </div>
                        <div className="text-[12px] text-ink-secondary">
                          LifeOS: <strong>{m.lifeos.title}</strong> ({m.lifeos.date})
                        </div>
                      </div>
                      <div className="text-right num space-y-0.5">
                        <div className="text-[13px] font-bold text-ink">
                          Bank {formatCurrency(m.statement.amount)} vs LifeOS {formatCurrency(m.lifeos.amount)}
                        </div>
                        <Badge tone="warning" className="num">
                          Diff {m.amountDiff >= 0 ? '+' : '−'}{formatCurrency(Math.abs(m.amountDiff))} · {m.dateDiffDays}d gap
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {viewTab === 'matched' && (
              result.matched.length === 0 ? (
                <EmptyState icon={Info} title="No matched rows yet" description="Once LifeOS has matching entries, they appear here." />
              ) : (
                <div className="divide-y divide-line">
                  {result.matched.map((m) => (
                    <div key={m.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-positive shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-ink truncate">{m.lifeos.title}</div>
                          <div className="text-[11px] text-ink-muted num">{m.statement.date} · {m.lifeos.category}</div>
                        </div>
                      </div>
                      <span className={`num font-bold ${m.statement.type === 'income' ? 'text-positive' : 'text-ink'}`}>
                        {m.statement.type === 'income' ? '+' : '−'}{formatCurrency(m.statement.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}

            {viewTab === 'extras' && (
              result.extras.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="No extra entries in LifeOS" description="All recorded Bank entries in this period matched your statement." />
              ) : (
                <div className="divide-y divide-line">
                  {result.extras.map((ex) => (
                    <div key={ex._id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                      <div className="min-w-0">
                        <div className="font-semibold text-ink truncate">{ex.title}</div>
                        <div className="text-[11px] text-ink-muted num">
                          {ex.date} · {ex.category} · {ex.bankAccountName || 'Bank'} (not found in uploaded statement)
                        </div>
                      </div>
                      <span className={`num font-bold ${ex.type === 'income' ? 'text-positive' : 'text-negative'}`}>
                        {ex.type === 'income' ? '+' : '−'}{formatCurrency(ex.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

export default ReconcileSection;
