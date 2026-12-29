import React, { useState, useMemo } from 'react';
import { Plus, Target, Clock, Mountain, CheckCircle2 } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import { Card, Button, EmptyState } from '../ui/ds';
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
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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

      {/* Spacious Editorial Goals Board (2–3 col on lg+) */}
      {filteredGoals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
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
        <Card>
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
