import React, { useState } from 'react';
import { ResponsiveModal, Button, Input } from '../ui/ds';
import { calcSleepHours } from './healthUtils';

const HealthGoalsModal = ({ isOpen, onClose, todayData = {}, onSave, mode = 'goals' }) => {
  const [form, setForm] = useState(() => ({
    waterGoalMl: todayData.waterGoalMl ?? 3000,
    sleepGoalHours: todayData.sleepGoalHours ?? 7.5,
    dailyStepGoal: todayData.dailyStepGoal ?? 10000,
    workoutGoalMin: todayData.workoutGoalMin ?? 45,
    sleepHours: todayData.sleepHours ?? '',
    bedTime: todayData.bedTime || '',
    wakeTime: todayData.wakeTime || '',
    sleepQuality: todayData.sleepQuality ?? 0,
    weight: todayData.weight ?? '',
  }));

  const handleTimeChange = (field, val) => {
    const next = { ...form, [field]: val };
    const computed = calcSleepHours(next.bedTime, next.wakeTime);
    if (computed !== null) next.sleepHours = computed;
    setForm(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === 'sleep') {
      await onSave({
        bedTime: form.bedTime,
        wakeTime: form.wakeTime,
        sleepHours: Number(form.sleepHours) || 0,
        sleepQuality: Number(form.sleepQuality) || 0,
      });
    } else if (mode === 'weight') {
      await onSave({
        weight: form.weight === '' ? null : Number(form.weight),
      });
    } else {
      await onSave({
        waterGoalMl: Number(form.waterGoalMl) || 3000,
        sleepGoalHours: Number(form.sleepGoalHours) || 7.5,
        dailyStepGoal: Number(form.dailyStepGoal) || 10000,
        workoutGoalMin: Number(form.workoutGoalMin) || 45,
      });
    }
    onClose();
  };

  const title =
    mode === 'sleep' ? 'Log Sleep' : mode === 'weight' ? 'Log Weight' : 'Daily Health Goals';

  return (
    <ResponsiveModal isOpen={isOpen} onClose={onClose} title={title} maxWidth="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'sleep' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Bed Time"
                type="time"
                value={form.bedTime || ''}
                onChange={(e) => handleTimeChange('bedTime', e.target.value)}
              />
              <Input
                label="Wake Time"
                type="time"
                value={form.wakeTime || ''}
                onChange={(e) => handleTimeChange('wakeTime', e.target.value)}
              />
            </div>
            <Input
              label="Total Sleep (hours)"
              type="number"
              step="0.1"
              min="0"
              max="24"
              value={form.sleepHours ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, sleepHours: e.target.value }))}
            />
            <div className="space-y-1.5">
              <span className="text-[12px] font-semibold text-ink-secondary">Sleep Quality (1–5)</span>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, sleepQuality: q }))}
                    className={`num h-9 rounded-xl text-[13px] font-bold border transition-colors ${
                      Number(form.sleepQuality) === q
                        ? 'bg-accent text-white border-accent'
                        : 'bg-subtle border-line text-ink-secondary'
                    }`}
                  >
                    {q}★
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {mode === 'weight' && (
          <Input
            label="Body Weight (kg)"
            type="number"
            step="0.1"
            min="20"
            max="250"
            placeholder="e.g. 72.4"
            value={form.weight ?? ''}
            onChange={(e) => setForm((p) => ({ ...p, weight: e.target.value }))}
          />
        )}

        {mode === 'goals' && (
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Water Goal (ml)"
              type="number"
              step="250"
              value={form.waterGoalMl ?? 3000}
              onChange={(e) => setForm((p) => ({ ...p, waterGoalMl: e.target.value }))}
            />
            <Input
              label="Sleep Goal (hrs)"
              type="number"
              step="0.5"
              value={form.sleepGoalHours ?? 7.5}
              onChange={(e) => setForm((p) => ({ ...p, sleepGoalHours: e.target.value }))}
            />
            <Input
              label="Daily Steps Goal"
              type="number"
              step="500"
              value={form.dailyStepGoal ?? 10000}
              onChange={(e) => setForm((p) => ({ ...p, dailyStepGoal: e.target.value }))}
            />
            <Input
              label="Workout Goal (min)"
              type="number"
              step="5"
              value={form.workoutGoalMin ?? 45}
              onChange={(e) => setForm((p) => ({ ...p, workoutGoalMin: e.target.value }))}
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save</Button>
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default HealthGoalsModal;
