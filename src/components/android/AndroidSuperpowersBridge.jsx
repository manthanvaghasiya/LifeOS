import React, { useEffect, useState, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import API from '../../services/api';
import { queryClient } from '../../lib/queryClient';
import { useToast } from '../../context/ToastContext';
import { HEALTH_UPDATED_EVENT } from '../health/HealthAutoBridge';
import { ResponsiveModal } from '../ui/ds';
import QuickCaptureBar from '../ui/QuickCaptureBar';
import ReceiptScannerModal from '../ui/ReceiptScannerModal';

const getTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getPlugin = (name) => {
  try {
    if (!Capacitor.isNativePlatform()) return null;
    if (!Capacitor.isPluginAvailable?.(name)) return null;
    return Capacitor.Plugins?.[name] || null;
  } catch {
    return null;
  }
};

/**
 * AndroidSuperpowersBridge — Handles:
 * 1) Share-to-LifeOS (text/WhatsApp -> AI Multi-Capture, screenshot/PDF -> Receipt Vision Scanner)
 * 2) Home Screen Widget live summary sync + draining offline "+250ml Water" widget taps
 * 3) Widget deep-link actions (Jarvis Voice / Quick Add Expense)
 */
const AndroidSuperpowersBridge = () => {
  const toast = useToast();
  const [sharedText, setSharedText] = useState('');
  const [sharedMedia, setSharedMedia] = useState(null);

  const handleWidgetAction = useCallback((action) => {
    if (action === 'jarvis') {
      setTimeout(() => window.dispatchEvent(new Event('lifeos-open-jarvis')), 250);
    } else if (action === 'expense') {
      setTimeout(() => window.dispatchEvent(new CustomEvent('lifeos-open-quick-add', { detail: { tab: 'expense' } })), 250);
    }
  }, []);

  const handleIncomingShare = useCallback((share) => {
    if (!share) return;
    if (share.kind === 'text' && share.text) {
      setSharedText(String(share.text));
    } else if ((share.kind === 'image' || share.kind === 'pdf') && share.dataBase64) {
      setSharedMedia(share);
    }
  }, []);

  const syncWidget = useCallback(async () => {
    const widget = getPlugin('LifeOsWidget');
    if (!widget) return;

    try {
      // 1. Drain any offline "+250ml Water" taps pressed directly on the Android Home Screen
      const drained = await widget.consumePendingWater?.();
      const pendingMl = Number(drained?.pendingMl) || 0;
      if (pendingMl > 0) {
        const wRes = await API.post('/health/water/quick', { deltaMl: pendingMl });
        window.dispatchEvent(new CustomEvent(HEALTH_UPDATED_EVENT, { detail: wRes.data || null }));
        toast.success(`Synced +${pendingMl}ml water from Home Widget!`);
      }

      // 2. Push fresh live today counts back to the Home Screen Widget
      const todayKey = getTodayKey();
      const [sumRes, hRes] = await Promise.all([
        API.get(`/dashboard/summary?date=${encodeURIComponent(todayKey)}`).catch(() => null),
        API.get(`/health/today?date=${encodeURIComponent(todayKey)}`).catch(() => null),
      ]);

      const sum = sumRes?.data || {};
      const tasks = Array.isArray(sum.tasks) ? sum.tasks : [];
      const habits = Array.isArray(sum.habits) ? sum.habits : [];
      const routines = Array.isArray(sum.routines) ? sum.routines.filter((r) => (r.kind || 'daily') === 'daily') : [];

      const openTasks = tasks.filter((t) => !t.isCompleted && (!t.dueDate || String(t.dueDate).slice(0, 10) <= todayKey)).length;
      const doneTasksToday = tasks.filter((t) => t.isCompleted && String(t.updatedAt || '').slice(0, 10) === todayKey).length;
      const habitsDone = habits.filter((h) => (h.completedDates || []).includes(todayKey)).length;
      const routinesDone = routines.filter((r) => (r.completedDates || []).includes(todayKey)).length;

      const total = habits.length + routines.length + openTasks + doneTasksToday;
      const done = habitsDone + routinesDone + doneTasksToday;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const waterMl = Number(hRes?.data?.waterMl) || 0;

      await widget.updateSummary?.({
        pct,
        openTasks,
        habitsDone,
        habitsTotal: habits.length,
        waterMl,
      });
    } catch {
      // Non-blocking background sync
    }
  }, [toast]);

  useEffect(() => {
    const sharePlugin = getPlugin('LifeOsShare');
    let shareSub = null;
    let actionSub = null;

    if (sharePlugin) {
      // Check cold-start share payload & widget deep-link
      sharePlugin.getPendingShare?.()
        .then((res) => {
          if (res?.action) handleWidgetAction(res.action);
          if (res?.share) handleIncomingShare(res.share);
          if (res?.action || res?.share) sharePlugin.clearPendingShare?.();
        })
        .catch(() => {});

      shareSub = sharePlugin.addListener?.('shareReceived', (payload) => {
        handleIncomingShare(payload);
        sharePlugin.clearPendingShare?.();
      });
      actionSub = sharePlugin.addListener?.('widgetAction', (payload) => {
        handleWidgetAction(payload?.action);
        sharePlugin.clearPendingShare?.();
      });
    }

    syncWidget();
    const onRefresh = () => syncWidget();
    window.addEventListener('focus', onRefresh);
    window.addEventListener('lifeos-data-updated', onRefresh);
    window.addEventListener(HEALTH_UPDATED_EVENT, onRefresh);

    return () => {
      shareSub?.then?.((h) => h?.remove?.()).catch?.(() => {});
      actionSub?.then?.((h) => h?.remove?.()).catch?.(() => {});
      window.removeEventListener('focus', onRefresh);
      window.removeEventListener('lifeos-data-updated', onRefresh);
      window.removeEventListener(HEALTH_UPDATED_EVENT, onRefresh);
    };
  }, [handleIncomingShare, handleWidgetAction, syncWidget]);

  return (
    <>
      {/* Shared Text / WhatsApp / SMS -> AI Multi-Capture */}
      <ResponsiveModal
        isOpen={Boolean(sharedText)}
        onClose={() => setSharedText('')}
        title="Shared to LifeOS"
        subtitle="AI parses shared text into Expense, Khata, Task or Note"
        size="md"
      >
        <QuickCaptureBar
          key={sharedText.slice(0, 60)}
          compact
          initialQuery={sharedText}
          onSaved={() => {
            queryClient.invalidateQueries();
            setSharedText('');
            syncWidget();
          }}
        />
      </ResponsiveModal>

      {/* Shared Payment Screenshot / Receipt / PDF -> Gemini Vision Scanner */}
      <ReceiptScannerModal
        isOpen={Boolean(sharedMedia)}
        initialSharedPayload={sharedMedia}
        onClose={() => setSharedMedia(null)}
        onSaved={() => {
          setSharedMedia(null);
          syncWidget();
        }}
      />
    </>
  );
};

export default AndroidSuperpowersBridge;
