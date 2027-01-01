import React, { useState, useRef, useEffect } from 'react';
import {
  Camera, Upload, Loader2, Check, X, Sparkles, AlertCircle, Receipt, FolderKanban,
} from 'lucide-react';
import API from '../../services/api';
import { queryClient } from '../../lib/queryClient';
import { useToast } from '../../context/ToastContext';
import useCategories from '../../hooks/useCategories';
import { Haptics } from '../../utils/haptics';
import { formatCurrency } from '../../utils/helpers';
import { ResponsiveModal } from './ds';

const getLocalToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Compress large mobile camera photos client-side before sending to Gemini Vision
const fileToOptimizedPayload = (file) =>
  new Promise((resolve, reject) => {
    if (file.type === 'application/pdf') {
      const reader = new FileReader();
      reader.onload = () => resolve({ dataBase64: reader.result, mimeType: 'application/pdf', previewUrl: '' });
      reader.onerror = () => reject(new Error('Could not read PDF file.'));
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve({ dataBase64: reader.result, mimeType: file.type || 'image/jpeg', previewUrl: reader.result });
      img.onload = () => {
        const MAX_DIM = 1600;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve({ dataBase64: dataUrl, mimeType: 'image/jpeg', previewUrl: dataUrl });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

const ReceiptScannerModal = ({ isOpen, onClose, onSaved, initialSharedPayload = null }) => {
  const toast = useToast();
  const { expenseCategories, bankAccounts } = useCategories();
  const cameraInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const handledShareRef = useRef('');

  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [projects, setProjects] = useState([]);
  const [lineItems, setLineItems] = useState([]);
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    API.get('/projects')
      .then((res) => setProjects(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, [isOpen]);

  const resetAll = () => {
    setScanning(false);
    setSaving(false);
    setPreviewUrl('');
    setFileName('');
    setError('');
    setLineItems([]);
    setForm(null);
  };

  const handleClose = () => {
    resetAll();
    onClose?.();
  };

  const scanPayload = async ({ dataBase64, mimeType, fileName: labelName }) => {
    setError('');
    setForm(null);
    setLineItems([]);
    setFileName(labelName || 'shared_receipt');
    setPreviewUrl(mimeType?.startsWith('image/') ? dataBase64 : '');
    setScanning(true);
    Haptics.light();

    try {
      const res = await API.post('/ai/scan-receipt', {
        dataBase64,
        mimeType,
        contextDate: getLocalToday(),
      });

      const r = res.data?.receipt;
      if (Array.isArray(res.data?.projects) && res.data.projects.length > 0) {
        setProjects(res.data.projects);
      }
      if (!r) throw new Error('No receipt details extracted.');

      setLineItems(Array.isArray(r.lineItems) ? r.lineItems : []);
      setForm({
        title: r.suggestedTitle || r.vendor || 'Receipt Expense',
        amount: String(r.totalAmount || ''),
        date: r.date || getLocalToday(),
        category: r.category || 'Other',
        scope: r.scope || 'personal',
        paymentMode: r.paymentMode || 'Bank',
        bankAccountName: r.bankAccountName || bankAccounts[0] || '',
        projectId: r.projectId || '',
        vendor: r.vendor || '',
        taxAmount: r.taxAmount ?? null,
      });
      Haptics.success();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Could not scan receipt.');
      toast.error('Receipt scan failed.');
    } finally {
      setScanning(false);
    }
  };

  // Auto-scan when opened directly from Android Share-to-LifeOS sheet
  useEffect(() => {
    if (!isOpen || !initialSharedPayload?.dataBase64) return;
    const key = `${initialSharedPayload.fileName || ''}:${initialSharedPayload.dataBase64.length}`;
    if (handledShareRef.current === key) return;
    handledShareRef.current = key;
    scanPayload({
      dataBase64: initialSharedPayload.dataBase64,
      mimeType: initialSharedPayload.mimeType || 'image/jpeg',
      fileName: initialSharedPayload.fileName || 'shared_bill.jpg',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialSharedPayload]);

  const handlePickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanning(true);
    try {
      const payload = await fileToOptimizedPayload(file);
      await scanPayload({
        dataBase64: payload.dataBase64,
        mimeType: payload.mimeType,
        fileName: file.name,
      });
    } catch (err) {
      setError(err.message || 'Could not read receipt.');
      setScanning(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form || saving) return;
    const amt = Number(form.amount);
    if (!amt || amt <= 0) {
      toast.error('Enter a valid amount.');
      return;
    }

    setSaving(true);
    try {
      const res = await API.post('/transactions', {
        title: form.title.trim() || form.vendor || 'Receipt Expense',
        amount: amt,
        type: 'expense',
        scope: form.scope,
        category: form.category,
        paymentMode: form.paymentMode,
        bankAccountName: form.paymentMode === 'Bank' ? (form.bankAccountName || null) : null,
        projectId: form.projectId || null,
        date: form.date || getLocalToday(),
      });

      Haptics.success();
      queryClient.invalidateQueries();
      window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'transaction', data: res.data } }));
      toast.success(`Saved ${form.title} (${formatCurrency(amt)})`);
      onSaved?.(res.data);
      handleClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  const allCategories = [...new Set([...(expenseCategories || []), 'Food', 'Grocery', 'Shopping', 'Transport', 'Fuel', 'Bills', 'Health', 'Business', 'Other', form?.category].filter(Boolean))];

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Scan Bill / Receipt"
      subtitle="AI extracts vendor, total, date & links My Flat"
      size="md"
    >
      <div className="space-y-4">
        {/* Hidden File Pickers */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handlePickFile}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          onChange={handlePickFile}
        />

        {/* Upload / Camera Trigger Row */}
        {!form && !scanning && (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="h-28 rounded-2xl bg-gradient-to-br from-[#4F5BEF] to-[#746CF5] text-white flex flex-col items-center justify-center gap-2 font-semibold text-[13.5px] shadow-[0_12px_24px_-8px_rgba(91,103,241,0.5)] tap-scale"
            >
              <Camera className="w-6 h-6" />
              <span>Take Photo</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-28 rounded-2xl bg-subtle hover:bg-line/70 border border-dashed border-line text-ink flex flex-col items-center justify-center gap-2 font-semibold text-[13.5px] tap-scale"
            >
              <Upload className="w-6 h-6 text-[#5B67F1]" />
              <span>Upload Image / PDF</span>
            </button>
          </div>
        )}

        {/* Scanning Progress */}
        {scanning && (
          <div className="rounded-2xl border border-[#5B67F1]/25 bg-[#EEF2FF]/60 dark:bg-[#5B67F1]/12 p-5 flex flex-col items-center text-center gap-3">
            {previewUrl && (
              <img src={previewUrl} alt="Receipt preview" className="w-24 h-28 object-cover rounded-xl border border-line shadow-sm" />
            )}
            <Loader2 className="w-5 h-5 text-[#5B67F1] animate-spin" />
            <div>
              <div className="text-[13.5px] font-bold text-ink">Reading {fileName || 'receipt'} with Gemini Vision...</div>
              <div className="text-[11.5px] text-ink-muted mt-0.5">Extracting vendor, total, GST &amp; line items</div>
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/12 border border-rose-200 dark:border-rose-500/30 p-3.5 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <p className="text-[12.5px] font-medium text-rose-700 dark:text-rose-300">{error}</p>
          </div>
        )}

        {/* Extracted Editable Form */}
        {form && !scanning && (
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200/70 dark:border-emerald-500/25">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
                <span className="text-[12px] font-semibold text-emerald-800 dark:text-emerald-200 truncate">
                  Extracted from {form.vendor || fileName}
                  {form.taxAmount ? ` · GST ₹${form.taxAmount}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={resetAll}
                className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
              >
                Re-scan
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                  className="ds-input num font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="ds-input"
                >
                  {allCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Payment Mode</label>
                <select
                  value={form.paymentMode}
                  onChange={(e) => setForm((p) => ({ ...p, paymentMode: e.target.value }))}
                  className="ds-input"
                >
                  <option value="Bank">Bank / UPI</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              {form.paymentMode === 'Bank' ? (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Bank Account</label>
                  <select
                    value={form.bankAccountName}
                    onChange={(e) => setForm((p) => ({ ...p, bankAccountName: e.target.value }))}
                    className="ds-input"
                  >
                    <option value="">Default Bank</option>
                    {bankAccounts.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">Scope</label>
                  <select
                    value={form.scope}
                    onChange={(e) => setForm((p) => ({ ...p, scope: e.target.value }))}
                    className="ds-input"
                  >
                    <option value="personal">Personal</option>
                    <option value="business">Business</option>
                  </select>
                </div>
              )}
            </div>

            {projects.length > 0 && (
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">
                  <FolderKanban className="w-3.5 h-3.5 text-[#5B67F1]" /> Link to Project (optional)
                </label>
                <select
                  value={form.projectId}
                  onChange={(e) => setForm((p) => ({ ...p, projectId: e.target.value }))}
                  className="ds-input"
                >
                  <option value="">None (regular expense)</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
              </div>
            )}

            {lineItems.length > 0 && (
              <div className="rounded-xl bg-subtle/60 border border-line p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-ink-muted">
                  <Receipt className="w-3.5 h-3.5" /> Detected Items ({lineItems.length})
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {lineItems.map((it, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="text-ink-secondary truncate">{it.name}</span>
                      <span className="num font-semibold text-ink shrink-0">₹{it.amount}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="ds-btn-secondary"
              >
                <X className="w-4 h-4" /> Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="ds-btn-primary"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>Save Expense</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </ResponsiveModal>
  );
};

export default ReceiptScannerModal;
