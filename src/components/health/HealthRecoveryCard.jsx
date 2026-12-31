import React, { useState } from 'react';
import { Check, Plus, Trash2, Pill, Coffee, Sparkles } from 'lucide-react';
import { Card, SectionHeader, Button } from '../ui/ds';
import { MOOD_OPTIONS } from './healthUtils';
import { Haptics } from '../../utils/haptics';

const ScaleRow = ({ label, value, onChange, tone = 'accent' }) => (
  <div className="flex items-center justify-between gap-3">
    <span className="text-[12.5px] font-semibold text-ink-secondary">{label}</span>
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = value === n;
        const activeCls =
          tone === 'negative'
            ? 'bg-negative text-white border-negative'
            : tone === 'positive'
            ? 'bg-positive text-white border-positive'
            : 'bg-accent text-white border-accent';
        return (
          <button
            key={n}
            type="button"
            onClick={() => { Haptics.selection(); onChange(active ? 0 : n); }}
            className={`num w-7 h-7 rounded-lg text-[11.5px] font-bold border transition-all ${
              active ? activeCls : 'bg-subtle border-line text-ink-muted hover:text-ink'
            }`}
          >
            {n}
          </button>
        );
      })}
    </div>
  </div>
);

const HealthRecoveryCard = ({ todayData = {}, onUpdate }) => {
  const supplements = Array.isArray(todayData.supplements) ? todayData.supplements : [];
  const [suppName, setSuppName] = useState('');
  const [suppTime, setSuppTime] = useState('');
  const [noteDraft, setNoteDraft] = useState(todayData.notes || '');

  const handleAddSupp = async (e) => {
    e.preventDefault();
    if (!suppName.trim()) return;
    Haptics.success();
    const next = [...supplements, { name: suppName.trim(), time: suppTime.trim(), taken: false }];
    await onUpdate({ supplements: next });
    setSuppName('');
    setSuppTime('');
  };

  const toggleSupp = async (idx) => {
    Haptics.selection();
    const next = supplements.map((s, i) => (i === idx ? { ...s, taken: !s.taken } : s));
    await onUpdate({ supplements: next });
  };

  const removeSupp = async (idx) => {
    Haptics.light();
    const next = supplements.filter((_, i) => i !== idx);
    await onUpdate({ supplements: next });
  };

  const takenCount = supplements.filter((s) => s.taken).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* Left: Mood, Energy, Stress & Desk Breaks */}
      <Card className="lg:col-span-6 p-5 flex flex-col justify-between gap-4">
        <SectionHeader
          title="Mood, Energy & Desk Recovery"
          subtitle="Track afternoon fatigue, stress & stretch breaks"
          action={
            <button
              type="button"
              onClick={() => {
                Haptics.light();
                onUpdate({ deskBreaks: (Number(todayData.deskBreaks) || 0) + 1 });
              }}
              className="num inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-accent-soft text-accent text-[12px] font-semibold tap-scale"
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>+1 Break ({todayData.deskBreaks || 0})</span>
            </button>
          }
        />

        {/* Mood Selector */}
        <div className="grid grid-cols-5 gap-1.5">
          {MOOD_OPTIONS.map((m) => {
            const active = todayData.mood === m.value;
            return (
              <button
                key={m.value}
                type="button"
                onClick={() => { Haptics.selection(); onUpdate({ mood: active ? 0 : m.value }); }}
                className={`py-2 px-1 rounded-xl border flex flex-col items-center gap-0.5 transition-all tap-scale ${
                  active
                    ? 'bg-accent-soft border-accent text-accent'
                    : 'bg-subtle/60 border-line text-ink-secondary hover:bg-subtle'
                }`}
              >
                <span className="text-[18px] leading-none">{m.emoji}</span>
                <span className="text-[10.5px] font-semibold mt-0.5">{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5 pt-1">
          <ScaleRow
            label="Energy Level"
            value={Number(todayData.energyLevel) || 0}
            tone="positive"
            onChange={(val) => onUpdate({ energyLevel: val })}
          />
          <ScaleRow
            label="Stress Level"
            value={Number(todayData.stressLevel) || 0}
            tone="negative"
            onChange={(val) => onUpdate({ stressLevel: val })}
          />
        </div>

        <div className="pt-2 border-t border-line flex items-center gap-2">
          <input
            type="text"
            placeholder="Quick note (e.g. headache, great sleep, neck pain...)"
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            onBlur={() => {
              if (noteDraft !== (todayData.notes || '')) {
                onUpdate({ notes: noteDraft });
              }
            }}
            className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-subtle/70 border border-line text-[12.5px] text-ink placeholder:text-ink-muted outline-none focus:border-accent"
          />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onUpdate({ notes: noteDraft })}
            disabled={noteDraft === (todayData.notes || '')}
          >
            Save
          </Button>
        </div>
      </Card>

      {/* Right: Supplements / Medicine Daily Checklist */}
      <Card className="lg:col-span-6 p-5 flex flex-col gap-3.5">
        <SectionHeader
          title="Supplements & Medicine"
          subtitle={supplements.length > 0 ? `${takenCount}/${supplements.length} taken today · auto-carries daily` : 'Add vitamins, protein or medicines once'}
          action={
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-subtle text-[11px] font-semibold text-ink-muted">
              <Sparkles className="w-3 h-3 text-accent" />
              Nutrition checker soon
            </span>
          }
        />

        <div className="flex-1 divide-y divide-line overflow-y-auto max-h-[168px]">
          {supplements.length === 0 ? (
            <div className="py-5 text-center text-[12.5px] text-ink-muted">
              <Pill className="w-5 h-5 mx-auto mb-1.5 opacity-55" />
              Add Vitamin D, Magnesium, Creatine, or daily medicine below.
            </div>
          ) : (
            supplements.map((item, idx) => (
              <div key={item._id || `${item.name}-${idx}`} className="py-2 flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => toggleSupp(idx)}
                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 inline-flex items-center justify-center shrink-0 transition-all ${
                      item.taken ? 'bg-positive border-positive text-white' : 'border-line bg-surface'
                    }`}
                  >
                    {item.taken && <Check className="w-3 h-3" strokeWidth={3} />}
                  </span>
                  <span className={`text-[13px] font-semibold truncate ${item.taken ? 'line-through text-ink-muted' : 'text-ink'}`}>
                    {item.name}
                  </span>
                  {item.time && (
                    <span className="num text-[11px] font-medium text-ink-muted shrink-0">
                      {item.time}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => removeSupp(idx)}
                  aria-label="Delete supplement"
                  className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleAddSupp} className="pt-2 border-t border-line flex items-center gap-2">
          <input
            type="text"
            placeholder="Name (e.g. Vitamin D3)"
            value={suppName}
            onChange={(e) => setSuppName(e.target.value)}
            className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-subtle/70 border border-line text-[12.5px] text-ink placeholder:text-ink-muted outline-none focus:border-accent"
          />
          <input
            type="text"
            placeholder="9:00 AM"
            value={suppTime}
            onChange={(e) => setSuppTime(e.target.value)}
            className="num w-24 h-9 px-2.5 rounded-xl bg-subtle/70 border border-line text-[12px] text-ink placeholder:text-ink-muted outline-none focus:border-accent"
          />
          <Button type="submit" size="sm" leftIcon={Plus} disabled={!suppName.trim()}>
            Add
          </Button>
        </form>
      </Card>
    </div>
  );
};

export default HealthRecoveryCard;
