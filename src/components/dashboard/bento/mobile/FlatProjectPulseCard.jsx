import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ChevronRight, Hammer, FileText, ArrowUpRight, Clock, FolderKanban,
} from 'lucide-react';
import projectsApi from '../../../../services/projectsApi';
import { formatCurrency } from '../../../../utils/helpers';
import { Haptics } from '../../../../utils/haptics';

const MotionSpan = motion.span;

const toLocalKey = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const FlatProjectPulseCard = ({ todayStr, privacyBlur = false }) => {
  const [bundle, setBundle] = useState(null);
  const [otherProjects, setOtherProjects] = useState([]);
  const [tab, setTab] = useState('work');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [flatData, listData] = await Promise.all([
        projectsApi.getMyFlat().catch(() => null),
        projectsApi.list().catch(() => []),
      ]);
      if (!alive) return;
      setBundle(flatData);
      if (Array.isArray(listData)) {
        setOtherProjects(listData.filter((p) => p.type !== 'home'));
      }
      setLoaded(true);
    };
    load();
    return () => { alive = false; };
  }, []);

  const blurCls = privacyBlur
    ? 'blur-[5px] select-none transition-[filter] duration-200'
    : 'transition-[filter] duration-200';

  const derived = useMemo(() => {
    const project = bundle?.project || null;
    const summary = bundle?.summary || {};
    const phases = Array.isArray(bundle?.phases) ? bundle.phases : [];
    const tasks = Array.isArray(bundle?.tasks) ? bundle.tasks : [];
    const txs = Array.isArray(bundle?.transactions) ? bundle.transactions : [];
    const planned = Array.isArray(project?.plannedPayments) ? project.plannedPayments : [];

    // Pending work: urgent/in_progress project tasks first, then in_progress/pending phases
    const pendingTasks = tasks
      .filter((t) => !t.isCompleted)
      .map((t) => ({
        id: `pt-${t._id}`,
        title: t.title,
        meta: t.dueDate ? `Task · Due ${new Date(t.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : 'Project Task',
        inProgress: t.priority === 'High' || t.isUrgent,
        kind: 'task',
      }));

    const pendingPhases = [...phases]
      .filter((ph) => ph.status !== 'done')
      .sort((a, b) => (a.status === 'in_progress' ? -1 : b.status === 'in_progress' ? 1 : (a.order || 0) - (b.order || 0)))
      .map((ph) => ({
        id: `ph-${ph._id}`,
        title: ph.name,
        meta: ph.bucket === 'property' ? 'Paperwork & Possession' : 'Interior & Work',
        inProgress: ph.status === 'in_progress',
        kind: ph.bucket === 'property' ? 'doc' : 'work',
        paid: Number(ph.paidAmount) || 0,
      }));

    const todayTxs = txs
      .filter((t) => t.type === 'expense' && toLocalKey(t.date) === todayStr)
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    const recentTxs = [...txs]
      .filter((t) => t.type === 'expense')
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
      .slice(0, 4);

    const unpaidPlanned = planned.filter((m) => !m.isPaid);

    return {
      summary,
      workList: [...pendingTasks, ...pendingPhases].slice(0, 4),
      todayTxs,
      displayTxs: todayTxs.length > 0 ? todayTxs.slice(0, 4) : recentTxs,
      showingRecentTx: todayTxs.length === 0 && recentTxs.length > 0,
      unpaidPlanned: unpaidPlanned.slice(0, 4),
      unpaidCount: unpaidPlanned.length,
    };
  }, [bundle, todayStr]);

  if (!loaded || !bundle?.project) return null;

  const { summary } = derived;
  const totalPaid = Number(summary.totalPaid) || 0;
  const effectiveBudget = Number(summary.effectiveBudget) || 0;
  const budgetPct = Math.min(100, Number(summary.budgetPct) || 0);
  const pendingDue = Number(summary.pendingPlannedTotal) || 0;

  return (
    <section
      aria-label="My Flat and Projects"
      className="mx-5 bg-white dark:bg-[#141926] rounded-[24px] border border-[#0B0F19]/[0.05] dark:border-white/[0.07] shadow-[0_1px_2px_rgba(11,15,25,0.03),0_12px_28px_-12px_rgba(11,15,25,0.08)] overflow-hidden"
    >
      {/* Header + Compact Cost Summary */}
      <div className="px-4 pt-3.5 pb-3 border-b border-[#0B0F19]/[0.05] dark:border-white/[0.06] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-ink-muted truncate">
              My Flat &amp; Projects
            </span>
            <span className="num px-1.5 py-[1px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-[10px] font-bold text-[#0B0F19] dark:text-white shrink-0">
              {summary.donePhases || 0}/{summary.phaseCount || 0}
            </span>
          </div>
          <Link
            to="/projects"
            onClick={() => Haptics.light()}
            className="text-[12px] font-semibold text-ink-muted hover:text-[#0B0F19] dark:hover:text-white inline-flex items-center gap-0.5 shrink-0"
          >
            <span>Open</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Paid vs Budget Row */}
        <div className="flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <span className={`num text-[20px] font-bold tracking-[-0.03em] text-[#0B0F19] dark:text-white ${blurCls}`}>
              {formatCurrency(totalPaid)}
            </span>
            {effectiveBudget > 0 && (
              <span className={`num text-[11.5px] font-medium text-ink-muted ml-1.5 ${blurCls}`}>
                / {formatCurrency(effectiveBudget)}
              </span>
            )}
          </div>
          {pendingDue > 0 && (
            <span className={`num text-[11.5px] font-semibold text-[#F59E0B] dark:text-amber-400 shrink-0 ${blurCls}`}>
              {formatCurrency(pendingDue)} due
            </span>
          )}
        </div>

        {effectiveBudget > 0 && (
          <div className="h-[4px] rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0B0F19] dark:bg-white transition-all duration-500"
              style={{ width: `${Math.max(budgetPct, totalPaid > 0 ? 4 : 0)}%` }}
            />
          </div>
        )}

        {/* Segmented Switcher: Work | Payments | Due */}
        <div className="inline-flex items-center p-0.5 rounded-full bg-[#F1F3F7] dark:bg-white/[0.06] mt-1">
          {[
            { id: 'work', label: 'Imp Work', count: summary.pendingPhases || derived.workList.length },
            { id: 'paid', label: derived.todayTxs.length > 0 ? 'Today Pay' : 'Payments', count: derived.todayTxs.length || summary.txCount || 0 },
            { id: 'due', label: 'Upcoming', count: derived.unpaidCount },
          ].map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => { Haptics.selection(); setTab(t.id); }}
                className={`relative h-7 px-2.5 rounded-full text-[11.5px] font-semibold transition-colors ${
                  active ? 'text-[#0B0F19] dark:text-white' : 'text-[#7C859B] dark:text-ink-muted'
                }`}
              >
                {active && (
                  <MotionSpan
                    layoutId="m-flat-seg"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2538] shadow-[0_1px_3px_rgba(11,15,25,0.08)]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1">
                  <span>{t.label}</span>
                  <span className="num text-[10px] opacity-55">{t.count}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Body */}
      <div className="divide-y divide-[#0B0F19]/[0.05] dark:divide-white/[0.06]">
        {tab === 'work' && (
          derived.workList.length === 0 ? (
            <div className="px-4 py-6 text-center text-[12.5px] font-medium text-ink-muted">
              All flat works are complete!
            </div>
          ) : (
            derived.workList.map((item) => {
              const Icon = item.kind === 'doc' ? FileText : Hammer;
              return (
                <Link
                  key={item.id}
                  to="/projects"
                  onClick={() => Haptics.light()}
                  className="px-4 py-3 flex items-center gap-3 active:bg-[#F4F5F8]/70 dark:active:bg-white/[0.03] transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-[#0B0F19] dark:text-white inline-flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5" strokeWidth={2.1} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-ink-muted truncate">{item.meta}</div>
                  </div>
                  {item.inProgress ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#F59E0B]/12 text-[#D97706] dark:text-amber-400 text-[10.5px] font-bold shrink-0">
                      Active
                    </span>
                  ) : item.paid > 0 ? (
                    <span className={`num text-[12px] font-semibold text-ink-muted shrink-0 ${blurCls}`}>
                      {formatCurrency(item.paid)}
                    </span>
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  )}
                </Link>
              );
            })
          )
        )}

        {tab === 'paid' && (
          derived.displayTxs.length === 0 ? (
            <div className="px-4 py-6 text-center text-[12.5px] font-medium text-ink-muted">
              No flat payments logged yet.
            </div>
          ) : (
            <>
              {derived.showingRecentTx && (
                <div className="px-4 py-2 bg-[#F8F9FB]/70 dark:bg-white/[0.02] text-[11px] font-medium text-ink-muted">
                  No flat payment today — showing latest records
                </div>
              )}
              {derived.displayTxs.map((tx) => (
                <Link
                  key={tx._id}
                  to="/projects"
                  onClick={() => Haptics.light()}
                  className="px-4 py-3 flex items-center gap-3 active:bg-[#F4F5F8]/70 dark:active:bg-white/[0.03] transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-[#0B0F19] dark:text-white inline-flex items-center justify-center shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white truncate">
                      {tx.title || 'Flat payment'}
                    </div>
                    <div className="text-[11px] text-ink-muted truncate">
                      {tx.date ? new Date(tx.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}
                      {tx.excludeFromBalance ? ' · Past Record' : ` · ${tx.paymentMode || 'Cash'}`}
                    </div>
                  </div>
                  <span className={`num text-[13px] font-bold text-[#0B0F19] dark:text-white shrink-0 ${blurCls}`}>
                    {formatCurrency(Number(tx.amount) || 0)}
                  </span>
                </Link>
              ))}
            </>
          )
        )}

        {tab === 'due' && (
          derived.unpaidPlanned.length === 0 ? (
            <div className="px-4 py-6 text-center text-[12.5px] font-medium text-ink-muted">
              No upcoming flat payments pending.
            </div>
          ) : (
            derived.unpaidPlanned.map((m) => (
              <Link
                key={m._id}
                to="/projects"
                onClick={() => Haptics.light()}
                className="px-4 py-3 flex items-center gap-3 active:bg-[#F4F5F8]/70 dark:active:bg-white/[0.03] transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-[#F1F3F7] dark:bg-white/[0.08] text-ink-muted inline-flex items-center justify-center shrink-0">
                  <Clock className="w-3.5 h-3.5" strokeWidth={2.1} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-[#0B0F19] dark:text-white truncate">
                    {m.title}
                  </div>
                  {m.notes && (
                    <div className="text-[11px] text-ink-muted truncate">{m.notes}</div>
                  )}
                </div>
                <span className={`num text-[13px] font-bold text-[#D97706] dark:text-amber-400 shrink-0 ${blurCls}`}>
                  {formatCurrency(Number(m.amount) || 0)}
                </span>
              </Link>
            ))
          )
        )}
      </div>

      {/* Other Projects Footer (if any exist) */}
      {otherProjects.length > 0 && (
        <Link
          to="/projects"
          onClick={() => Haptics.light()}
          className="px-4 py-2.5 bg-[#F8F9FB]/70 dark:bg-white/[0.02] border-t border-[#0B0F19]/[0.05] dark:border-white/[0.06] flex items-center justify-between text-[12px] font-semibold text-ink-muted"
        >
          <span className="inline-flex items-center gap-1.5">
            <FolderKanban className="w-3.5 h-3.5" />
            +{otherProjects.length} other project{otherProjects.length === 1 ? '' : 's'}
          </span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      )}
    </section>
  );
};

export default FlatProjectPulseCard;
