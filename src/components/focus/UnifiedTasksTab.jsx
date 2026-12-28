import React, { useMemo, useState } from 'react';
import { Check, Plus, Trash2, Briefcase, Zap, Loader2 } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import TaskForm from '../goals/TaskForm';
import TaskItem from '../goals/TaskItem';
import { PRIORITY_STYLES, PRIORITY_RANK } from '../routines/routineConstants';

const UnifiedTasksTab = ({
  tasks = [],
  setTasks,
  businessTasks = [],
  setRoutineItems,
  shortTermGoals = [],
  onRefreshUser,
}) => {
  const toast = useToast();
  const [filter, setFilter] = useState('all'); // 'all' | 'business' | 'goal' | 'urgent' | 'completed'
  const [bizTitle, setBizTitle] = useState('');
  const [bizPriority, setBizPriority] = useState('Medium');
  const [addingBiz, setAddingBiz] = useState(false);

  const handleTaskAdd = async (taskData) => {
    try {
      const res = await API.post('/tasks', {
        title: taskData.title,
        priority: taskData.priority,
        isUrgent: taskData.isUrgent,
        dueDate: taskData.dueDate,
        linkedGoal: taskData.linkedGoalId || null,
      });
      setTasks((prev) => [...prev, res.data]);
      toast.success(taskData.isUrgent ? 'Urgent task added!' : 'Task added.');
    } catch {
      toast.error('Error adding task.');
    }
  };

  const handleToggleGoalTask = async (id) => {
    const target = tasks.find((t) => t._id === id);
    if (!target) return;
    const completing = !target.isCompleted;
    setTasks((prev) =>
      prev.map((t) => (t._id === id ? { ...t, isCompleted: completing, updatedAt: new Date().toISOString() } : t))
    );
    if (completing) Haptics.success();
    else Haptics.light();

    try {
      await API.put(`/tasks/${id}/toggle`);
      if (completing) {
        toast.success(`Task Complete! +${target.isUrgent ? 20 : 10} XP`);
        onRefreshUser?.();
      }
    } catch {
      toast.error('Sync failed.');
      setTasks((prev) => prev.map((t) => (t._id === id ? { ...t, isCompleted: !completing } : t)));
    }
  };

  const handleDeleteGoalTask = async (id) => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await API.delete(`/tasks/${id}`);
      setTasks((prev) => prev.filter((t) => t._id !== id));
      toast.success('Task deleted.');
    } catch {
      toast.error('Delete failed.');
    }
  };

  const handleAddBusinessTask = async (e) => {
    e.preventDefault();
    if (!bizTitle.trim() || addingBiz) return;
    setAddingBiz(true);
    try {
      const res = await API.post('/routines', {
        title: bizTitle.trim(),
        kind: 'general',
        category: 'General',
        priority: bizPriority,
      });
      setRoutineItems((prev) => [res.data, ...prev]);
      setBizTitle('');
      toast.success('Business task added.');
    } catch {
      toast.error('Failed to add business task.');
    } finally {
      setAddingBiz(false);
    }
  };

  const handleToggleBizTask = async (item) => {
    const completing = !item.isCompleted;
    setRoutineItems((prev) => prev.map((i) => (i._id === item._id ? { ...i, isCompleted: completing } : i)));
    if (completing) Haptics.success();
    try {
      const res = await API.put(`/routines/${item._id}/toggle`, {});
      setRoutineItems((prev) => prev.map((i) => (i._id === item._id ? res.data : i)));
    } catch {
      toast.error('Failed to update task.');
    }
  };

  const handleDeleteBizTask = async (id) => {
    if (!window.confirm('Delete this business task?')) return;
    try {
      await API.delete(`/routines/${id}`);
      setRoutineItems((prev) => prev.filter((i) => i._id !== id));
      toast.success('Deleted.');
    } catch {
      toast.error('Failed to delete.');
    }
  };

  const sortedGoalTasks = useMemo(() => {
    return [...tasks]
      .filter((t) => {
        if (filter === 'completed') return t.isCompleted;
        if (filter === 'business') return false;
        if (filter === 'urgent') return !t.isCompleted && (t.isUrgent || t.priority === 'High');
        return !t.isCompleted;
      })
      .sort((a, b) => {
        if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
        return (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2);
      });
  }, [tasks, filter]);

  const filteredBizTasks = useMemo(() => {
    return [...businessTasks]
      .filter((t) => {
        if (filter === 'completed') return t.isCompleted;
        if (filter === 'goal') return false;
        if (filter === 'urgent') return !t.isCompleted && t.priority === 'High';
        return !t.isCompleted;
      })
      .sort((a, b) => (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2));
  }, [businessTasks, filter]);

  const counts = {
    all: tasks.filter((t) => !t.isCompleted).length + businessTasks.filter((t) => !t.isCompleted).length,
    business: businessTasks.filter((t) => !t.isCompleted).length,
    goal: tasks.filter((t) => !t.isCompleted).length,
    urgent: tasks.filter((t) => !t.isCompleted && (t.isUrgent || t.priority === 'High')).length +
      businessTasks.filter((t) => !t.isCompleted && t.priority === 'High').length,
    completed: tasks.filter((t) => t.isCompleted).length + businessTasks.filter((t) => t.isCompleted).length,
  };

  return (
    <div className="space-y-4">
      {/* Unified Action Task Form with Multilingual AI Quick-Capture Bar */}
      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <TaskForm
          onAddTask={handleTaskAdd}
          onTaskCreated={(newT) => setTasks((prev) => [...prev, newT])}
          shortTermGoals={shortTermGoals}
        />

        {/* Quick Business One-Off Task Row */}
        <form onSubmit={handleAddBusinessTask} className="px-5 py-3 bg-amber-50/40 dark:bg-amber-950/10 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 shrink-0">
            <Briefcase size={12} /> Business Task
          </span>
          <input
            type="text"
            placeholder="Quick one-off business task..."
            value={bizTitle}
            onChange={(e) => setBizTitle(e.target.value)}
            className="flex-1 min-w-[160px] px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-white outline-none"
          />
          <select
            value={bizPriority}
            onChange={(e) => setBizPriority(e.target.value)}
            className="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 outline-none"
          >
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <button
            type="submit"
            disabled={addingBiz || !bizTitle.trim()}
            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1"
          >
            {addingBiz ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'all', label: `All (${counts.all})` },
          { id: 'goal', label: `Personal & Goals (${counts.goal})` },
          { id: 'business', label: `Business (${counts.business})` },
          { id: 'urgent', label: `Urgent / High (${counts.urgent})` },
          { id: 'completed', label: `Completed (${counts.completed})` },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
              filter === chip.id
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filter !== 'business' && (
          <div className={`bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm ${filter === 'goal' ? 'lg:col-span-2' : ''}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Zap size={15} className="text-blue-500" /> Action &amp; Goal Tasks
              </h3>
              <span className="text-[11px] font-bold text-slate-400">{sortedGoalTasks.length}</span>
            </div>
            <div className="space-y-1">
              {sortedGoalTasks.length > 0 ? sortedGoalTasks.map((task) => (
                <TaskItem
                  key={task._id}
                  task={task}
                  toggleTask={handleToggleGoalTask}
                  deleteTask={handleDeleteGoalTask}
                />
              )) : (
                <p className="py-8 text-center text-xs font-semibold text-slate-400">No tasks in this view.</p>
              )}
            </div>
          </div>
        )}

        {filter !== 'goal' && (
          <div className={`bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm ${filter === 'business' ? 'lg:col-span-2' : ''}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Briefcase size={15} className="text-amber-500" /> General Business Tasks
              </h3>
              <span className="text-[11px] font-bold text-slate-400">{filteredBizTasks.length}</span>
            </div>
            <div className="space-y-2">
              {filteredBizTasks.length > 0 ? filteredBizTasks.map((item) => (
                <div
                  key={item._id}
                  className={`flex items-center gap-3 p-3 rounded-xl border ${
                    item.isCompleted ? 'border-emerald-200 dark:border-emerald-800/40 opacity-60' : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleBizTask(item)}
                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                      item.isCompleted ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {item.isCompleted && <Check size={12} strokeWidth={3} />}
                  </button>
                  <span className={`flex-1 text-xs sm:text-sm font-bold truncate ${item.isCompleted ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                    {item.title}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.Medium}`}>
                    {item.priority}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteBizTask(item._id)}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )) : (
                <p className="py-8 text-center text-xs font-semibold text-slate-400">No business tasks in this view.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UnifiedTasksTab;
