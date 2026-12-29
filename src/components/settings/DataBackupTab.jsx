import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Download, Upload, Trash2, ShieldCheck } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card, Badge, Button } from '../ui/ds';

const DataBackupTab = ({
  section = 'all', // 'all' | 'categories' | 'backup'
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

  const showBackup = section === 'all' || section === 'backup';
  const showCategories = section === 'all' || section === 'categories';

  return (
    <div className="space-y-5 animate-fade-in">
      {showBackup && (
        <Card className="divide-y divide-line overflow-hidden">
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[16px] font-semibold text-ink">Full JSON Backup &amp; Restore</h2>
                <Badge tone="success">
                  <ShieldCheck className="w-3 h-3" /> Complete Snapshot
                </Badge>
              </div>
              <p className="text-[12.5px] text-ink-secondary mt-1 max-w-lg">
                Includes transactions, habits, routines, Khata, budgets, IPOs, SIPs, leads, goals, notes, health &amp; assets.
              </p>
            </div>
            <Link
              to="/review"
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent hover:underline shrink-0"
            >
              <BarChart3 className="w-3.5 h-3.5" /> Monthly Reports
            </Link>
          </div>

          {/* Export Row */}
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-[13.5px] font-semibold text-ink">Export Workspace</div>
              <p className="text-[12px] text-ink-muted mt-0.5">
                Download a portable `.json` archive of your entire LifeOS account.
              </p>
            </div>
            <Button
              loading={backingUp}
              leftIcon={Download}
              onClick={handleDownloadBackup}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 shrink-0"
            >
              Download Backup (.json)
            </Button>
          </div>

          {/* Restore Row */}
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-subtle/25">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[13.5px] font-semibold text-ink">Restore from Archive</span>
                {restoreMode === 'replace' && <Badge tone="danger">Overwrites Data</Badge>}
              </div>
              <p className="text-[12px] text-ink-muted mt-0.5">
                Merge adds missing records safely; Replace overwrites existing data.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap w-full sm:w-auto">
              <select
                value={restoreMode}
                onChange={(e) => setRestoreMode(e.target.value)}
                aria-label="Restore mode"
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 sm:h-9 px-3 rounded-xl sm:rounded-[9px] bg-surface border border-line text-[12.5px] sm:text-[12px] font-medium text-ink outline-none focus:border-accent"
              >
                <option value="merge">Merge Mode</option>
                <option value="replace">Replace All</option>
              </select>

              <Button
                variant={restoreMode === 'replace' ? 'danger' : 'secondary'}
                size="sm"
                loading={restoring}
                leftIcon={Upload}
                onClick={() => backupInputRef.current?.click()}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 sm:!h-9"
              >
                Restore (.json)
              </Button>
              <input
                ref={backupInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </div>
          </div>
        </Card>
      )}

      {showCategories && (
        <Card className="divide-y divide-line overflow-hidden">
          <div className="p-5 sm:p-6">
            <h2 className="text-[16px] font-semibold text-ink">Categories &amp; Bank Accounts</h2>
            <p className="text-[12.5px] text-ink-secondary mt-0.5">
              Manage your custom wallets, expense/income tags, and investment types.
            </p>
          </div>

          {[
            { title: 'Bank Accounts', type: 'bankAccounts', data: bankAccounts },
            { title: 'Expense Categories', type: 'expense', data: expenseCategories },
            { title: 'Income Categories', type: 'income', data: incomeCategories },
            { title: 'Investment Types', type: 'investmentTypes', data: investmentTypes },
          ].map((group) => (
            <div key={group.type} className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="sm:w-44 shrink-0">
                <div className="text-[13px] font-semibold text-ink">{group.title}</div>
                <span className="num text-[11px] text-ink-muted">{group.data.length} items</span>
              </div>
              <div className="flex-1 flex flex-wrap gap-2">
                {group.data.map((item) => (
                  <div
                    key={item}
                    className="inline-flex items-center gap-1.5 bg-subtle px-3 py-1 rounded-lg border border-line"
                  >
                    <span className="text-[12.5px] font-medium text-ink">{item}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete ${item}?`)) removeCategory(group.type, item);
                      }}
                      className="p-0.5 text-ink-muted hover:text-negative rounded transition-colors"
                      title={`Delete ${item}`}
                      aria-label={`Delete ${item}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {group.data.length === 0 && (
                  <span className="text-[12.5px] text-ink-muted">None added yet.</span>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};

export default DataBackupTab;
