import React, { useState, useMemo } from 'react';
import { Plus, Clock, Mountain } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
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

const GoalsTab = ({ goals = [], setGoals, tasks = [] }) => {
  const toast = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editGoal, setEditGoal] = useState(null);

  const visibleGoals = useMemo(
    () => goals.filter((g) => !isGoalExpired(g)),
    [goals]
  );

  const shortTermGoals = useMemo(
    () => visibleGoals.filter((g) => g.type === 'Short Term').sort((a, b) => new Date(a.deadline) - new Date(b.deadline)),
    [visibleGoals]
  );
  const longTermGoals = useMemo(
    () => visibleGoals.filter((g) => g.type === 'Long Term').sort((a, b) => new Date(a.deadline) - new Date(b.deadline)),
    [visibleGoals]
  );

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
    const done = linked.filter((t) => t.isCompleted).length;
    return linked.length > 0 ? { done, total: linked.length } : null;
  };

  const renderColumn = (title, Icon, colorClass, list) => (
    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
          <Icon size={18} className={colorClass} /> {title}
        </h3>
        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          {list.filter((g) => !g.isCompleted).length} Active
        </span>
      </div>
      <div className="space-y-3">
        {list.length > 0 ? list.map((goal) => {
          const linked = getLinkedStats(goal._id);
          return (
            <div key={goal._id} className="space-y-1.5">
              <GoalCard
                goal={goal}
                handleToggle={handleToggle}
                handleEdit={(g) => { setEditGoal(g); setShowForm(true); }}
                handleDelete={handleDelete}
              />
              {linked && (
                <div className="px-2 flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all"
                      style={{ width: `${Math.round((linked.done / linked.total) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">
                    {linked.done}/{linked.total} tasks
                  </span>
                </div>
              )}
            </div>
          );
        }) : (
          <p className="py-10 text-center text-xs font-semibold text-slate-400">No {title.toLowerCase()} yet.</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs sm:text-sm font-semibold text-slate-500">
          {visibleGoals.filter((g) => !g.isCompleted).length} active goals · Completed goals auto-remove after 24h
        </p>
        <button
          type="button"
          onClick={() => { setEditGoal(null); setShowForm(true); }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-sm"
        >
          <Plus size={14} /> New Goal
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderColumn('Short Term', Clock, 'text-amber-500', shortTermGoals)}
        {renderColumn('Long Term', Mountain, 'text-blue-500', longTermGoals)}
      </div>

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
