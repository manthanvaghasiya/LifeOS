import React, { useState, useEffect, useRef } from 'react';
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

/**
 * OfflineSyncPill — renders ONLY when offline, syncing, or queued/failed items exist.
 * Supports:
 * - variant="inline": compact pill for the 56px desktop top utility bar
 * - variant="dot": subtle colored status dot for the slim mobile top header
 */
const OfflineSyncPill = ({ variant = 'inline' }) => {
  const [summary, setSummary] = useState({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    syncing: false,
    pending: 0,
    failed: 0,
    items: [],
  });
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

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

  // Close popover on outside click / Escape
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const show = !summary.online || summary.syncing || summary.pending > 0 || summary.failed > 0;
  if (!show) return null;

  const isOffline = !summary.online;
  const hasFailed = summary.failed > 0;

  const toneClass = isOffline
    ? 'bg-warning-soft text-warning border-warning/30'
    : hasFailed
    ? 'bg-negative-soft text-negative border-negative/30'
    : summary.syncing
    ? 'bg-accent-soft text-accent border-accent/30'
    : 'bg-subtle text-ink-secondary border-line';

  const dotClass = isOffline
    ? 'bg-warning'
    : hasFailed
    ? 'bg-negative'
    : summary.syncing
    ? 'bg-accent animate-pulse'
    : 'bg-positive';

  const label = isOffline
    ? `Offline${summary.pending > 0 ? ` · ${summary.pending}` : ''}`
    : summary.syncing
    ? `Syncing ${summary.pending}...`
    : hasFailed
    ? `${summary.failed} issue${summary.failed > 1 ? 's' : ''}`
    : `${summary.pending} pending`;

  return (
    <div ref={containerRef} className="relative inline-flex items-center print:hidden">
      {variant === 'dot' ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={`Sync status: ${label}`}
          title={label}
          className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-subtle transition-colors"
        >
          <span className={`w-2.5 h-2.5 rounded-full ring-2 ring-surface ${dotClass}`} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`num inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border text-[11.5px] font-medium whitespace-nowrap transition-colors active:scale-95 ${toneClass}`}
          title="Offline sync queue"
        >
          {isOffline ? (
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
          ) : summary.syncing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          ) : hasFailed ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{label}</span>
        </button>
      )}

      {open && (
        <div
          className="absolute right-0 top-[calc(100%+8px)] w-72 max-w-[88vw] rounded-2xl bg-surface border border-line shadow-popover overflow-hidden z-50"
          role="dialog"
          aria-label="Offline sync queue"
        >
          <div className="px-3.5 py-2.5 border-b border-line flex items-center justify-between">
            <span className="num text-[12px] font-semibold text-ink">
              Sync Queue ({summary.items.length})
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-ink-muted hover:text-ink p-0.5 rounded"
              aria-label="Close sync queue"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-line">
            {summary.items.length > 0 ? (
              summary.items.map((item) => (
                <div key={item.id} className="px-3.5 py-2.5 flex items-start justify-between gap-2 text-[12px]">
                  <div className="min-w-0">
                    <div className="font-medium text-ink truncate">{item.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        item.status === 'failed' ? 'text-negative' : 'text-ink-muted'
                      }`}
                    >
                      {item.status === 'failed' ? `Failed: ${item.lastError}` : 'Waiting for connection'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeQueueItem(item.id)}
                    className="text-ink-muted hover:text-negative p-1 shrink-0 rounded"
                    title="Discard"
                    aria-label="Discard queued item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            ) : (
              <div className="px-3.5 py-5 text-[12px] text-ink-muted text-center">
                {isOffline ? 'Offline — new edits will queue automatically.' : 'Queue is empty.'}
              </div>
            )}
          </div>

          {summary.items.length > 0 && (
            <div className="p-2.5 border-t border-line bg-subtle/40 flex items-center gap-2">
              {summary.online && (
                <button
                  type="button"
                  onClick={() =>
                    hasFailed ? retryFailedItems() : flushOfflineQueue(getConfiguredApiBase())
                  }
                  className="flex-1 h-8 rounded-[9px] bg-accent hover:bg-accent-hover text-white text-[12px] font-medium transition-colors"
                >
                  {hasFailed ? 'Retry Failed' : 'Sync Now'}
                </button>
              )}
              {hasFailed && (
                <button
                  type="button"
                  onClick={() => clearFailedItems()}
                  className="h-8 px-3 rounded-[9px] bg-surface border border-line text-ink-secondary hover:text-ink text-[12px] font-medium transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default OfflineSyncPill;
