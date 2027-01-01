import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Calendar, Target, Flag, Rocket, Sparkles, Loader2, Check } from 'lucide-react';
import { ResponsiveModal, Button } from '../ui/ds';
import { Haptics } from '../../utils/haptics';
import { LIFE_AREAS } from './lifeDevConstants';

const HORIZON_OPTIONS = [
  {
    id: 'Short Term',
    label: 'Short Term',
    hint: 'Days to months',
    icon: Flag,
  },
  {
    id: 'Long Term',
    label: 'Long Term',
    hint: 'Quarters to years',
    icon: Rocket,
  },
  {
    id: 'Life Development',
    label: 'Life Dev',
    hint: 'Ongoing growth',
    icon: Sparkles,
  },
];

const getLocalToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const addDaysLocal = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const QUICK_HORIZONS = [
  { label: '+30d', days: 30, type: 'Short Term' },
  { label: '+90d', days: 90, type: 'Short Term' },
  { label: '+6m', days: 180, type: 'Long Term' },
  { label: '+1y', days: 365, type: 'Long Term' },
];

const GoalForm = ({ onClose, onSubmit, initialData }) => {
  const [formData, setFormData] = useState({
    title: '',
    type: 'Long Term',
    lifeArea: 'General',
    notes: '',
    deadline: '',
  });
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const titleInputRef = useRef(null);

  const isEditing = Boolean(initialData);
  const todayStr = useMemo(getLocalToday, []);

  useEffect(() => {
    if (initialData) {
      setFormData({
        title: initialData.title || '',
        type: initialData.type || 'Long Term',
        lifeArea: initialData.lifeArea || 'General',
        notes: initialData.notes || '',
        deadline: initialData.deadline ? String(initialData.deadline).split('T')[0] : '',
      });
    } else {
      setFormData({ title: '', type: 'Long Term', lifeArea: 'General', notes: '', deadline: '' });
    }
    setTouched(false);
    setError('');
  }, [initialData]);

  useEffect(() => {
    const id = requestAnimationFrame(() => titleInputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, []);

  const daysRemaining = useMemo(() => {
    if (!formData.deadline) return null;
    const target = new Date(`${formData.deadline}T00:00:00`);
    const base = new Date(`${todayStr}T00:00:00`);
    if (Number.isNaN(target.getTime())) return null;
    return Math.round((target.getTime() - base.getTime()) / (1000 * 60 * 60 * 24));
  }, [formData.deadline, todayStr]);

  const isLifeDev = formData.type === 'Life Development';
  const titleInvalid = touched && !formData.title.trim();
  const deadlineInvalid = touched && !isLifeDev && !formData.deadline;

  const handleApplyPreset = (preset) => {
    Haptics.selection?.();
    setFormData((prev) => ({
      ...prev,
      deadline: addDaysLocal(preset.days),
      type: preset.type,
    }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    setError('');

    const cleanTitle = formData.title.trim();
    if (!cleanTitle || (!isLifeDev && !formData.deadline)) {
      setError(!cleanTitle ? 'Enter a clear goal title.' : 'Choose a target deadline.');
      Haptics.error?.();
      return;
    }

    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSubmitting(true);

    try {
      await onSubmit({
        ...formData,
        title: cleanTitle,
        deadline: formData.deadline || null,
      });
      Haptics.success?.();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save goal. Please try again.');
      Haptics.error?.();
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen
      onClose={onClose}
      size="lg"
      title={isEditing ? 'Refine Goal' : 'New Goal'}
      subtitle="Define what success looks like and set a realistic target date."
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={submitting}
            className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0 rounded-2xl lg:rounded-xl"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="lifeos-goal-form"
            loading={submitting}
            disabled={submitting}
            leftIcon={!submitting ? Check : undefined}
            className="flex-1 lg:flex-none min-h-[44px] lg:min-h-0 rounded-2xl lg:rounded-xl font-semibold min-w-[140px] shadow-[0_6px_16px_rgba(37,99,235,0.22)]"
          >
            {submitting ? 'Saving...' : isEditing ? 'Update Goal' : 'Launch Goal'}
          </Button>
        </div>
      }
    >
      <form
        id="lifeos-goal-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* LEFT: Goal Title & Horizon */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="goal-title-input"
                  className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary"
                >
                  Goal Title
                </label>
                <span className="num text-[11px] font-medium text-ink-muted">
                  {formData.title.length}/80
                </span>
              </div>
              <div
                className={`flex items-center gap-2.5 bg-surface border rounded-xl h-11 px-3.5 transition-all duration-150 ${
                  titleInvalid
                    ? 'border-negative ring-2 ring-negative/15'
                    : 'border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15'
                }`}
              >
                <Target
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    titleInvalid ? 'text-negative' : 'text-accent'
                  }`}
                  aria-hidden="true"
                />
                <input
                  ref={titleInputRef}
                  id="goal-title-input"
                  type="text"
                  maxLength={80}
                  required
                  autoComplete="off"
                  value={formData.title}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, title: e.target.value }));
                    if (error) setError('');
                  }}
                  placeholder="e.g. Save ₹10 Lakhs or ship v2.0"
                  className="w-full bg-transparent text-[14px] font-medium text-ink outline-none placeholder:text-ink-muted"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                Horizon
              </span>
              <div role="radiogroup" aria-label="Goal horizon" className="grid grid-cols-3 gap-2">
                {HORIZON_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const selected = formData.type === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        Haptics.selection?.();
                        setFormData((prev) => ({ ...prev, type: option.id }));
                      }}
                      className={`flex items-start gap-2.5 p-3 rounded-2xl border text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        selected
                          ? 'bg-accent-soft border-accent/45 text-accent shadow-xs'
                          : 'bg-subtle border-line text-ink-secondary hover:border-accent/30 hover:text-ink'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? 'bg-accent text-white shadow-[0_4px_10px_rgba(37,99,235,0.28)]'
                            : 'bg-surface border border-line text-ink-muted'
                        }`}
                      >
                        <Icon className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-[13px] font-semibold leading-tight ${selected ? 'text-accent' : 'text-ink'}`}>
                          {option.label}
                        </span>
                        <span className={`block text-[11px] leading-tight mt-0.5 truncate ${selected ? 'text-accent/80' : 'text-ink-muted'}`}>
                          {option.hint}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: Target Deadline & Quick Presets */}
          <div className="space-y-4 lg:pl-6 lg:border-l lg:border-line">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="goal-deadline-input"
                  className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary"
                >
                  {isLifeDev ? 'Target Date (Optional)' : 'Target Deadline'}
                </label>
                {daysRemaining !== null ? (
                  <span
                    className={`num text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      daysRemaining < 0
                        ? 'bg-negative-soft text-negative'
                        : daysRemaining <= 14
                        ? 'bg-warning-soft text-warning'
                        : 'bg-positive-soft text-positive'
                    }`}
                  >
                    {daysRemaining < 0
                      ? `${Math.abs(daysRemaining)}d past`
                      : daysRemaining === 0
                      ? 'Due today'
                      : `${daysRemaining}d left`}
                  </span>
                ) : isLifeDev ? (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-accent">
                    Ongoing
                  </span>
                ) : null}
              </div>

              <div
                className={`flex items-center gap-2.5 bg-surface border rounded-xl h-11 px-3.5 transition-all duration-150 ${
                  deadlineInvalid
                    ? 'border-negative ring-2 ring-negative/15'
                    : 'border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15'
                }`}
              >
                <Calendar
                  className={`w-4 h-4 shrink-0 ${deadlineInvalid ? 'text-negative' : 'text-ink-muted'}`}
                  aria-hidden="true"
                />
                <input
                  id="goal-deadline-input"
                  type="date"
                  required={!isLifeDev}
                  value={formData.deadline}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, deadline: e.target.value }));
                    if (error) setError('');
                  }}
                  className="num w-full bg-transparent text-[14px] font-medium text-ink outline-none cursor-pointer"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {QUICK_HORIZONS.map((preset) => {
                  const targetDate = addDaysLocal(preset.days);
                  const active = formData.deadline === targetDate;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className={`num px-3 py-1 rounded-full text-[11.5px] font-semibold border transition-all duration-150 active:scale-95 ${
                        active
                          ? 'bg-accent text-white border-accent shadow-xs'
                          : 'bg-subtle text-ink-secondary border-line hover:border-accent/40 hover:text-accent'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {isLifeDev && (
              <div className="space-y-3 pt-1">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    Life Area
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {LIFE_AREAS.map((area) => {
                      const AreaIcon = area.icon;
                      const active = formData.lifeArea === area.id;
                      return (
                        <button
                          key={area.id}
                          type="button"
                          onClick={() => {
                            Haptics.selection?.();
                            setFormData((prev) => ({ ...prev, lifeArea: area.id }));
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-semibold border transition-all ${
                            active
                              ? 'bg-accent text-white border-accent shadow-xs'
                              : 'bg-subtle text-ink-secondary border-line hover:border-accent/40'
                          }`}
                        >
                          <AreaIcon className="w-3 h-3" />
                          <span>{area.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="goal-notes-input"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-ink-secondary"
                  >
                    Daily Focus / Why This Matters
                  </label>
                  <input
                    id="goal-notes-input"
                    type="text"
                    maxLength={240}
                    placeholder="e.g. 10 min practice daily, stay consistent"
                    value={formData.notes}
                    onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
                    className="w-full h-10 px-3.5 rounded-xl bg-surface border border-line text-[13px] text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 placeholder:text-ink-muted"
                  />
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-subtle/70 border border-line space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                Tip
              </div>
              <p className="text-[12px] text-ink-secondary leading-relaxed">
                {isLifeDev
                  ? 'Life Development goals represent ongoing areas you want to improve all year — no deadline required.'
                  : formData.type === 'Short Term'
                  ? 'Short-term goals can be linked directly to daily Tasks to track real progress percentages.'
                  : 'Long-term goals stay pinned as strategic milestones. Completed goals auto-remove after 24 hours.'}
              </p>
            </div>
          </div>
        </div>

        {error && (
          <p
            id="goal-form-error"
            role="alert"
            className="text-[12px] font-medium text-negative bg-negative-soft border border-negative/20 rounded-xl px-3.5 py-2.5 animate-fade-in"
          >
            {error}
          </p>
        )}

        <button type="submit" className="hidden" aria-hidden="true" disabled={submitting}>
          {submitting ? <Loader2 className="w-3 h-3" /> : null}
        </button>
      </form>
    </ResponsiveModal>
  );
};

export default GoalForm;
