import React from 'react';
import { TrendingUp, Flame, Target, Zap, Swords, BarChart3, Check } from 'lucide-react';

const features = [
  {
    icon: TrendingUp,
    title: 'Finance & Business Khata',
    description: 'Bank-wise cashflow ledger, category budgets, party credit/debit khata, and recurring bills.',
    span: 'md:col-span-2',
    iconClass: 'bg-positive-soft text-positive',
    visual: 'finance',
  },
  {
    icon: Flame,
    title: 'Habit Streaks',
    description: 'Daily targets, screen-time limits, and GitHub-style consistency grids.',
    span: 'md:col-span-1',
    iconClass: 'bg-warning-soft text-warning',
    visual: 'streak',
  },
  {
    icon: Target,
    title: 'Goals & Milestones',
    description: 'Break short- and long-term goals into linked executable tasks.',
    span: 'md:col-span-1',
    iconClass: 'bg-accent-soft text-accent',
    visual: 'goals',
  },
  {
    icon: Zap,
    title: 'XP & Daily Momentum',
    description: 'Earn experience points from every completed block, habit check-in, and task.',
    span: 'md:col-span-2',
    iconClass: 'bg-warning-soft text-warning',
    visual: 'xp',
  },
  {
    icon: Swords,
    title: 'Sunsama-Style Routines',
    description: 'Structured daily time-blocks with active-now focus and streaks.',
    span: 'md:col-span-1',
    iconClass: 'bg-accent-soft text-accent',
    visual: 'quests',
  },
  {
    icon: BarChart3,
    title: 'Investments & IPO Cockpit',
    description: 'Groww & ICICI Direct holdings, SIP schedules, metals hedge, and Mainboard IPO mandates.',
    span: 'md:col-span-2',
    iconClass: 'bg-accent-soft text-accent',
    visual: 'analytics',
  },
];

const MiniVisual = ({ type }) => {
  switch (type) {
    case 'finance':
      return (
        <div className="flex items-end gap-1.5 h-14 mt-auto">
          {[35, 55, 42, 68, 50, 78, 60, 88, 72, 95].map((h, i) => (
            <div key={i} className="flex-1 rounded-sm bg-positive-soft flex items-end overflow-hidden h-full">
              <div className="w-full rounded-sm bg-positive/80" style={{ height: `${h}%` }} />
            </div>
          ))}
        </div>
      );
    case 'streak':
      return (
        <div className="grid grid-cols-7 gap-1.5 mt-auto">
          {Array.from({ length: 21 }, (_, i) => (
            <div
              key={i}
              className={`aspect-square rounded-[4px] ${
                i < 18 ? 'bg-positive/80' : 'bg-subtle border border-line'
              }`}
            />
          ))}
        </div>
      );
    case 'goals':
      return (
        <div className="space-y-2.5 mt-auto">
          {[80, 55, 35].map((w, i) => (
            <div key={i} className="w-full h-1.5 bg-subtle rounded-full overflow-hidden">
              <div className="h-full bg-accent rounded-full" style={{ width: `${w}%` }} />
            </div>
          ))}
        </div>
      );
    case 'xp':
      return (
        <div className="mt-auto pt-2">
          <div className="num flex justify-between text-[11px] text-ink-muted mb-1.5 font-medium">
            <span>7,800 XP</span>
            <span>Level 13 · 10,000 XP</span>
          </div>
          <div className="w-full h-2 bg-subtle rounded-full overflow-hidden">
            <div className="h-full bg-accent rounded-full" style={{ width: '78%' }} />
          </div>
        </div>
      );
    case 'quests':
      return (
        <div className="space-y-2 mt-auto">
          {[
            { t: 'Morning business review', done: true },
            { t: 'Log Khata entries', done: true },
            { t: 'Check IPO allotment', done: false },
          ].map((q) => (
            <div key={q.t} className="flex items-center gap-2">
              <span
                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  q.done ? 'bg-positive border-positive text-white' : 'border-line bg-surface'
                }`}
              >
                {q.done && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
              </span>
              <span className={`text-[12px] ${q.done ? 'text-ink-muted line-through' : 'text-ink-secondary'}`}>
                {q.t}
              </span>
            </div>
          ))}
        </div>
      );
    case 'analytics':
      return (
        <div className="flex items-end gap-1.5 h-14 mt-auto">
          {[30, 50, 35, 70, 45, 80, 55, 92, 60, 76, 88, 66].map((h, i) => (
            <div key={i} className="flex-1 rounded-sm bg-accent-soft flex items-end overflow-hidden h-full">
              <div className="w-full rounded-sm bg-accent/80" style={{ height: `${h}%` }} />
            </div>
          ))}
        </div>
      );
    default:
      return null;
  }
};

const FeaturesGrid = () => (
  <section id="features" className="py-20 lg:py-24 px-5 sm:px-6 lg:px-8 scroll-mt-20">
    <div className="max-w-7xl mx-auto">
      <div className="text-center mb-14">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent mb-3">
          Modules
        </p>
        <h2 className="text-[34px] md:text-[48px] font-bold text-ink tracking-[-0.03em] leading-[1.08] mb-4">
          Everything you need.{' '}
          <span className="text-ink-muted">Nothing you don&apos;t.</span>
        </h2>
        <p className="text-[15.5px] text-ink-secondary max-w-xl mx-auto">
          Six integrated workspaces sharing one calm design language and instant cross-module shortcuts.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {features.map((feature) => {
          const Icon = feature.icon;
          return (
            <div
              key={feature.title}
              className={`${feature.span} group rounded-2xl bg-surface border border-line hover:border-accent/40 hover:shadow-elevated p-6 lg:p-7 flex flex-col min-h-[14.5rem] transition-all duration-150`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${feature.iconClass}`}>
                <Icon className="w-5 h-5" />
              </div>

              <h3 className="text-[16.5px] font-semibold text-ink mb-1.5 tracking-tight">
                {feature.title}
              </h3>
              <p className="text-[13.5px] text-ink-secondary leading-relaxed mb-6 max-w-md">
                {feature.description}
              </p>

              <MiniVisual type={feature.visual} />
            </div>
          );
        })}
      </div>
    </div>
  </section>
);

export default FeaturesGrid;
