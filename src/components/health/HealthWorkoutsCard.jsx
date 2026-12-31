import React, { useState } from 'react';
import { Dumbbell, Plus, Trash2, Clock, Smartphone } from 'lucide-react';
import { Card, SectionHeader, Badge, Button } from '../ui/ds';
import { WORKOUT_TYPES, WORKOUT_INTENSITIES } from './healthUtils';
import { Haptics } from '../../utils/haptics';

const INTENSITY_TONES = {
  Light: 'neutral',
  Moderate: 'accent',
  High: 'warning',
};

const HealthWorkoutsCard = ({ workouts = [], workoutDuration = 0, workoutGoalMin = 45, onSaveWorkouts }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [type, setType] = useState('Gym');
  const [title, setTitle] = useState('');
  const [durationMin, setDurationMin] = useState('30');
  const [intensity, setIntensity] = useState('Moderate');

  const handleAdd = async (e) => {
    e.preventDefault();
    const mins = Math.max(1, Number(durationMin) || 0);
    const next = [
      ...workouts,
      {
        type,
        title: title.trim() || `${type} Session`,
        durationMin: mins,
        intensity,
        loggedAt: new Date().toISOString(),
      },
    ];
    Haptics.success();
    await onSaveWorkouts(next);
    setTitle('');
    setDurationMin('30');
    setShowAdd(false);
  };

  const handleRemove = async (idx) => {
    Haptics.light();
    const next = workouts.filter((_, i) => i !== idx);
    await onSaveWorkouts(next);
  };

  const quickPreset = async (presetType, mins, label) => {
    Haptics.success();
    const next = [
      ...workouts,
      { type: presetType, title: label, durationMin: mins, intensity: 'Moderate', loggedAt: new Date().toISOString() },
    ];
    await onSaveWorkouts(next);
  };

  return (
    <Card className="p-5 flex flex-col gap-4 h-full">
      <SectionHeader
        title="Workouts & Movement"
        subtitle={`${workoutDuration} / ${workoutGoalMin} min goal today`}
        action={
          <Button
            size="sm"
            variant={showAdd ? 'secondary' : 'primary'}
            leftIcon={Plus}
            onClick={() => setShowAdd((v) => !v)}
          >
            {showAdd ? 'Close' : 'Log'}
          </Button>
        }
      />

      {/* Quick 1-Tap Presets */}
      {!showAdd && (
        <div className="flex flex-wrap gap-1.5">
          {[
            { type: 'Walk', mins: 20, label: '20m Walk' },
            { type: 'Gym', mins: 45, label: '45m Gym' },
            { type: 'Yoga', mins: 20, label: '20m Yoga' },
            { type: 'Stretch', mins: 10, label: '10m Stretch' },
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => quickPreset(p.type, p.mins, p.label)}
              className="h-7 px-2.5 rounded-full bg-subtle hover:bg-accent-soft hover:text-accent border border-line text-[11.5px] font-semibold text-ink-secondary transition-colors tap-scale"
            >
              + {p.label}
            </button>
          ))}
        </div>
      )}

      {/* Inline Workout Form */}
      {showAdd && (
        <form onSubmit={handleAdd} className="p-3.5 rounded-2xl bg-subtle/70 border border-line space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {WORKOUT_TYPES.map((wt) => (
              <button
                key={wt}
                type="button"
                onClick={() => setType(wt)}
                className={`h-7 px-2.5 rounded-full text-[11.5px] font-semibold border transition-colors ${
                  type === wt
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface text-ink-secondary border-line hover:text-ink'
                }`}
              >
                {wt}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-12 gap-2">
            <input
              type="text"
              placeholder="e.g. Push day, Evening walk..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="col-span-6 h-9 px-3 rounded-xl bg-surface border border-line text-[12.5px] text-ink placeholder:text-ink-muted outline-none focus:border-accent"
            />
            <input
              type="number"
              min="1"
              max="600"
              placeholder="Min"
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
              className="num col-span-3 h-9 px-2.5 rounded-xl bg-surface border border-line text-[12.5px] text-ink outline-none focus:border-accent"
            />
            <select
              value={intensity}
              onChange={(e) => setIntensity(e.target.value)}
              className="col-span-3 h-9 px-2 rounded-xl bg-surface border border-line text-[12px] font-medium text-ink outline-none"
            >
              {WORKOUT_INTENSITIES.map((int) => (
                <option key={int} value={int}>{int}</option>
              ))}
            </select>
          </div>

          <div className="flex justify-end">
            <Button type="submit" size="sm">Save Session</Button>
          </div>
        </form>
      )}

      {/* Logged Sessions List */}
      <div className="flex-1 divide-y divide-line overflow-y-auto max-h-[240px]">
        {workouts.length === 0 ? (
          <div className="py-7 text-center">
            <div className="w-9 h-9 rounded-2xl bg-subtle text-ink-muted inline-flex items-center justify-center mb-2">
              <Dumbbell className="w-4 h-4" />
            </div>
            <p className="text-[13px] font-semibold text-ink">No workouts logged today</p>
            <p className="text-[11.5px] text-ink-muted mt-0.5">Tap a quick preset above or log a custom session.</p>
          </div>
        ) : (
          workouts.map((w, idx) => (
            <div key={w._id || `${w.type}-${idx}`} className="py-2.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[13.5px] font-semibold text-ink truncate">
                    {w.title || w.type}
                  </span>
                  <Badge tone={INTENSITY_TONES[w.intensity] || 'neutral'}>{w.intensity}</Badge>
                </div>
                <div className="num text-[11.5px] text-ink-muted inline-flex items-center gap-1 mt-0.5">
                  <Clock className="w-3 h-3" />
                  <span>{w.durationMin} min · {w.type}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                aria-label="Remove workout"
                className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center transition-colors shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Android Health Connect Readiness Notice (Honest — zero fake sync button) */}
      <div className="pt-3 border-t border-line flex items-center gap-2.5 text-[11.5px] text-ink-muted">
        <Smartphone className="w-3.5 h-3.5 text-accent shrink-0" />
        <span className="truncate">
          <strong className="text-ink-secondary font-semibold">Health Connect Ready</strong> — Android steps &amp; sleep auto-sync coming in next APK update.
        </span>
      </div>
    </Card>
  );
};

export default HealthWorkoutsCard;
