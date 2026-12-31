import React, { useState, useMemo } from 'react';
import {
  Plus, Target, Clock, Mountain, CheckCircle2, ChevronRight,
  Check, Pencil, Trash2, Calendar
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import { formatDate } from '../../utils/helpers';
import { Card, Button, EmptyState } from '../ui/ds';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import GoalCard from '../goals/GoalCard';
import GoalForm from '../goals/GoalForm';

const GOAL_RETENTION_MS = 24 * 60 * 60 * 1000;

const isGoalExpired = (goal) => {
  if (!goal?.isCompleted) return false;
  const doneAt = goal.completedAt || goal.updatedAt;
  if (!doneAt) return false;
  const ts = new Date(doneAt).getTime();
  return !Number.isNaN(ts) && Date.now() - ts >= GOAL_RETENTION_MS;
};

const GoalsTab = ({ goals = [], setGoals, tasks = [], formOpenProp, setFormOpenProp }) => {
  const toast = useToast();
  const [filter, setFilter] = useState('all'); // 'all' | 'short' | 'long' | 'completed'
  const [localShowForm, setLocalShowForm] = useState(false);
  const [editGoal, setEditGoal] = useState(null);
  const [sheetGoal, setSheetGoal] = useState(null);

  const showForm = formOpenProp !== undefined ? formOpenProp : localShowForm;
  const setShowForm = (val) => {
    if (setFormOpenProp) setFormOpenProp(val);
    else setLocalShowForm(val);
  };

  const visibleGoals = useMemo(
    () => goals.filter((g) => !isGoalExpired(g)),
    [goals]
  );

  const counts = useMemo(() => ({
    all: visibleGoals.filter((g) => !g.isCompleted).length,
    short: visibleGoals.filter((g) => !g.isCompleted && g.type === 'Short Term').length,
    long: visibleGoals.filter((g) => !g.isCompleted && g.type === 'Long Term').length,
    completed: visibleGoals.filter((g) => g.isCompleted).length,
  }), [visibleGoals]);

  const filteredGoals = useMemo(() => {
    return visibleGoals
      .filter((g) => {
        if (filter === 'completed') return g.isCompleted;
        if (filter === 'short') return !g.isCompleted && g.type === 'Short Term';
        if (filter === 'long') return !g.isCompleted && g.type === 'Long Term';
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.isCompleted) !== Boolean(b.isCompleted)) return a.isCompleted ? 1 : -1;
        return new Date(a.deadline) - new Date(b.deadline);
      });
  }, [visibleGoals, filter]);

  const handleSubmit = async (goalData) => {
    try {
      if (editGoal) {
        const res = await API.put(`/goals/${editGoal._id}`, goalData);
        setGoals((prev) => prev.map((g) => (g._id === editGoal._id ? res.data : g)));
        toast.success('Goal updated.');
      } else {
        const res = await API.post('/goals', goalData);
        setGoals((prev) => [...prev, res.data]);
        toast.success('New goal created!');
      }
      setShowForm(false);
      setEditGoal(null);
    } catch {
      toast.error('Failed to save goal.');
    }
  };

  const handleToggle = async (id) => {
    const target = goals.find((g) => g._id === id);
    if (!target) return;
    const nextState = !target.isCompleted;
    const nextCompletedAt = nextState ? new Date().toISOString() : null;
    setGoals((prev) =>
      prev.map((g) =>
        g._id === id ? { ...g, isCompleted: nextState, completedAt: nextCompletedAt } : g
      )
    );
    if (nextState) Haptics.success();
    try {
      const res = await API.put(`/goals/${id}/toggle`);
      if (res?.data?._id) {
        setGoals((prev) => prev.map((g) => (g._id === id ? res.data : g)));
      }
      if (nextState) toast.success('Goal completed! Auto-removes in 24 hours.');
    } catch {
      setGoals((prev) =>
        prev.map((g) =>
          g._id === id ? { ...g, isCompleted: !nextState, completedAt: target.completedAt || null } : g
        )
      );
      toast.error('Failed to toggle goal.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this goal? Linked tasks will stay intact.')) return;
    try {
      await API.delete(`/goals/${id}`);
      setGoals((prev) => prev.filter((g) => g._id !== id));
      toast.success('Goal deleted.');
    } catch {
      toast.error('Failed to delete goal.');
    }
  };

  const getLinkedStats = (goalId) => {
    const linked = tasks.filter((t) => String(t.linkedGoal?._id || t.linkedGoal) === String(goalId));
    if (linked.length === 0) return null;
    const done = linked.filter((t) => t.isCompleted).length;
    return { done, total: linked.length, pct: Math.round((done / linked.length) * 100) };
  };

  return (
    <div className="space-y-4">
      {/* MOBILE FLUTTER GOALS SCREEN (< 768px) */}
      <div className="md:hidden space-y-4">
        {/* Header + Circular + Button */}
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[22px] font-extrabold tracking-[-0.025em] text-[#1A2138] dark:text-white">
            Goals
          </h2>
          <button
            type="button"
            onClick={() => { Haptics.light(); setEditGoal(null); setShowForm(true); }}
            aria-label="Add new goal"
            className="w-10 h-10 rounded-full bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] shadow-[0_6px_18px_-8px_rgba(26,33,56,0.12)] inline-flex items-center justify-center text-[#1A2138] dark:text-white tap-scale"
          >
            <Plus className="w-5 h-5" strokeWidth={2.4} />
          </button>
        </div>

        {/* Signature Deep Midnight Navy Hero Banner */}
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#1A2138] via-[#222B4A] to-[#2C3665] p-5 text-white shadow-[0_14px_34px_-10px_rgba(26,33,56,0.42)]">
          <div className="pointer-events-none absolute -top-10 -right-8 w-36 h-36 rounded-full bg-[#5B67F1]/35 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 left-8 w-28 h-28 rounded-full bg-violet-400/20 blur-xl" />
          <div className="relative z-10 space-y-1.5">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#98A0FB]">
              Personal Milestones
            </span>
            <h3 className="text-[21px] font-extrabold tracking-[-0.025em] leading-tight">
              Build a Better You
            </h3>
            <p className="num text-[12.5px] text-white/75 leading-snug max-w-[260px]">
              {counts.all} active · {counts.completed} completed · Keep stacking small wins.
            </p>
          </div>
        </div>

        {/* My Goals Cards */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h4 className="text-[15px] font-bold text-[#1A2138] dark:text-white">My Goals</h4>
            <span className="num text-[12px] font-semibold text-[#8E95A9]">{filteredGoals.length} items</span>
          </div>

          {filteredGoals.length === 0 ? (
            <div className="rounded-[22px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-7 text-center">
              <Target className="w-8 h-8 text-[#5B67F1] mx-auto mb-2 opacity-75" />
              <div className="text-[14px] font-bold text-[#1A2138] dark:text-white">No goals yet</div>
              <p className="text-[12px] text-[#8E95A9] mt-0.5">Tap + to add your first milestone.</p>
            </div>
          ) : (
            filteredGoals.map((goal) => {
              const linked = getLinkedStats(goal._id);
              const done = Boolean(goal.isCompleted);
              const pct = done ? 100 : (linked ? linked.pct : 0);
              const isLong = goal.type === 'Long Term';
              const iconBox = done
                ? 'bg-[#ECFDF5] text-[#10B981] dark:bg-emerald-500/18 dark:text-emerald-300'
                : isLong
                ? 'bg-[#EEF2FF] text-[#5B67F1] dark:bg-[#5B67F1]/20 dark:text-[#98A0FB]'
                : 'bg-[#FFF7ED] text-[#F59E0B] dark:bg-amber-500/18 dark:text-amber-300';
              const barColor = done ? 'bg-[#10B981]' : isLong ? 'bg-[#5B67F1]' : 'bg-[#F59E0B]';
              const IconComp = done ? CheckCircle2 : isLong ? Target : Clock;

              return (
                <button
                  key={`mg-${goal._id}`}
                  type="button"
                  onClick={() => { Haptics.light(); setSheetGoal(goal); }}
                  className="w-full rounded-[20px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-4 shadow-[0_10px_28px_-8px_rgba(26,33,56,0.07)] flex items-center gap-3.5 text-left tap-scale"
                >
                  <span className={`w-11 h-11 rounded-2xl inline-flex items-center justify-center shrink-0 ${iconBox}`}>
                    <IconComp className="w-5 h-5" strokeWidth={2.2} />
                  </span>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[14.5px] font-bold truncate ${done ? 'line-through text-[#8E95A9]' : 'text-[#1A2138] dark:text-white'}`}>
                        {goal.title}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#8E95A9] num">
                      <span>{linked ? `${linked.done}/${linked.total} completed` : (done ? 'Completed' : `Due ${formatDate(goal.deadline)}`)}</span>
                      <span className="font-bold text-[#1A2138] dark:text-white">{pct}%</span>
                    </div>
                    <div className="w-full h-[6px] rounded-full bg-[#EEF0F6] dark:bg-[#28324E] overflow-hidden">
                      <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-[#8E95A9] shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Goal Details & Quick Actions Sheet */}
      <ModalBottomSheet
        isOpen={Boolean(sheetGoal)}
        onClose={() => setSheetGoal(null)}
        title={sheetGoal?.title || 'Goal'}
        subtitle={sheetGoal ? `${sheetGoal.type || 'Short Term'} · Due ${formatDate(sheetGoal.deadline)}` : ''}
      >
        {sheetGoal && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => { handleToggle(sheetGoal._id); setSheetGoal(null); }}
              className="w-full h-12 rounded-2xl bg-[#5B67F1] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 tap-scale"
            >
              <Check className="w-4 h-4" strokeWidth={2.8} />
              <span>{sheetGoal.isCompleted ? 'Mark Incomplete' : 'Mark Completed'}</span>
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => { setEditGoal(sheetGoal); setSheetGoal(null); setShowForm(true); }}
                className="h-11 rounded-2xl bg-[#F5F6FA] dark:bg-[#0F1423] border border-[#EEF0F6] dark:border-[#28324E] text-[13.5px] font-semibold text-ink inline-flex items-center justify-center gap-1.5 tap-scale"
              >
                <Pencil className="w-4 h-4 text-[#5B67F1]" /> Edit
              </button>
              <button
                type="button"
                onClick={() => { const id = sheetGoal._id; setSheetGoal(null); handleDelete(id); }}
                className="h-11 rounded-2xl bg-[#FEF2F2] dark:bg-rose-500/18 text-rose-500 text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 tap-scale"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          </div>
        )}
      </ModalBottomSheet>

      {/* Toolbar (md+ preserved) */}
      <div className="hidden md:flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'All Goals', icon: Target, count: counts.all },
            { id: 'short', label: 'Short Term', icon: Clock, count: counts.short },
            { id: 'long', label: 'Long Term', icon: Mountain, count: counts.long },
            { id: 'completed', label: 'Completed', icon: CheckCircle2, count: counts.completed },
          ].map((chip) => {
            const Icon = chip.icon;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={`num min-h-[38px] lg:min-h-0 lg:h-8 px-3.5 lg:px-3 rounded-full text-[12.5px] lg:text-[12px] font-semibold lg:font-medium whitespace-nowrap border inline-flex items-center gap-1.5 transition-colors active:scale-95 ${
                  filter === chip.id
                    ? 'bg-ink text-surface border-ink'
                    : 'bg-surface text-ink-secondary border-line hover:text-ink hover:border-accent/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{chip.label}</span>
                <span
                  className={`num text-[10px] font-semibold px-1.5 py-0.5 rounded-full leading-none ${
                    filter === chip.id ? 'bg-surface/20 text-surface' : 'bg-subtle text-ink-muted'
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        <p className="hidden lg:block text-[12px] text-ink-muted">
          Completed goals auto-remove after 24 hours
        </p>
      </div>

      {/* Spacious Editorial Goals Board (md+ preserved) */}
      {filteredGoals.length > 0 ? (
        <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {filteredGoals.map((goal) => (
            <GoalCard
              key={goal._id}
              goal={goal}
              linkedStats={getLinkedStats(goal._id)}
              handleToggle={handleToggle}
              handleEdit={(g) => { setEditGoal(g); setShowForm(true); }}
              handleDelete={handleDelete}
            />
          ))}
        </div>
      ) : (
        <Card className="hidden md:block">
          <EmptyState
            icon={Target}
            title="No goals in this view"
            description="Create a short-term milestone or long-term vision and link daily tasks to track progress."
            action={
              <Button leftIcon={Plus} onClick={() => { setEditGoal(null); setShowForm(true); }}>
                New Goal
              </Button>
            }
          />
        </Card>
      )}

      {showForm && (
        <GoalForm
          onClose={() => { setShowForm(false); setEditGoal(null); }}
          onSubmit={handleSubmit}
          initialData={editGoal}
        />
      )}
    </div>
  );
};

export default GoalsTab;
