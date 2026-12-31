import { useState, useEffect, useCallback } from 'react';
import API from '../services/api';
import { getIstTodayKey } from '../components/health/healthUtils';

const useHealthData = () => {
  const [selectedDate, setSelectedDate] = useState(() => getIstTodayKey());
  const [historyDays, setHistoryDays] = useState(30);
  const [todayData, setTodayData] = useState(null);
  const [historyData, setHistoryData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchHealthData = useCallback(async (dateOverride, daysOverride) => {
    const targetDate = dateOverride || selectedDate;
    const targetDays = daysOverride || historyDays;
    try {
      const [todayRes, historyRes] = await Promise.all([
        API.get(`/health/today?date=${encodeURIComponent(targetDate)}`),
        API.get(`/health/history?days=${targetDays}`),
      ]);
      setTodayData(todayRes.data);
      setHistoryData(Array.isArray(historyRes.data) ? historyRes.data : []);
    } catch (error) {
      console.error('Failed to fetch health data:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, historyDays]);

  useEffect(() => {
    fetchHealthData(selectedDate, historyDays);
  }, [selectedDate, historyDays, fetchHealthData]);

  // Refresh instantly whenever an hourly notification button logs water or sleep
  useEffect(() => {
    const onExternalUpdate = () => fetchHealthData(selectedDate, historyDays);
    window.addEventListener('lifeos-health-updated', onExternalUpdate);
    return () => window.removeEventListener('lifeos-health-updated', onExternalUpdate);
  }, [selectedDate, historyDays, fetchHealthData]);

  const updateHealthData = async (payload, { onSyncedHabits } = {}) => {
    // Optimistically update current day state
    setTodayData((prev) => {
      const next = { ...(prev || {}), ...payload };
      if (Array.isArray(payload.workouts)) {
        next.workoutDuration = payload.workouts.reduce((s, w) => s + (Number(w.durationMin) || 0), 0);
      }
      return next;
    });

    setSaving(true);
    try {
      const res = await API.post('/health/today', {
        ...payload,
        date: selectedDate,
      });
      const saved = res.data;
      setTodayData(saved);

      // Update matching history row live so charts stay crisp
      setHistoryData((prev) => {
        const idx = prev.findIndex((d) => String(d.date || '').slice(0, 10) === selectedDate);
        const cleanDoc = { ...saved };
        delete cleanDoc.syncedHabits;
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], ...cleanDoc };
          return copy;
        }
        return [...prev, cleanDoc].sort((a, b) => new Date(a.date) - new Date(b.date));
      });

      if (Array.isArray(saved?.syncedHabits) && saved.syncedHabits.length > 0) {
        onSyncedHabits?.(saved.syncedHabits);
      }
      return saved;
    } catch (error) {
      console.error('Failed to update health data:', error);
      await fetchHealthData(selectedDate, historyDays);
      throw error;
    } finally {
      setSaving(false);
    }
  };

  return {
    selectedDate,
    setSelectedDate,
    historyDays,
    setHistoryDays,
    todayData,
    historyData,
    updateHealthData,
    loading,
    saving,
    refresh: () => fetchHealthData(selectedDate, historyDays),
  };
};

export default useHealthData;
