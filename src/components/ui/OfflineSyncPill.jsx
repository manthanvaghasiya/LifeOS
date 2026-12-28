import React, { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, AlertTriangle, Trash2, X, Loader2 } from 'lucide-react';
import {
  SYNC_EVENT,
  getQueueSummary,
  flushOfflineQueue,
  retryFailedItems,
  clearFailedItems,
  removeQueueItem,
} from '../../utils/offlineQueue';
import { getConfiguredApiBase } from '../../services/api';

const OfflineSyncPill = () => {
  const [summary, setSummary] = useState({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    syncing: false,
    pending: 0,
    failed: 0,
    items: [],
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getQueueSummary().then((s) => {
      if (active) setSummary(s);
    });

    const handleSync = (e) => {
      if (active && e.detail) setSummary(e.detail);
    };
    window.addEventListener(SYNC_EVENT, handleSync);
    return () => {
      active = false;
      window.removeEventListener(SYNC_EVENT, handleSync);
    };
  }, []);

  const showPill = !summary.online || summary.syncing || summary.pending > 0 || summary.failed > 0;
  if (!showPill) return null;

  const tone = !summary.online
    ? 'bg-amber-500 text-white'
    : summary.failed > 0
    ? 'bg-rose-600 text-white'
    : summary.syncing
    ? 'bg-indigo-600 text-white'
    : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900';

  const label = !summary.online
    ? `Offline${summary.pending > 0 ? ` · ${summary.pending} queued` : ''}`
    : summary.syncing
    ? `Syncing ${summary.pending}...`
    : summary.failed > 0
    ? `${summary.failed} sync issue${summary.failed > 1 ? 's' : ''}`
    : `Sync ${summary.pending} pending`;

  return (
    <div className="fixed left-4 z-50 print:hidden" style={{ bottom: 'calc(5.2rem + env(safe-area-inset-bottom, 0px))' }}>
      {open && (
        <div className="mb-2 w-72 max-w-[85vw] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-black text-slate-900 dark:text-white">
              Offline Sync Queue ({summary.items.length})
            </span>
            <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600 p-0.5">
              <X size={14} />
            </button>
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {summary.items.length > 0 ? summary.items.map((item) => (
              <div key={item.id} className="px-3.5 py-2 flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-slate-800 dark:text-slate-200 truncate">{item.label}</div>
                  <div className={`text-[10px] font-semibold ${item.status === 'failed' ? 'text-rose-500' : 'text-slate-400'}`}>
                    {item.status === 'failed' ? `Failed: ${item.lastError}` : 'Waiting for connection'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeQueueItem(item.id)}
                  className="text-slate-400 hover:text-rose-500 p-1 shrink-0"
                  title="Discard"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            )) : (
              <div className="px-3.5 py-4 text-[11px] font-semibold text-slate-400 text-center">
                No queued changes. App is ready to save offline.
              </div>
            )}
          </div>

          {summary.items.length > 0 && (
            <div className="p-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
              {summary.online && (
                <button
                  type="button"
                  onClick={() => (summary.failed > 0 ? retryFailedItems() : flushOfflineQueue(getConfiguredApiBase()))}
                  className="flex-1 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-bold"
                >
                  {summary.failed > 0 ? 'Retry Failed' : 'Sync Now'}
                </button>
              )}
              {summary.failed > 0 && (
                <button
                  type="button"
                  onClick={() => clearFailedItems()}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold shadow-lg active:scale-95 transition ${tone}`}
      >
        {!summary.online ? (
          <WifiOff size={14} />
        ) : summary.syncing ? (
          <Loader2 size={14} className="animate-spin" />
        ) : summary.failed > 0 ? (
          <AlertTriangle size={14} />
        ) : (
          <RefreshCw size={14} />
        )}
        <span>{label}</span>
      </button>
    </div>
  );
};

export default OfflineSyncPill;
