import React, { useState, useMemo } from 'react';
import {
  Plus, Target, Clock, Mountain, CheckCircle2, ChevronRight,
  Check, Pencil, Trash2, Sparkles, Loader2,
} from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import { formatDate } from '../../utils/helpers';
import { Card, Button, EmptyState } from '../ui/ds';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import GoalCard from '../goals/GoalCard';
import GoalForm from '../goals/GoalForm';
import { getLifeAreaMeta, LIFE_DEV_STARTERS } from '../goals/lifeDevConstants';

const GOAL_RETENTION_MS = 24 * 60 * 60 * 1000;

const isGoalExpired = (goal) => {
  if (!goal?.isCompleted) return false;
  const doneAt = goal.completedAt || goal.updatedAt;
  if (!doneAt) return false;
  const ts = new Date(doneAt).getTime();
  return !Number.isNaN(ts) && Date.now() - ts >= GOAL_RETENTION_MS;
};

const safeDeadlineLabel = (deadline) => {
  if (!deadline) return 'Ongoing';
  const d = new Date(deadline);
  return Number.isNaN(d.getTime()) ? 'Ongoing' : `Due ${formatDate(deadline)}`;
};

const GoalsTab = ({ goals = [], setGoals, tasks = [], formOpenProp, setFormOpenProp }) => {
  const toast = useToast();
  const [filter, setFilter] = useState('all'); // 'all' | 'short' | 'long' | 'life' | 'completed'
  const [localShowForm, setLocalShowForm] = useState(false);
  const [editGoal, setEditGoal] = useState(null);
  const [sheetGoal, setSheetGoal] = useState(null);
  const [showStarters, setShowStarters] = useState(false);
  const [addingStarter, setAddingStarter] = useState(null);

  const showForm = formOpenProp !== undefined ? formOpenProp : localShowForm;
  const setShowForm = (val) => {
    if (setFormOpenProp) setFormOpenProp(val);
    else setLocalShowForm(val);
  };

  const visibleGoals = useMemo(
    () => goals.filter((g) => !isGoalExpired(g)),
    [goals]
  );

  const milestoneGoals = useMemo(
    () => visibleGoals.filter((g) => g.type !== 'Life Development'),
    [visibleGoals]
  );

  const lifeDevGoals = useMemo(
    () => visibleGoals.filter((g) => g.type === 'Life Development'),
    [visibleGoals]
  );

  const counts = useMemo(() => ({
    all: milestoneGoals.filter((g) => !g.isCompleted).length,
    short: milestoneGoals.filter((g) => !g.isCompleted && g.type === 'Short Term').length,
    long: milestoneGoals.filter((g) => !g.isCompleted && g.type === 'Long Term').length,
    life: lifeDevGoals.filter((g) => !g.isCompleted).length,
    completed: visibleGoals.filter((g) => g.isCompleted).length,
  }), [visibleGoals, milestoneGoals, lifeDevGoals]);

  const filteredMilestones = useMemo(() => {
    if (filter === 'life') return [];
    return milestoneGoals
      .filter((g) => {
        if (filter === 'completed') return g.isCompleted;
        if (filter === 'short') return !g.isCompleted && g.type === 'Short Term';
        if (filter === 'long') return !g.isCompleted && g.type === 'Long Term';
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.isCompleted) !== Boolean(b.isCompleted)) return a.isCompleted ? 1 : -1;
        return new Date(a.deadline || '2999-01-01') - new Date(b.deadline || '2999-01-01');
      });
  }, [milestoneGoals, filter]);

  const filteredLifeDev = useMemo(() => {
    if (filter === 'short' || filter === 'long') return [];
    if (filter === 'completed') return lifeDevGoals.filter((g) => g.isCompleted);
    return [...lifeDevGoals].sort((a, b) => Number(Boolean(a.isCompleted)) - Number(Boolean(b.isCompleted)));
  }, [lifeDevGoals, filter]);

  const availableStarters = useMemo(() => {
    const existing = new Set(lifeDevGoals.map((g) => String(g.title || '').toLowerCase().trim()));
    return LIFE_DEV_STARTERS.filter((s) => !existing.has(s.title.toLowerCase().trim()));
  }, [lifeDevGoals]);

  const handleSubmit = async (goalData) => {
    try {
      if (editGoal && editGoal._id) {
        const res = await API.put(`/goals/${editGoal._id}`, goalData);
        setGoals((prev) => prev.map((g) => (g._id === editGoal._id ? res.data : g)));
        toast.success('Goal updated.');
      } else {
        const res = await API.post('/goals', goalData);
        setGoals((prev) => [...prev, res.data]);
        toast.success(
          goalData.type === 'Life Development' ? 'Added to Life Development!' : 'New goal created!'
        );
      }
      setShowForm(false);
      setEditGoal(null);
    } catch {
      toast.error('Failed to save goal.');
    }
  };

  const handleAddStarter = async (starter) => {
    if (addingStarter) return;
    setAddingStarter(starter.title);
    Haptics.light();
    try {
      const res = await API.post('/goals', {
        title: starter.title,
        type: 'Life Development',
        lifeArea: starter.lifeArea,
        notes: starter.notes,
        deadline: null,
      });
      setGoals((prev) => [...prev, res.data]);
      Haptics.success();
      toast.success(`Added "${starter.lifeArea}" growth pillar!`);
    } catch {
      toast.error('Could not add starter goal.');
    } finally {
      setAddingStarter(null);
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
      if (nextState) toast.success('Completed! Auto-removes in 24 hours.');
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

  const openNewLifeDev = () => {
    setEditGoal({
      title: '',
      type: 'Life Development',
      lifeArea: 'General',
      notes: '',
      deadline: '',
    });
    setShowForm(true);
  };

  const startersExpanded = showStarters || lifeDevGoals.length === 0;

  return (
    <div className="space-y-5">
      {/* MOBILE FLUTTER GOALS SCREEN (< 768px) */}
      <div className="md:hidden space-y-5">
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

        {/* Hero Banner */}
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#1A2138] via-[#222B4A] to-[#2C3665] p-5 text-white shadow-[0_14px_34px_-10px_rgba(26,33,56,0.42)]">
          <div className="pointer-events-none absolute -top-10 -right-8 w-36 h-36 rounded-full bg-[#5B67F1]/35 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 left-8 w-28 h-28 rounded-full bg-violet-400/20 blur-xl" />
          <div className="relative z-10 space-y-1.5">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#98A0FB]">
              2027 Personal Growth
            </span>
            <h3 className="text-[21px] font-extrabold tracking-[-0.025em] leading-tight">
              Build a Better You
            </h3>
            <p className="num text-[12.5px] text-white/75 leading-snug max-w-[280px]">
              {counts.all} milestones · {counts.life} life areas · {counts.completed} completed
            </p>
          </div>
        </div>

        {/* My Milestone Goals */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h4 className="text-[15px] font-bold text-[#1A2138] dark:text-white">My Goals</h4>
            <span className="num text-[12px] font-semibold text-[#8E95A9]">{milestoneGoals.length} items</span>
          </div>

          {milestoneGoals.length === 0 ? (
            <div className="rounded-[22px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-6 text-center">
              <Target className="w-7 h-7 text-[#5B67F1] mx-auto mb-1.5 opacity-75" />
              <div className="text-[14px] font-bold text-[#1A2138] dark:text-white">No milestone goals yet</div>
              <p className="text-[12px] text-[#8E95A9] mt-0.5">Tap + to add a Short or Long Term target.</p>
            </div>
          ) : (
            milestoneGoals.map((goal) => {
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
                    <span className={`block text-[14.5px] font-bold truncate ${done ? 'line-through text-[#8E95A9]' : 'text-[#1A2138] dark:text-white'}`}>
                      {goal.title}
                    </span>
                    <div className="flex items-center justify-between text-[11px] text-[#8E95A9] num">
                      <span>{linked ? `${linked.done}/${linked.total} completed` : (done ? 'Completed' : safeDeadlineLabel(goal.deadline))}</span>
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

        {/* Mobile General Life Development Section */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between px-0.5">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#5B67F1]" />
              <h4 className="text-[15px] font-bold text-[#1A2138] dark:text-white">General Life Development</h4>
            </div>
            <button
              type="button"
              onClick={() => { Haptics.light(); openNewLifeDev(); }}
              className="text-[12px] font-bold text-[#5B67F1] inline-flex items-center gap-0.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>

          {lifeDevGoals.length > 0 && (
            <div className="space-y-2.5">
              {lifeDevGoals.map((goal) => {
                const area = getLifeAreaMeta(goal.lifeArea);
                const AreaIcon = area.icon;
                const done = Boolean(goal.isCompleted);
                const linked = getLinkedStats(goal._id);
                return (
                  <button
                    key={`mld-${goal._id}`}
                    type="button"
                    onClick={() => { Haptics.light(); setSheetGoal(goal); }}
                    className="w-full rounded-[20px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-4 shadow-[0_10px_28px_-8px_rgba(26,33,56,0.06)] flex items-start gap-3 text-left tap-scale"
                  >
                    <span className={`w-10 h-10 rounded-2xl inline-flex items-center justify-center shrink-0 ${area.well}`}>
                      <AreaIcon className="w-[18px] h-[18px]" strokeWidth={2.2} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-1 ${area.badge}`}>
                        {area.label}
                      </span>
                      <div className={`text-[14px] font-bold leading-snug ${done ? 'line-through text-[#8E95A9]' : 'text-[#1A2138] dark:text-white'}`}>
                        {goal.title}
                      </div>
                      {goal.notes && (
                        <p className="text-[11.5px] text-[#8E95A9] mt-0.5 line-clamp-2">{goal.notes}</p>
                      )}
                      {linked && (
                        <div className="mt-2 space-y-1">
                          <div className="flex items-center justify-between text-[10.5px] text-[#8E95A9] num">
                            <span>{linked.done}/{linked.total} tasks done</span>
                            <span className="font-bold text-[#1A2138] dark:text-white">{linked.pct}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-[#EEF0F6] dark:bg-[#28324E] overflow-hidden">
                            <div className={`h-full rounded-full ${area.bar}`} style={{ width: `${linked.pct}%` }} />
                          </div>
                        </div>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#8E95A9] shrink-0 mt-1" />
                  </button>
                );
              })}
            </div>
          )}

          {availableStarters.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11.5px] font-semibold text-[#8E95A9]">
                  1-Tap Growth Ideas
                </span>
                {lifeDevGoals.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowStarters((v) => !v)}
                    className="text-[11.5px] font-semibold text-[#5B67F1]"
                  >
                    {showStarters ? 'Hide' : `Show (${availableStarters.length})`}
                  </button>
                )}
              </div>
              {startersExpanded && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {availableStarters.map((s) => {
                    const area = getLifeAreaMeta(s.lifeArea);
                    const busy = addingStarter === s.title;
                    return (
                      <button
                        key={s.title}
                        type="button"
                        disabled={Boolean(addingStarter)}
                        onClick={() => handleAddStarter(s)}
                        className="shrink-0 w-[210px] p-3 rounded-[18px] bg-white dark:bg-[#1A2138] border border-dashed border-[#CBD5E1] dark:border-[#334155] text-left space-y-1.5 tap-scale disabled:opacity-60"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${area.badge}`}>
                            {area.label}
                          </span>
                          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5B67F1]" /> : <Plus className="w-3.5 h-3.5 text-[#5B67F1]" />}
                        </div>
                        <div className="text-[12.5px] font-bold text-[#1A2138] dark:text-white leading-snug">
                          {s.title}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Goal Details & Quick Actions Sheet */}
      <ModalBottomSheet
        isOpen={Boolean(sheetGoal)}
        onClose={() => setSheetGoal(null)}
        title={sheetGoal?.title || 'Goal'}
        subtitle={sheetGoal ? `${sheetGoal.type === 'Life Development' ? (sheetGoal.lifeArea || 'Life Development') : (sheetGoal.type || 'Short Term')} · ${safeDeadlineLabel(sheetGoal.deadline)}` : ''}
      >
        {sheetGoal && (
          <div className="space-y-3">
            {sheetGoal.notes && (
              <p className="text-[13px] text-ink-secondary bg-subtle p-3 rounded-2xl">
                {sheetGoal.notes}
              </p>
            )}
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

      {/* Desktop Toolbar (md+) */}
      <div className="hidden md:flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'All Goals', icon: Target, count: counts.all + counts.life },
            { id: 'short', label: 'Short Term', icon: Clock, count: counts.short },
            { id: 'long', label: 'Long Term', icon: Mountain, count: counts.long },
            { id: 'life', label: 'Life Growth', icon: Sparkles, count: counts.life },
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

      {/* Desktop Milestone Goals Board (md+) */}
      {filter !== 'life' && (
        filteredMilestones.length > 0 ? (
          <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {filteredMilestones.map((goal) => (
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
        ) : filter !== 'all' ? (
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
        ) : null
      )}

      {/* Desktop General Life Development Section (md+) */}
      {(filter === 'all' || filter === 'life' || (filter === 'completed' && filteredLifeDev.length > 0)) && (
        <Card padding="md" className="hidden md:block space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-accent-soft text-accent inline-flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-[16px] font-bold text-ink leading-tight">
                    General Life Development
                  </h3>
                  <span className="num text-[11px] font-semibold px-2 py-0.5 rounded-full bg-subtle border border-line text-ink-muted">
                    {counts.life} active
                  </span>
                </div>
                <p className="text-[12px] text-ink-muted mt-0.5">
                  Ongoing personal growth areas you need in your life — skills, health, wealth, communication, mindset &amp; bonds.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {availableStarters.length > 0 && lifeDevGoals.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={Sparkles}
                  onClick={() => setShowStarters((v) => !v)}
                >
                  {showStarters ? 'Hide Ideas' : `Starter Ideas (${availableStarters.length})`}
                </Button>
              )}
              <Button size="sm" leftIcon={Plus} onClick={openNewLifeDev}>
                Add Growth Area
              </Button>
            </div>
          </div>

          {filteredLifeDev.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch">
              {filteredLifeDev.map((goal) => {
                const area = getLifeAreaMeta(goal.lifeArea);
                const AreaIcon = area.icon;
                const done = Boolean(goal.isCompleted);
                const linked = getLinkedStats(goal._id);
                return (
                  <div
                    key={goal._id}
                    className={`group rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                      done
                        ? 'bg-positive-soft/25 border-positive/25 opacity-80'
                        : 'bg-subtle/40 border-line hover:border-accent/40 hover:bg-surface'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${area.well}`}>
                            <AreaIcon className="w-4 h-4" strokeWidth={2.2} />
                          </span>
                          <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full truncate ${area.badge}`}>
                            {area.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => { setEditGoal(goal); setShowForm(true); }}
                            aria-label={`Edit ${goal.title}`}
                            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-subtle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(goal._id)}
                            aria-label={`Delete ${goal.title}`}
                            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <h4 className={`text-[14.5px] font-bold leading-snug ${done ? 'line-through text-ink-muted' : 'text-ink'}`}>
                          {goal.title}
                        </h4>
                        {goal.notes && (
                          <p className="text-[12px] text-ink-muted mt-1 leading-relaxed">
                            {goal.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-line/70">
                      {linked && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-ink-muted num">
                            <span>{linked.done}/{linked.total} linked tasks</span>
                            <span className="font-bold text-ink">{linked.pct}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-surface overflow-hidden">
                            <div className={`h-full rounded-full ${area.bar}`} style={{ width: `${linked.pct}%` }} />
                          </div>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-ink-muted">
                          {safeDeadlineLabel(goal.deadline)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggle(goal._id)}
                          className={`h-7 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 transition-colors ${
                            done
                              ? 'bg-positive-soft text-positive'
                              : 'bg-surface border border-line text-ink-secondary hover:border-positive hover:text-positive'
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={2.8} />
                          <span>{done ? 'Done' : 'Check Off'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {availableStarters.length > 0 && startersExpanded && (
            <div className="space-y-2.5 pt-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                1-Tap Starter Ideas for Your Life Growth
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {availableStarters.map((s) => {
                  const area = getLifeAreaMeta(s.lifeArea);
                  const AreaIcon = area.icon;
                  const busy = addingStarter === s.title;
                  return (
                    <button
                      key={s.title}
                      type="button"
                      disabled={Boolean(addingStarter)}
                      onClick={() => handleAddStarter(s)}
                      className="text-left p-3.5 rounded-2xl bg-subtle/40 hover:bg-accent-soft/40 border border-dashed border-line hover:border-accent/50 transition-all space-y-1.5 group disabled:opacity-60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${area.badge}`}>
                          <AreaIcon className="w-3 h-3" /> {area.label}
                        </span>
                        {busy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
                        ) : (
                          <Plus className="w-3.5 h-3.5 text-ink-muted group-hover:text-accent" />
                        )}
                      </div>
                      <div className="text-[13px] font-bold text-ink leading-snug">
                        {s.title}
                      </div>
                      <p className="text-[11px] text-ink-muted line-clamp-2">
                        {s.notes}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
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
