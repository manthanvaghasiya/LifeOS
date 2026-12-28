import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Download, Upload, Loader2, Trash2 } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';

const DataBackupTab = ({
  bankAccounts = [],
  expenseCategories = [],
  incomeCategories = [],
  investmentTypes = [],
  removeCategory,
}) => {
  const toast = useToast();
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreMode, setRestoreMode] = useState('merge');
  const backupInputRef = useRef(null);

  const handleDownloadBackup = async () => {
    if (backingUp) return;
    setBackingUp(true);
    try {
      const res = await API.get('/users/backup');
      const jsonStr = JSON.stringify(res.data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const now = new Date();
      const dateTag = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      link.href = url;
      link.setAttribute('download', `LifeOS_Backup_${dateTag}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Full JSON backup downloaded!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to download backup.');
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed?.data || typeof parsed.data !== 'object') {
        toast.error('Invalid LifeOS backup JSON file.');
        return;
      }

      const totalRecords = Object.values(parsed.data).reduce(
        (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
        0
      );
      const actionLabel = restoreMode === 'replace' ? 'REPLACE ALL existing data with' : 'MERGE';
      if (!window.confirm(`${actionLabel} ${totalRecords} records from "${file.name}"?`)) {
        return;
      }

      setRestoring(true);
      const res = await API.post('/users/restore', { backup: parsed, mode: restoreMode });
      toast.success(res.data?.message || 'Backup restored!');
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to restore backup.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 p-6 lg:p-10 shadow-sm animate-fade-in space-y-10">
      <div className="p-6 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/50 space-y-4 max-w-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Full JSON Backup &amp; Restore</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Export or restore transactions, habits, routines, Khata, budgets, IPOs, SIPs, leads, goals, notes, health &amp; assets in 1 click.
            </p>
          </div>
          <Link
            to="/review"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
          >
            <BarChart3 className="w-3.5 h-3.5" /> Monthly Reports
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            disabled={backingUp}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-2 transition active:scale-95 disabled:opacity-60"
          >
            {backingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>Download Backup (.json)</span>
          </button>

          <div className="flex items-center gap-2">
            <select
              value={restoreMode}
              onChange={(e) => setRestoreMode(e.target.value)}
              className="px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="merge">Merge Mode</option>
              <option value="replace">Replace All</option>
            </select>

            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              disabled={restoring}
              className="px-4 py-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold flex items-center gap-2 transition active:scale-95 disabled:opacity-60"
            >
              {restoring ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>Restore (.json)</span>
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </div>
        </div>
      </div>

      <div>
        <div className="mb-6">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Categories &amp; Bank Accounts</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Manage your custom categories and bank accounts.</p>
        </div>

        <div className="space-y-8 max-w-2xl">
          {[
            { title: 'Bank Accounts', type: 'bankAccounts', data: bankAccounts },
            { title: 'Expense Categories', type: 'expense', data: expenseCategories },
            { title: 'Income Categories', type: 'income', data: incomeCategories },
            { title: 'Investment Types', type: 'investmentTypes', data: investmentTypes },
          ].map((section) => (
            <div key={section.type}>
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-3">{section.title}</h3>
              <div className="flex flex-wrap gap-2">
                {section.data.map((item) => (
                  <div key={item} className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{item}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete ${item}?`)) removeCategory(section.type, item);
                      }}
                      className="p-1.5 hover:bg-rose-100 dark:hover:bg-rose-900/30 text-slate-400 hover:text-rose-500 rounded-md transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {section.data.length === 0 && <span className="text-sm text-slate-400">None added</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DataBackupTab;
