import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Home, Plus, Wallet, Users, Check, CheckSquare, Receipt, Download,
  Phone, MessageCircle, Pencil, Trash2, UploadCloud, Loader2,
  ChevronDown, FileText, Printer, Code2, Layers, Calendar
} from 'lucide-react';
import Papa from 'papaparse';
import projectsApi from '../services/projectsApi';
import useCategories from '../hooks/useCategories';
import { useToast } from '../context/ToastContext';
import usePrivacyBlur from '../hooks/usePrivacyBlur';
import { formatCurrency, formatDate } from '../utils/helpers';
import {
  PageContainer, PageHeader, Card, Badge, Button, EmptyState, ProgressBar, SegmentedTabs
} from '../components/ui/ds';
import {
  CreateProjectModal, LogPaymentModal, PhaseModal, VendorModal, BudgetModal, MilestoneModal, ImportDealModal
} from '../components/projects/ProjectModals';

const MILESTONE_MODE_LABELS = {
  check: { label: 'Cheque', tone: 'accent' },
  bank: { label: 'Bank', tone: 'accent' },
  cash: { label: 'Cash', tone: 'warning' },
  estimate: { label: 'Estimate', tone: 'neutral' },
  other: { label: 'Planned', tone: 'neutral' },
};

const STATUS_CYCLE = {
  pending: { label: 'Pending', next: 'in_progress', tone: 'neutral' },
  in_progress: { label: 'Running', next: 'done', tone: 'accent' },
  done: { label: 'Done', next: 'pending', tone: 'success' },
};

const MODE_TABS = [
  { id: 'flat', label: 'My Flat', icon: Home },
  { id: 'other', label: 'Other Projects', icon: Code2 },
];

const Projects = () => {
  const toast = useToast();
  const { blurCls } = usePrivacyBlur();
  const { bankAccounts } = useCategories();

  const [mode, setMode] = useState('flat'); // 'flat' | 'other'
  const [flatData, setFlatData] = useState(null);
  const [otherProjects, setOtherProjects] = useState([]);
  const [selectedOtherId, setSelectedOtherId] = useState(null);
  const [otherDetail, setOtherDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedWorkIds, setExpandedWorkIds] = useState(() => new Set());
  const [ledgerFilter, setLedgerFilter] = useState('all');

  // Inline task draft per expanded work
  const [taskDrafts, setTaskDrafts] = useState({});
  const [syncingTaskId, setSyncingTaskId] = useState(null);

  // Modals
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [paymentModal, setPaymentModal] = useState({
    open: false, phaseId: '', vendorId: '', title: '', amount: '', paymentMode: '', milestoneId: null,
  });
  const [phaseModal, setPhaseModal] = useState({ open: false, phase: null });
  const [vendorModal, setVendorModal] = useState({ open: false, vendor: null, phaseId: '' });
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [milestoneModal, setMilestoneModal] = useState({ open: false, milestone: null });
  const [showImportModal, setShowImportModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadFlatAndList = useCallback(async () => {
    try {
      const [flat, list] = await Promise.all([
        projectsApi.getMyFlat(),
        projectsApi.list(),
      ]);
      setFlatData(flat);
      const nonFlat = (Array.isArray(list) ? list : []).filter(
        (p) => p._id !== flat?.project?._id
      );
      setOtherProjects(nonFlat);
      if (nonFlat.length > 0 && !selectedOtherId) {
        setSelectedOtherId(nonFlat[0]._id);
      }
    } catch {
      toast.error('Could not load My Flat notebook.');
    } finally {
      setLoading(false);
    }
  }, [selectedOtherId, toast]);

  const loadOtherDetail = useCallback(async (id) => {
    if (!id) {
      setOtherDetail(null);
      return;
    }
    try {
      const data = await projectsApi.get(id);
      setOtherDetail(data);
    } catch {
      toast.error('Failed to load project.');
    }
  }, [toast]);

  useEffect(() => {
    loadFlatAndList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mode === 'other' && selectedOtherId) {
      loadOtherDetail(selectedOtherId);
    }
  }, [mode, selectedOtherId, loadOtherDetail]);

  const activeData = mode === 'flat' ? flatData : otherDetail;
  const activeProjectId = activeData?.project?._id || null;

  const refreshActive = async (targetId = activeProjectId) => {
    if (mode === 'flat' || targetId === flatData?.project?._id) {
      const flat = await projectsApi.getMyFlat();
      setFlatData(flat);
    }
    const list = await projectsApi.list().catch(() => []);
    if (Array.isArray(list)) {
      const nonFlat = list.filter((p) => p._id !== flatData?.project?._id);
      setOtherProjects(nonFlat);
    }
    if (mode === 'other' && targetId) {
      await loadOtherDetail(targetId);
    }
  };

  const toggleExpand = (id) => {
    setExpandedWorkIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCycleStatus = async (phase) => {
    if (!activeProjectId) return;
    const next = STATUS_CYCLE[phase.status]?.next || 'in_progress';
    try {
      await projectsApi.updatePhase(activeProjectId, phase._id, { status: next });
      await refreshActive();
    } catch {
      toast.error('Could not update status.');
    }
  };

  const handleLogPayment = async (payload) => {
    if (!activeProjectId) return;
    setSaving(true);
    try {
      await projectsApi.logPayment(activeProjectId, payload);
      toast.success(
        payload.excludeFromBalance
          ? 'Past payment saved to Cost Book (live Bank/Cash unchanged).'
          : 'Payment saved to Cost Book (monthly charts stay clean).'
      );
      setPaymentModal({ open: false, phaseId: '', vendorId: '', title: '', amount: '', paymentMode: '', milestoneId: null });
      await refreshActive();
      window.dispatchEvent(new CustomEvent('lifeos-data-updated'));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBudget = async (payload) => {
    if (!activeProjectId) return;
    setSaving(true);
    try {
      await projectsApi.update(activeProjectId, payload);
      toast.success('Budget updated.');
      setShowBudgetModal(false);
      await refreshActive();
    } catch {
      toast.error('Could not update budget.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMilestone = async (payload) => {
    if (!activeProjectId) return;
    setSaving(true);
    try {
      if (milestoneModal.milestone?._id) {
        await projectsApi.updateMilestone(activeProjectId, milestoneModal.milestone._id, payload);
        toast.success('Planned payment updated.');
      } else {
        await projectsApi.addMilestone(activeProjectId, payload);
        toast.success('Upcoming payment added.');
      }
      setMilestoneModal({ open: false, milestone: null });
      await refreshActive();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save planned payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMilestone = async (milestoneId) => {
    if (!window.confirm('Remove this planned payment?')) return;
    try {
      await projectsApi.deleteMilestone(activeProjectId, milestoneId);
      await refreshActive();
    } catch {
      toast.error('Could not remove item.');
    }
  };

  const handleBulkImport = async (payload) => {
    if (!activeProjectId) return;
    setSaving(true);
    try {
      const res = await projectsApi.bulkImport(activeProjectId, payload);
      const { addedPhases = 0, addedPayments = 0, addedPlanned = 0 } = res.importSummary || {};
      toast.success(
        `Imported: ${addedPayments} past payment(s), ${addedPlanned} upcoming, ${addedPhases} work(s).`
      );
      setShowImportModal(false);
      await refreshActive();
      window.dispatchEvent(new CustomEvent('lifeos-data-updated'));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Import failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePayment = async (txId) => {
    if (!window.confirm('Delete this payment from your Cost Book and bank ledger?')) return;
    try {
      await projectsApi.deletePayment(activeProjectId, txId);
      toast.success('Payment deleted.');
      await refreshActive();
      window.dispatchEvent(new CustomEvent('lifeos-data-updated'));
    } catch {
      toast.error('Could not delete payment.');
    }
  };

  const handleSavePhase = async (payload) => {
    if (!activeProjectId) return;
    setSaving(true);
    try {
      if (phaseModal.phase?._id) {
        await projectsApi.updatePhase(activeProjectId, phaseModal.phase._id, payload);
        toast.success('Work updated.');
      } else {
        await projectsApi.addPhase(activeProjectId, {
          ...payload,
          bucket: mode === 'flat' ? 'interior' : 'general',
        });
        toast.success('Work added.');
      }
      setPhaseModal({ open: false, phase: null });
      await refreshActive();
    } catch {
      toast.error('Failed to save work.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePhase = async (phaseId) => {
    if (!window.confirm('Remove this work item? Existing payments stay safe in the Cost Book.')) return;
    try {
      await projectsApi.deletePhase(activeProjectId, phaseId);
      await refreshActive();
      toast.success('Work removed.');
    } catch {
      toast.error('Failed to remove work.');
    }
  };

  const handleSaveVendor = async (payload) => {
    if (!activeProjectId) return;
    setSaving(true);
    try {
      if (vendorModal.vendor?._id) {
        await projectsApi.updateVendor(activeProjectId, vendorModal.vendor._id, payload);
        toast.success('Contractor updated.');
      } else {
        await projectsApi.addVendor(activeProjectId, payload);
        toast.success('Contractor added.');
      }
      setVendorModal({ open: false, vendor: null, phaseId: '' });
      await refreshActive();
    } catch {
      toast.error('Failed to save contractor.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVendor = async (vendorId) => {
    if (!window.confirm('Remove this contractor?')) return;
    try {
      await projectsApi.deleteVendor(activeProjectId, vendorId);
      await refreshActive();
    } catch {
      toast.error('Failed to remove contractor.');
    }
  };

  const handleAddInlineTask = async (e, phaseId) => {
    e.preventDefault();
    const text = (taskDrafts[phaseId] || '').trim();
    if (!text || !activeProjectId) return;
    try {
      await projectsApi.addTask(activeProjectId, {
        title: text,
        phase: phaseId,
        priority: 'Medium',
      });
      setTaskDrafts((prev) => ({ ...prev, [phaseId]: '' }));
      await refreshActive();
    } catch {
      toast.error('Could not add task.');
    }
  };

  const handleToggleTask = async (taskId) => {
    try {
      await projectsApi.toggleTask(activeProjectId, taskId);
      await refreshActive();
    } catch {
      toast.error('Could not update task.');
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await projectsApi.deleteTask(activeProjectId, taskId);
      await refreshActive();
    } catch {
      toast.error('Could not delete task.');
    }
  };

  const handleSyncTaskToGoogle = async (taskId) => {
    setSyncingTaskId(taskId);
    try {
      const res = await projectsApi.syncTaskToGoogle(activeProjectId, taskId);
      toast.success(res.synced ? 'Synced to Tasks & Google Calendar!' : 'Added to LifeOS Tasks!');
      await refreshActive();
    } catch {
      toast.error('Could not sync task.');
    } finally {
      setSyncingTaskId(null);
    }
  };

  const handleCreateOtherProject = async (payload) => {
    setSaving(true);
    try {
      const created = await projectsApi.create(payload);
      toast.success(`"${created.name}" created.`);
      setShowCreateProject(false);
      await loadFlatAndList();
      setSelectedOtherId(created._id);
      setMode('other');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create project.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const txs = activeData?.transactions || [];
    if (txs.length === 0) {
      toast.error('No payments logged yet.');
      return;
    }
    const phaseMap = new Map((activeData.phases || []).map((p) => [p._id, p.name]));
    const vendorMap = new Map((activeData.vendors || []).map((v) => [v._id, v.name]));
    const rows = txs.map((t) => ({
      Date: formatDate(t.date),
      Description: t.title,
      Work: phaseMap.get(t.phaseId) || 'General',
      Paid_To: vendorMap.get(t.vendorId) || 'Direct',
      Type: t.paymentKind || 'other',
      Account: t.excludeFromBalance
        ? 'Past Record (No Balance Deduction)'
        : t.paymentMode === 'Bank' ? (t.bankAccountName || 'Bank') : 'Cash',
      Amount_INR: t.amount,
    }));
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `LifeOS_${activeData.project.name.replace(/\s+/g, '_')}_CostBook.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Cost Book exported as CSV.');
  };

  const phaseById = useMemo(
    () => new Map((activeData?.phases || []).map((p) => [p._id, p])),
    [activeData?.phases]
  );
  const vendorById = useMemo(
    () => new Map((activeData?.vendors || []).map((v) => [v._id, v])),
    [activeData?.vendors]
  );

  const visiblePhases = useMemo(() => {
    const all = activeData?.phases || [];
    if (statusFilter === 'all') return all;
    return all.filter((ph) => ph.status === statusFilter);
  }, [activeData?.phases, statusFilter]);

  const propertyPhases = useMemo(
    () => visiblePhases.filter((ph) => ph.bucket === 'property'),
    [visiblePhases]
  );
  const interiorPhases = useMemo(
    () => visiblePhases.filter((ph) => ph.bucket !== 'property'),
    [visiblePhases]
  );

  const filteredLedger = useMemo(() => {
    const list = activeData?.transactions || [];
    if (ledgerFilter === 'all') return list;
    if (ledgerFilter === 'property') {
      return list.filter((t) => phaseById.get(t.phaseId)?.bucket === 'property');
    }
    if (ledgerFilter === 'interior') {
      return list.filter((t) => phaseById.get(t.phaseId)?.bucket !== 'property');
    }
    return list.filter((t) => t.phaseId === ledgerFilter);
  }, [activeData?.transactions, ledgerFilter, phaseById]);

  const renderWorkCard = (ph) => {
    const st = STATUS_CYCLE[ph.status] || STATUS_CYCLE.pending;
    const isExpanded = expandedWorkIds.has(ph._id);
    const workVendors = (activeData?.vendors || []).filter((v) => v.phase === ph._id);
    const workTasks = (activeData?.tasks || []).filter((t) => t.phase === ph._id);
    const pendingTaskCount = workTasks.filter((t) => !t.isCompleted).length;
    const pct = ph.estimatedBudget > 0 ? Math.min(100, Math.round((ph.paidAmount / ph.estimatedBudget) * 100)) : 0;
    const over = ph.estimatedBudget > 0 && ph.paidAmount > ph.estimatedBudget;

    return (
      <Card key={ph._id} className="overflow-hidden transition-all">
        <div className="p-4 sm:p-5 space-y-3">
          {/* Top Row: Title + Status Pill + Actions */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-[15px] font-bold text-ink leading-snug">{ph.name}</h4>
                <button
                  type="button"
                  onClick={() => handleCycleStatus(ph)}
                  title="Click to switch status (Pending → Running → Done)"
                >
                  <Badge tone={st.tone}>{st.label}</Badge>
                </button>
              </div>
              {ph.notes && (
                <p className="text-[12px] text-ink-muted mt-0.5 leading-snug">{ph.notes}</p>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setPhaseModal({ open: true, phase: ph })}
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle"
                aria-label={`Edit ${ph.name}`}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDeletePhase(ph._id)}
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft"
                aria-label={`Delete ${ph.name}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Money Paid + Optional Budget */}
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">Paid so far</span>
              <div className="num text-[22px] font-bold text-ink leading-tight">
                {formatCurrency(ph.paidAmount)}
              </div>
            </div>
            {ph.estimatedBudget > 0 && (
              <div className="text-right">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">Budget</span>
                <div className={`num text-[13.5px] font-bold ${over ? 'text-negative' : 'text-ink-secondary'}`}>
                  {formatCurrency(ph.estimatedBudget)}
                </div>
              </div>
            )}
          </div>

          {ph.estimatedBudget > 0 && (
            <ProgressBar value={pct} tone={over ? 'negative' : pct >= 80 ? 'warning' : 'accent'} />
          )}

          {/* Action Strip: 1-tap + Paid ₹ | Expand Checklist & Contractor */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-line/60">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                leftIcon={Plus}
                onClick={() =>
                  setPaymentModal({
                    open: true,
                    phaseId: ph._id,
                    vendorId: workVendors[0]?._id || '',
                  })
                }
              >
                Paid ₹
              </Button>
              <button
                type="button"
                onClick={() => setVendorModal({ open: true, vendor: null, phaseId: ph._id })}
                className="h-8 px-2.5 rounded-lg text-[11.5px] font-semibold text-ink-secondary hover:text-accent hover:bg-subtle inline-flex items-center gap-1 transition-colors"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{workVendors.length > 0 ? `${workVendors.length}` : 'Contractor'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => toggleExpand(ph._id)}
              className="h-8 px-2.5 rounded-lg text-[12px] font-semibold text-accent hover:bg-accent-soft inline-flex items-center gap-1 transition-colors"
            >
              <span>
                {pendingTaskCount > 0 ? `${pendingTaskCount} pending` : workTasks.length > 0 ? 'All ticked' : 'Tasks & Info'}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {/* Expanded Inline Drawer: Contractors + Checklist Tasks */}
        {isExpanded && (
          <div className="px-4 sm:px-5 pb-4 pt-3 bg-subtle/35 border-t border-line/60 space-y-4">
            {/* Contractors */}
            {workVendors.length > 0 && (
              <div className="space-y-2">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                  Contractors
                </div>
                {workVendors.map((v) => {
                  const wa = v.phone ? v.phone.replace(/\D/g, '') : '';
                  const waNum = wa.length === 10 ? `91${wa}` : wa;
                  return (
                    <div key={v._id} className="p-2.5 rounded-xl bg-surface/80 border border-line/70 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-ink truncate">
                          {v.name} {v.role && <span className="text-ink-muted font-medium">· {v.role}</span>}
                        </div>
                        <div className="num text-[11px] text-ink-secondary">
                          Quote {formatCurrency(v.quotedAmount)} · Paid <strong className="text-positive">{formatCurrency(v.paidAmount)}</strong>
                          {v.pendingAmount > 0 && <> · Due <strong className="text-warning">{formatCurrency(v.pendingAmount)}</strong></>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {v.phone && (
                          <>
                            <a href={`tel:${v.phone}`} className="w-7 h-7 rounded-lg bg-subtle text-accent inline-flex items-center justify-center" aria-label="Call">
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                            <a href={`https://wa.me/${waNum}`} target="_blank" rel="noreferrer" className="w-7 h-7 rounded-lg bg-positive-soft text-positive inline-flex items-center justify-center" aria-label="WhatsApp">
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setVendorModal({ open: true, vendor: v, phaseId: ph._id })}
                          className="w-7 h-7 rounded-lg text-ink-muted hover:text-accent hover:bg-subtle inline-flex items-center justify-center"
                          aria-label="Edit contractor"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVendor(v._id)}
                          className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center"
                          aria-label="Delete contractor"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Inline Pending Checklist */}
            <div className="space-y-2">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                Pending Work Checklist
              </div>
              <form onSubmit={(e) => handleAddInlineTask(e, ph._id)} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder={`Add task for ${ph.name}...`}
                  value={taskDrafts[ph._id] || ''}
                  onChange={(e) => setTaskDrafts((prev) => ({ ...prev, [ph._id]: e.target.value }))}
                  className="flex-1 h-9 px-3 rounded-xl bg-surface border border-line text-[12.5px] text-ink outline-none focus:border-accent"
                />
                <Button type="submit" size="sm" disabled={!(taskDrafts[ph._id] || '').trim()}>
                  Add
                </Button>
              </form>

              <div className="space-y-1.5">
                {workTasks.map((t) => (
                  <div key={t._id} className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-surface/75 border border-line/60">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(t._id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          t.isCompleted ? 'bg-positive border-positive text-white' : 'border-line bg-surface'
                        }`}
                      >
                        {t.isCompleted && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span className={`text-[12.5px] truncate ${t.isCompleted ? 'line-through text-ink-muted' : 'text-ink font-medium'}`}>
                        {t.title}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {t.dueDate && (
                        <span className="num text-[10.5px] text-ink-muted hidden sm:inline-flex items-center gap-0.5 mr-1">
                          <Calendar className="w-3 h-3" /> {formatDate(t.dueDate)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSyncTaskToGoogle(t._id)}
                        disabled={syncingTaskId === t._id}
                        title={t.linkedTaskId ? 'Synced to Tasks & Google Calendar' : 'Sync to Google Calendar'}
                        className={`h-6 px-2 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${
                          t.linkedTaskId ? 'bg-positive-soft text-positive' : 'bg-accent-soft text-accent'
                        }`}
                      >
                        {syncingTaskId === t._id ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <UploadCloud className="w-2.5 h-2.5" />}
                        {t.linkedTaskId ? 'Synced' : 'Sync'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(t._id)}
                        className="w-6 h-6 rounded-lg text-ink-muted hover:text-negative inline-flex items-center justify-center"
                        aria-label="Delete task"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Card>
    );
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <PageContainer className="space-y-6 pb-[104px] md:pb-24 lg:pb-10 animate-fade-in">
      <PageHeader
        eyebrow={mode === 'flat' ? 'Personal · Home Notebook' : 'Personal · Side Projects'}
        title={mode === 'flat' ? 'My Flat' : (otherDetail?.project?.name || 'Other Projects')}
        subtitle={
          mode === 'flat'
            ? 'Every rupee paid to your flat, all pending work & contractors — kept completely separate from monthly spending charts.'
            : 'Track personal software, website, or side projects separately from My Flat.'
        }
        secondaryActions={
          <SegmentedTabs
            tabs={MODE_TABS}
            activeTab={mode}
            onChange={setMode}
            layoutId="my-flat-mode-tabs"
            size="sm"
            ariaLabel="Switch between My Flat and Other Projects"
          />
        }
        primaryAction={
          mode === 'flat' ? (
            <Button
              leftIcon={Wallet}
              onClick={() => setPaymentModal({ open: true, phaseId: '', vendorId: '' })}
            >
              + Paid ₹
            </Button>
          ) : (
            <Button leftIcon={Plus} onClick={() => setShowCreateProject(true)}>
              New Project
            </Button>
          )
        }
      />

      {/* Other Projects Empty or Switcher */}
      {mode === 'other' && (
        <div className="space-y-4">
          {otherProjects.length === 0 ? (
            <Card padding="lg">
              <EmptyState
                icon={Code2}
                title="No other projects yet"
                description="Add a personal build like Master WordPress or any software/website milestone whenever you're ready."
                action={<Button leftIcon={Plus} onClick={() => setShowCreateProject(true)}>Add Side Project</Button>}
              />
            </Card>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {otherProjects.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => setSelectedOtherId(p._id)}
                  className={`h-10 px-4 rounded-full text-[13px] font-semibold border transition-all whitespace-nowrap ${
                    selectedOtherId === p._id
                      ? 'bg-accent text-white border-accent shadow-xs'
                      : 'bg-surface border-line text-ink-secondary hover:text-ink'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeData && (
        <>
          {/* GRAND TOTAL COST HERO STRIP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
            <div className="rounded-[24px] bg-gradient-to-br from-[#3B82F6] via-[#2563EB] to-[#1E40AF] text-white p-5 border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_18px_40px_-14px_rgba(37,99,235,0.45)] flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                  {mode === 'flat' ? 'Total Flat Cost Paid' : 'Total Project Cost'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowBudgetModal(true)}
                  className="text-[10.5px] font-semibold text-white/90 hover:text-white bg-white/15 hover:bg-white/25 px-2 py-0.5 rounded-full inline-flex items-center gap-1 transition-colors"
                  title="Edit target budget"
                >
                  <Pencil className="w-2.5 h-2.5" />
                  {activeData.project?.totalBudget > 0 ? formatCurrency(activeData.project.totalBudget) : 'Set Budget'}
                </button>
              </div>
              <div className={`num text-[30px] font-bold tracking-[-0.03em] leading-none ${blurCls}`}>
                {formatCurrency(activeData.summary.totalPaid)}
              </div>
              <span className="num text-[11.5px] text-white/75">
                {activeData.summary.txCount} payments
                {activeData.summary.effectiveBudget > 0
                  ? ` · ${activeData.summary.budgetPct}% of budget`
                  : ' · Permanent total'}
              </span>
            </div>

            {mode === 'flat' ? (
              <>
                <Card padding="md" className="flex flex-col justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-ink-secondary inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-accent" /> Property &amp; Paperwork
                  </span>
                  <div className={`num text-[24px] font-bold text-ink leading-none ${blurCls}`}>
                    {formatCurrency(activeData.summary.propertyPaid || 0)}
                  </div>
                  <span className="text-[11px] text-ink-muted">Booking, builder, registry, possession</span>
                </Card>

                <Card padding="md" className="flex flex-col justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-ink-secondary inline-flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-positive" /> Work &amp; Interior
                  </span>
                  <div className={`num text-[24px] font-bold text-ink leading-none ${blurCls}`}>
                    {formatCurrency(activeData.summary.interiorPaid || 0)}
                  </div>
                  <span className="text-[11px] text-ink-muted">Lawn, interior, carpentry, electrician...</span>
                </Card>
              </>
            ) : (
              <Card padding="md" className="flex flex-col justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-ink-secondary">Target Budget</span>
                <div className={`num text-[24px] font-bold text-ink leading-none ${blurCls}`}>
                  {activeData.summary.effectiveBudget > 0 ? formatCurrency(activeData.summary.effectiveBudget) : 'Not set'}
                </div>
                <span className="num text-[11px] text-ink-muted">
                  {activeData.summary.effectiveBudget > 0 ? `${activeData.summary.budgetPct}% used` : 'Add phase estimates'}
                </span>
              </Card>
            )}

            <Card padding="md" className="flex flex-col justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-ink-secondary inline-flex items-center gap-1.5">
                <CheckSquare className="w-3.5 h-3.5 text-warning" />
                {activeData.summary.pendingPlannedTotal > 0 ? 'Still To Pay & Projected' : 'Pending Work & Due'}
              </span>
              <div className={`num text-[24px] font-bold text-ink leading-none ${activeData.summary.pendingPlannedTotal > 0 ? blurCls : ''}`}>
                {activeData.summary.pendingPlannedTotal > 0
                  ? formatCurrency(activeData.summary.pendingPlannedTotal)
                  : (
                    <>
                      {activeData.summary.pendingPhases} <span className="text-[13px] font-medium text-ink-muted">left</span>
                    </>
                  )}
              </div>
              <span className={`num text-[11px] font-semibold ${
                activeData.summary.pendingPlannedTotal > 0 || activeData.summary.totalVendorPending > 0 ? blurCls : ''
              } ${
                activeData.summary.effectiveBudget > 0 && activeData.summary.projectedTotal > activeData.summary.effectiveBudget
                  ? 'text-negative'
                  : 'text-warning'
              }`}>
                {activeData.summary.pendingPlannedTotal > 0
                  ? `Projected ${formatCurrency(activeData.summary.projectedTotal)}${
                      activeData.summary.effectiveBudget > 0
                        ? activeData.summary.projectedVariance >= 0
                          ? ` (${formatCurrency(activeData.summary.projectedVariance)} under)`
                          : ` (${formatCurrency(Math.abs(activeData.summary.projectedVariance))} over)`
                        : ''
                    }`
                  : activeData.summary.totalVendorPending > 0
                    ? `${formatCurrency(activeData.summary.totalVendorPending)} contractor due`
                    : `${activeData.summary.donePhases}/${activeData.summary.phaseCount} works done`}
              </span>
            </Card>
          </div>

          {/* SECTION 1: ALL WORKS CHECKLIST (ONE CLEAN SCREEN) */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { id: 'all', label: 'All Works' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'in_progress', label: 'Running' },
                  { id: 'done', label: 'Done' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`h-8 px-3.5 rounded-full text-[12px] font-semibold border transition-colors whitespace-nowrap ${
                      statusFilter === f.id
                        ? 'bg-ink text-surface border-ink'
                        : 'bg-surface border-line text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <Button
                size="sm"
                variant="secondary"
                leftIcon={Plus}
                onClick={() => setPhaseModal({ open: true, phase: null })}
              >
                Add Work
              </Button>
            </div>

            {mode === 'flat' ? (
              <div className="space-y-6">
                {propertyPhases.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink-muted px-1">
                      Property, Paperwork &amp; Possession
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
                      {propertyPhases.map(renderWorkCard)}
                    </div>
                  </div>
                )}

                {interiorPhases.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink-muted px-1">
                      Lawn, Interior &amp; Home Work
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
                      {interiorPhases.map(renderWorkCard)}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
                {visiblePhases.map(renderWorkCard)}
              </div>
            )}

            {visiblePhases.length === 0 && (
              <Card padding="md">
                <EmptyState icon={Layers} title="No works match this filter" compact />
              </Card>
            )}
          </div>

          {/* SECTION 2: UPCOMING / PLANNED PAYMENTS SHEET (Cheques, Cash, Meter, Dastavej, Interior) */}
          <Card className="overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-line/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-bold text-ink inline-flex items-center gap-2">
                  <FileText className="w-4 h-4 text-accent" />
                  Upcoming Payments &amp; Deal Sheet
                </h3>
                <p className="text-[12px] text-ink-muted mt-0.5">
                  Track pending cheques, remaining cash, light meter, govt charges &amp; estimates — tap <strong>Pay Now</strong> when paid.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={UploadCloud}
                  onClick={() => setShowImportModal(true)}
                >
                  Quick Import
                </Button>
                <Button
                  size="sm"
                  leftIcon={Plus}
                  onClick={() => setMilestoneModal({ open: true, milestone: null })}
                >
                  Add Upcoming
                </Button>
              </div>
            </div>

            {(!activeData.project?.plannedPayments || activeData.project.plannedPayments.length === 0) ? (
              <div className="p-6 text-center text-[12.5px] text-ink-muted">
                No upcoming payments listed yet. Add Satakhat cheque, Dastavej cheque, remaining cash, light meter, or interior estimate to track your final projected flat cost.
              </div>
            ) : (
              <div className="divide-y divide-line/60">
                {activeData.project.plannedPayments.map((m) => {
                  const tag = MILESTONE_MODE_LABELS[m.mode] || MILESTONE_MODE_LABELS.other;
                  return (
                    <div
                      key={m._id}
                      className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        m.isPaid ? 'bg-positive-soft/20' : 'hover:bg-accent/[0.03] dark:hover:bg-white/[0.02]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[13.5px] font-bold ${m.isPaid ? 'line-through text-ink-muted' : 'text-ink'}`}>
                            {m.label}
                          </span>
                          <Badge tone={m.isPaid ? 'success' : tag.tone}>
                            {m.isPaid ? 'Paid' : tag.label}
                          </Badge>
                          {m.phaseId && phaseById.get(m.phaseId) && (
                            <span className="text-[11px] font-medium text-ink-muted">
                              · {phaseById.get(m.phaseId).name}
                            </span>
                          )}
                        </div>
                        {m.dueNote && (
                          <p className="text-[11.5px] text-ink-muted mt-0.5 leading-snug">{m.dueNote}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        <span className={`num text-[16px] sm:text-[15px] font-bold sm:mr-1 ${m.isPaid ? 'text-ink-muted' : 'text-ink'}`}>
                          {formatCurrency(m.amount)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {!m.isPaid && (
                            <Button
                              size="sm"
                              className="min-h-[38px] sm:min-h-0"
                              onClick={() =>
                                setPaymentModal({
                                  open: true,
                                  phaseId: m.phaseId || '',
                                  vendorId: '',
                                  title: m.label,
                                  amount: m.amount,
                                  paymentMode: m.mode === 'cash' ? 'Cash' : 'Bank',
                                  milestoneId: m._id,
                                })
                              }
                            >
                              Pay Now
                            </Button>
                          )}
                          <button
                            type="button"
                            onClick={() => setMilestoneModal({ open: true, milestone: m })}
                            className="w-9 h-9 sm:w-7 sm:h-7 rounded-xl sm:rounded-lg bg-subtle sm:bg-transparent inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle active:scale-95"
                            aria-label="Edit upcoming payment"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMilestone(m._id)}
                            className="w-9 h-9 sm:w-7 sm:h-7 rounded-xl sm:rounded-lg bg-subtle sm:bg-transparent inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft active:scale-95"
                            aria-label="Delete upcoming payment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div className="px-4 sm:px-5 py-3 bg-subtle/40 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-ink-secondary">
                    Paid <strong className="num text-ink">{formatCurrency(activeData.summary.totalPaid)}</strong>
                    {' + '}Pending <strong className="num text-warning">{formatCurrency(activeData.summary.pendingPlannedTotal)}</strong>
                  </span>
                  <span className="num font-bold text-ink text-[13.5px]">
                    Projected Final: {formatCurrency(activeData.summary.projectedTotal)}
                    {activeData.summary.effectiveBudget > 0 && (
                      <span className={`ml-2 text-[11.5px] font-semibold ${activeData.summary.projectedVariance >= 0 ? 'text-positive' : 'text-negative'}`}>
                        ({activeData.summary.projectedVariance >= 0
                          ? `${formatCurrency(activeData.summary.projectedVariance)} under budget`
                          : `${formatCurrency(Math.abs(activeData.summary.projectedVariance))} over budget`})
                      </span>
                    )}
                  </span>
                </div>
              </div>
            )}
          </Card>

          {/* SECTION 3: PERMANENT CHRONOLOGICAL HOME COST BOOK (REPLACES PAPER NOTEBOOK) */}
          <Card className="overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-line/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-bold text-ink inline-flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-accent" />
                  {mode === 'flat' ? 'Home Cost Book' : 'Project Payment Book'}
                </h3>
                <p className="text-[12px] text-ink-muted mt-0.5">
                  Every rupee paid across all months &amp; years — excluded from monthly spending charts.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap print:hidden">
                <select
                  value={ledgerFilter}
                  onChange={(e) => setLedgerFilter(e.target.value)}
                  className="h-9 px-3 rounded-[10px] bg-subtle border border-line text-[12px] font-medium text-ink outline-none"
                >
                  <option value="all">All Payments</option>
                  {mode === 'flat' && (
                    <>
                      <option value="property">Property &amp; Paperwork Only</option>
                      <option value="interior">Work &amp; Interior Only</option>
                    </>
                  )}
                  {(activeData.phases || []).map((p) => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
                <Button size="sm" variant="secondary" leftIcon={Printer} onClick={() => window.print()}>
                  Print
                </Button>
                <Button size="sm" variant="secondary" leftIcon={Download} onClick={handleExportCsv}>
                  CSV
                </Button>
              </div>
            </div>

            {filteredLedger.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="Your cost book is clean & ready"
                description="Tap '+ Paid ₹' on any work whenever you make a payment — your running grand total updates automatically."
                action={
                  <Button size="sm" leftIcon={Plus} onClick={() => setPaymentModal({ open: true, phaseId: '', vendorId: '', title: '', amount: '', paymentMode: '', milestoneId: null })}>
                    Add First Payment
                  </Button>
                }
              />
            ) : (
              <>
                {/* Mobile Passbook Cards (< md) — zero sideways scrolling */}
                <div className="md:hidden divide-y divide-line/60">
                  {filteredLedger.map((tx) => (
                    <div key={tx._id} className="px-4 py-3.5 space-y-1.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-bold text-ink leading-snug">{tx.title}</div>
                          <div className="num text-[11px] text-ink-muted mt-0.5">
                            {formatDate(tx.date)}
                            {vendorById.get(tx.vendorId)?.name ? ` · ${vendorById.get(tx.vendorId).name}` : ''}
                            {tx.paymentKind ? ` · ${tx.paymentKind}` : ''}
                          </div>
                        </div>
                        <div className="num text-[15px] font-bold text-ink whitespace-nowrap shrink-0">
                          {formatCurrency(tx.amount)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                          <Badge tone={phaseById.get(tx.phaseId)?.bucket === 'property' ? 'accent' : 'neutral'}>
                            {phaseById.get(tx.phaseId)?.name || 'General'}
                          </Badge>
                          {tx.excludeFromBalance ? (
                            <Badge tone="neutral">Past Record</Badge>
                          ) : (
                            <span className="text-[11px] font-medium text-ink-secondary">
                              {tx.paymentMode === 'Bank' ? (tx.bankAccountName || 'Bank') : 'Cash'}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeletePayment(tx._id)}
                          className="w-9 h-9 -mr-1.5 rounded-xl inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft active:scale-95 shrink-0 print:hidden"
                          aria-label="Delete payment"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="px-4 py-3 bg-subtle/45 border-t border-line flex items-center justify-between">
                    <span className="text-[11.5px] font-bold uppercase tracking-wider text-ink-muted">
                      Filtered Total ({filteredLedger.length})
                    </span>
                    <span className="num text-[16px] font-bold text-ink">
                      {formatCurrency(filteredLedger.reduce((s, t) => s + (Number(t.amount) || 0), 0))}
                    </span>
                  </div>
                </div>

                {/* Crisp Desktop Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-white/70 dark:bg-[#161E30]/75 backdrop-blur-xl border-b border-line/70">
                    <tr className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                      <th className="py-3 pl-5 pr-3">Date</th>
                      <th className="py-3 px-3">Payment</th>
                      <th className="py-3 px-3">Work</th>
                      <th className="py-3 px-3">Paid To</th>
                      <th className="py-3 px-3">Account</th>
                      <th className="py-3 px-3 text-right">Amount</th>
                      <th className="py-3 pl-3 pr-5 text-right w-14 print:hidden" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {filteredLedger.map((tx) => (
                      <tr key={tx._id} className="hover:bg-accent/[0.04] dark:hover:bg-white/[0.03] transition-colors">
                        <td className="py-3 pl-5 pr-3 num text-[12.5px] text-ink-secondary whitespace-nowrap">{formatDate(tx.date)}</td>
                        <td className="py-3 px-3">
                          <div className="text-[13px] font-semibold text-ink">{tx.title}</div>
                          {tx.paymentKind && (
                            <span className="text-[10px] uppercase font-semibold text-ink-muted">{tx.paymentKind}</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <Badge tone={phaseById.get(tx.phaseId)?.bucket === 'property' ? 'accent' : 'neutral'}>
                            {phaseById.get(tx.phaseId)?.name || 'General'}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-[12.5px] text-ink-secondary">
                          {vendorById.get(tx.vendorId)?.name || 'Direct'}
                        </td>
                        <td className="py-3 px-3 text-[12px] text-ink-secondary">
                          {tx.excludeFromBalance ? (
                            <Badge tone="neutral">Past Record</Badge>
                          ) : (
                            tx.paymentMode === 'Bank' ? (tx.bankAccountName || 'Bank') : 'Cash'
                          )}
                        </td>
                        <td className="py-3 px-3 text-right num text-[13.5px] font-bold text-ink whitespace-nowrap">
                          {formatCurrency(tx.amount)}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right print:hidden">
                          <button
                            type="button"
                            onClick={() => handleDeletePayment(tx._id)}
                            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft"
                            aria-label="Delete payment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-subtle/40 border-t border-line">
                    <tr>
                      <td colSpan={5} className="py-3 pl-5 pr-3 text-right text-[12px] font-bold uppercase tracking-wider text-ink-muted">
                        Filtered Total
                      </td>
                      <td className="py-3 px-3 text-right num text-[15px] font-bold text-ink">
                        {formatCurrency(filteredLedger.reduce((s, t) => s + (Number(t.amount) || 0), 0))}
                      </td>
                      <td className="print:hidden" />
                    </tr>
                  </tfoot>
                </table>
              </div>
              </>
            )}
          </Card>
        </>
      )}

      {/* Modals (conditionally mounted with key — zero cascading effects) */}
      {showCreateProject && (
        <CreateProjectModal
          isOpen
          onClose={() => setShowCreateProject(false)}
          onSave={handleCreateOtherProject}
          saving={saving}
        />
      )}
      {paymentModal.open && activeData && (
        <LogPaymentModal
          key={`${paymentModal.phaseId}-${paymentModal.vendorId}-${paymentModal.milestoneId || 'direct'}`}
          isOpen
          onClose={() => setPaymentModal({ open: false, phaseId: '', vendorId: '', title: '', amount: '', paymentMode: '', milestoneId: null })}
          onSave={handleLogPayment}
          saving={saving}
          phases={activeData.phases || []}
          vendors={activeData.vendors || []}
          bankAccounts={bankAccounts}
          presetPhaseId={paymentModal.phaseId}
          presetVendorId={paymentModal.vendorId}
          presetTitle={paymentModal.title}
          presetAmount={paymentModal.amount}
          presetPaymentMode={paymentModal.paymentMode}
          milestoneId={paymentModal.milestoneId}
        />
      )}
      {showBudgetModal && activeData && (
        <BudgetModal
          key={activeData.project._id}
          isOpen
          onClose={() => setShowBudgetModal(false)}
          project={activeData.project}
          onSave={handleSaveBudget}
          saving={saving}
        />
      )}
      {milestoneModal.open && activeData && (
        <MilestoneModal
          key={milestoneModal.milestone?._id || 'new-milestone'}
          isOpen
          onClose={() => setMilestoneModal({ open: false, milestone: null })}
          initialMilestone={milestoneModal.milestone}
          phases={activeData.phases || []}
          onSave={handleSaveMilestone}
          saving={saving}
        />
      )}
      {showImportModal && activeData && (
        <ImportDealModal
          isOpen
          onClose={() => setShowImportModal(false)}
          onImport={handleBulkImport}
          saving={saving}
        />
      )}
      {phaseModal.open && activeData && (
        <PhaseModal
          key={phaseModal.phase?._id || 'new-phase'}
          isOpen
          onClose={() => setPhaseModal({ open: false, phase: null })}
          initialPhase={phaseModal.phase}
          onSave={handleSavePhase}
          saving={saving}
        />
      )}
      {vendorModal.open && activeData && (
        <VendorModal
          key={vendorModal.vendor?._id || vendorModal.phaseId || 'new-vendor'}
          isOpen
          onClose={() => setVendorModal({ open: false, vendor: null, phaseId: '' })}
          initialVendor={vendorModal.vendor || (vendorModal.phaseId ? { phase: vendorModal.phaseId } : null)}
          phases={activeData.phases || []}
          onSave={handleSaveVendor}
          saving={saving}
        />
      )}
    </PageContainer>
  );
};

export default Projects;
