import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles, AlertTriangle, Copy, TrendingUp, Repeat, Check, Loader2, RefreshCw, Wand2,
} from 'lucide-react';
import API from '../../services/api';
import { formatCurrency } from '../../utils/helpers';
import { useToast } from '../../context/ToastContext';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';
import { Card, Badge, Button } from '../ui/ds';

const FinanceAiAuditCard = ({ onTransactionsUpdated }) => {
  const toast = useToast();
  const { blurCls } = usePrivacyBlur();

  const [loading, setLoading] = useState(true);
  const [audit, setAudit] = useState(null);
  const [fixing, setFixing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [previewLoaded, setPreviewLoaded] = useState(false);

  const fetchAudit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.get('/reconcile/audit');
      setAudit(res.data || null);
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAudit();
  }, [fetchAudit]);

  const handlePreviewFixOther = async () => {
    setFixing(true);
    setPreviewLoaded(false);
    try {
      const res = await API.post('/reconcile/recategorize-other', { action: 'preview' });
      const list = Array.isArray(res.data?.suggestions) ? res.data.suggestions : [];
      setSuggestions(list);
      setSelectedIds(new Set(list.map((s) => s.id)));
      setPreviewLoaded(true);
      if (list.length === 0) toast.info('No clear category changes found for Other entries.');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'AI categorization failed.');
    } finally {
      setFixing(false);
    }
  };

  const handleApplyFixes = async () => {
    const updates = suggestions
      .filter((s) => selectedIds.has(s.id))
      .map((s) => ({ id: s.id, category: s.suggestedCategory, scope: s.suggestedScope }));
    if (updates.length === 0) return;
    setApplying(true);
    try {
      const res = await API.post('/reconcile/recategorize-other', { action: 'apply', updates });
      toast.success(`Updated ${res.data?.updatedCount || updates.length} transaction categories!`);
      if (Array.isArray(res.data?.transactions)) onTransactionsUpdated?.(res.data.transactions);
      setSuggestions([]);
      setSelectedIds(new Set());
      setPreviewLoaded(false);
      fetchAudit();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not apply category updates.');
    } finally {
      setApplying(false);
    }
  };

  const toggleId = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (loading && !audit) {
    return (
      <Card padding="md" className="flex items-center gap-2 text-[13px] text-ink-muted">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        Running smart spend audit...
      </Card>
    );
  }

  if (!audit) return null;

  const hasFindings =
    audit.duplicates.length > 0 || audit.spikes.length > 0 || audit.recurring.length > 0 || audit.otherCount > 0;

  return (
    <Card padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15.5px] font-bold text-ink flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#5B67F1]" />
            Smart Spend Audit
          </h3>
          <p className="text-[12px] text-ink-muted mt-0.5">
            Live duplicate detection, spending spikes vs 3-month average, recurring charges &amp; AI cleanup for &ldquo;Other&rdquo; entries.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {audit.otherCount > 0 && (
            <Button
              size="sm"
              leftIcon={Wand2}
              loading={fixing}
              onClick={handlePreviewFixOther}
            >
              AI Fix Other ({audit.otherCount})
            </Button>
          )}
          <Button variant="secondary" size="sm" leftIcon={RefreshCw} loading={loading} onClick={fetchAudit}>
            Rescan
          </Button>
        </div>
      </div>

      {/* Summary Chips */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-2xl bg-subtle/60 border border-line">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
            <Copy className="w-3.5 h-3.5 text-rose-500" /> Duplicates
          </div>
          <div className="num text-[20px] font-bold text-ink mt-1">{audit.duplicates.length}</div>
        </div>
        <div className="p-3 rounded-2xl bg-subtle/60 border border-line">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
            <TrendingUp className="w-3.5 h-3.5 text-amber-500" /> Spend Spikes
          </div>
          <div className="num text-[20px] font-bold text-ink mt-1">{audit.spikes.length}</div>
        </div>
        <div className="p-3 rounded-2xl bg-subtle/60 border border-line">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
            <Repeat className="w-3.5 h-3.5 text-[#5B67F1]" /> Recurring
          </div>
          <div className="num text-[20px] font-bold text-ink mt-1">{audit.recurring.length}</div>
        </div>
        <div className="p-3 rounded-2xl bg-subtle/60 border border-line">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
            <AlertTriangle className="w-3.5 h-3.5 text-sky-500" /> Unsorted &ldquo;Other&rdquo;
          </div>
          <div className="num text-[20px] font-bold text-ink mt-1">{audit.otherCount}</div>
        </div>
      </div>

      {/* AI Recategorize "Other" Preview */}
      {previewLoaded && suggestions.length > 0 && (
        <div className="rounded-2xl border border-[#5B67F1]/30 bg-[#EEF2FF]/40 dark:bg-[#5B67F1]/10 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-ink">
              AI Category Suggestions ({selectedIds.size}/{suggestions.length} selected)
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setPreviewLoaded(false)}>
                Dismiss
              </Button>
              <Button size="sm" leftIcon={Check} loading={applying} disabled={selectedIds.size === 0} onClick={handleApplyFixes}>
                Apply Selected
              </Button>
            </div>
          </div>
          <div className="divide-y divide-line rounded-xl bg-surface border border-line max-h-60 overflow-y-auto">
            {suggestions.map((s) => (
              <label key={s.id} className="flex items-center justify-between gap-3 px-3 py-2 text-[12.5px] cursor-pointer hover:bg-subtle/50">
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(s.id)}
                    onChange={() => toggleId(s.id)}
                    className="w-4 h-4 accent-[#5B67F1]"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-ink truncate">{s.title}</div>
                    <div className="text-[11px] text-ink-muted num">{s.date} · {formatCurrency(s.amount)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Badge tone="neutral">Other</Badge>
                  <span className="text-ink-muted text-[11px]">→</span>
                  <Badge tone="accent">{s.suggestedCategory}</Badge>
                </div>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Findings Lists */}
      {!hasFindings && (
        <p className="text-[12.5px] text-positive font-medium">
          Your ledger looks super clean — no duplicates, unusual spikes, or unsorted entries!
        </p>
      )}

      {(audit.duplicates.length > 0 || audit.spikes.length > 0 || audit.recurring.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {audit.duplicates.length > 0 && (
            <div className="rounded-2xl border border-line bg-canvas p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-500">Possible Duplicates</div>
              {audit.duplicates.slice(0, 5).map((d) => (
                <div key={d.id} className="text-[12px] p-2 rounded-xl bg-surface border border-line">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink truncate">{d.a.title}</span>
                    <span className={`num font-bold text-negative shrink-0 ${blurCls}`}>{formatCurrency(d.amount)}</span>
                  </div>
                  <div className="text-[10.5px] text-ink-muted mt-0.5 num">
                    {d.a.date} &amp; {d.b.date} · {d.a.mode}
                  </div>
                </div>
              ))}
            </div>
          )}

          {audit.spikes.length > 0 && (
            <div className="rounded-2xl border border-line bg-canvas p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Spend Spikes ({audit.thisMonth})</div>
              {audit.spikes.slice(0, 5).map((sp) => (
                <div key={sp.category} className="text-[12px] p-2 rounded-xl bg-surface border border-line">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink truncate">{sp.category}</span>
                    <Badge tone="warning" className="num">+{sp.deltaPct}%</Badge>
                  </div>
                  <div className={`text-[10.5px] text-ink-muted mt-0.5 num ${blurCls}`}>
                    {formatCurrency(sp.thisMonth)} vs {formatCurrency(sp.avg3Months)} avg/mo
                  </div>
                </div>
              ))}
            </div>
          )}

          {audit.recurring.length > 0 && (
            <div className="rounded-2xl border border-line bg-canvas p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5B67F1]">Recurring Charges</div>
              {audit.recurring.slice(0, 5).map((rc) => (
                <div key={rc.title} className="text-[12px] p-2 rounded-xl bg-surface border border-line flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink truncate">{rc.title}</div>
                    <div className="text-[10.5px] text-ink-muted">{rc.category} · {rc.monthsCount} months</div>
                  </div>
                  <span className={`num font-bold text-ink shrink-0 ${blurCls}`}>{formatCurrency(rc.avgAmount)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

export default FinanceAiAuditCard;
