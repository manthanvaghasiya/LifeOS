import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Briefcase, Target, ArrowUpRight, AlertCircle } from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';
import { getHoldingMetrics } from '../assets/assetConstants';
import { Badge, ProgressBar } from '../ui/ds';

const OverviewSummaryWidgets = ({ khataParties = [], assets = [], sips = [], goals = [] }) => {
  // Real Khata totals
  const khataStats = useMemo(() => {
    let receivables = 0;
    let payables = 0;
    let overdueCount = 0;
    const now = new Date();
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    khataParties.forEach((party) => {
      let bal = 0;
      (party.entries || []).forEach((e) => {
        const amt = Number(e.amount) || 0;
        if (e.entryType === 'receivable') bal += amt;
        else if (e.entryType === 'payable') bal -= amt;
        else if (e.entryType === 'payment_in') bal -= amt;
        else if (e.entryType === 'payment_out') bal += amt;

        if (e.dueDate && (e.entryType === 'receivable' || e.entryType === 'payable')) {
          if (new Date(e.dueDate).getTime() < todayMs) overdueCount += 1;
        }
      });
      if (bal > 0) receivables += bal;
      else if (bal < 0) payables += Math.abs(bal);
    });

    return { receivables, payables, overdueCount, partyCount: khataParties.length };
  }, [khataParties]);

  // Real Investments totals
  const investStats = useMemo(() => {
    let currentValue = 0;
    let invested = 0;
    assets.forEach((a) => {
      const m = getHoldingMetrics(a);
      currentValue += m.currentValue;
      invested += m.invested;
    });
    const hasCost = invested > 0;
    const pnl = hasCost ? currentValue - invested : 0;
    const pnlPct = hasCost ? (pnl / invested) * 100 : 0;
    const monthlySip = sips
      .filter((s) => s.kind === 'sip' && s.isActive !== false)
      .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

    return { currentValue, invested, hasCost, pnl, pnlPct, monthlySip, count: assets.length };
  }, [assets, sips]);

  // Real Goals totals
  const goalStats = useMemo(() => {
    const total = goals.length;
    const completed = goals.filter((g) => g.isCompleted).length;
    const active = total - completed;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const nextGoal = goals
      .filter((g) => !g.isCompleted && g.deadline)
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))[0] || null;
    return { total, completed, active, pct, nextGoal };
  }, [goals]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* KHATA OVERVIEW */}
      <div className="ds-card p-5 flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[9px] bg-warning-soft text-warning flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-ink leading-tight">Business Khata</h3>
              <p className="text-[11.5px] text-muted">{khataStats.partyCount} {khataStats.partyCount === 1 ? 'party' : 'parties'}</p>
            </div>
          </div>
          <Link to="/transactions?tab=khata" className="text-[12px] font-medium text-accent hover:underline inline-flex items-center gap-0.5">
            Open <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <div className="text-[11px] text-muted">To Receive</div>
            <div className="text-[18px] font-semibold text-success tabular mt-0.5">{formatCurrency(khataStats.receivables)}</div>
          </div>
          <div>
            <div className="text-[11px] text-muted">To Pay</div>
            <div className="text-[18px] font-semibold text-danger tabular mt-0.5">{formatCurrency(khataStats.payables)}</div>
          </div>
        </div>

        <div className="pt-3 border-t border-line flex items-center justify-between text-[11.5px]">
          {khataStats.overdueCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-danger font-medium">
              <AlertCircle className="w-3.5 h-3.5" /> {khataStats.overdueCount} overdue {khataStats.overdueCount === 1 ? 'entry' : 'entries'}
            </span>
          ) : (
            <span className="text-muted">No overdue entries</span>
          )}
        </div>
      </div>

      {/* INVESTMENTS OVERVIEW */}
      <div className="ds-card p-5 flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[9px] bg-accent-soft text-accent flex items-center justify-center">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-ink leading-tight">Investments</h3>
              <p className="text-[11.5px] text-muted">Manual prices</p>
            </div>
          </div>
          <Link to="/assets" className="text-[12px] font-medium text-accent hover:underline inline-flex items-center gap-0.5">
            Open <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex items-end justify-between gap-2 pt-1">
          <div>
            <div className="text-[11px] text-muted">Portfolio Value</div>
            <div className="text-[18px] font-semibold text-ink tabular mt-0.5">{formatCurrency(investStats.currentValue)}</div>
          </div>
          {investStats.hasCost ? (
            <Badge tone={investStats.pnl >= 0 ? 'success' : 'danger'} className="tabular">
              {investStats.pnl >= 0 ? '+' : '-'}{formatCurrency(Math.abs(investStats.pnl))} ({investStats.pnlPct.toFixed(1)}%)
            </Badge>
          ) : (
            <Badge tone="neutral">{investStats.count} holdings</Badge>
          )}
        </div>

        <div className="pt-3 border-t border-line flex items-center justify-between text-[11.5px] text-muted">
          <span>Monthly SIP</span>
          <span className="font-semibold text-ink tabular">{formatCurrency(investStats.monthlySip)}</span>
        </div>
      </div>

      {/* GOALS OVERVIEW */}
      <div className="ds-card p-5 flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[9px] bg-success-soft text-success flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-ink leading-tight">Goals</h3>
              <p className="text-[11.5px] text-muted">{goalStats.active} active · {goalStats.completed} completed</p>
            </div>
          </div>
          <Link to="/routine?tab=goals" className="text-[12px] font-medium text-accent hover:underline inline-flex items-center gap-0.5">
            Open <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-muted">Overall progress</span>
            <span className="font-semibold text-ink tabular">{goalStats.pct}%</span>
          </div>
          <ProgressBar value={goalStats.pct} tone="success" />
        </div>

        <div className="pt-3 border-t border-line text-[11.5px] text-muted truncate">
          {goalStats.nextGoal
            ? `Next: ${goalStats.nextGoal.title}`
            : 'No upcoming goal deadlines'}
        </div>
      </div>
    </div>
  );
};

export default OverviewSummaryWidgets;
