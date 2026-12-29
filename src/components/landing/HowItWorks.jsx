import React from 'react';
import { Link2, Flame, TrendingUp } from 'lucide-react';

const steps = [
  {
    number: '01',
    icon: Link2,
    title: 'Set up your workspace',
    description: 'Add your bank accounts, recurring SIPs, habits, and daily business routines in minutes.',
    iconClass: 'bg-accent-soft text-accent border-accent/20',
  },
  {
    number: '02',
    icon: Flame,
    title: 'Execute daily',
    description: 'Use ⌘K quick capture, check off routines, and log Khata entries from Web or Android.',
    iconClass: 'bg-warning-soft text-warning border-warning/20',
  },
  {
    number: '03',
    icon: TrendingUp,
    title: 'Review & compound',
    description: 'Open your weekly digest to inspect streaks, cashflow, savings rate, and reflections.',
    iconClass: 'bg-positive-soft text-positive border-positive/20',
  },
];

const HowItWorks = () => (
  <section className="py-20 lg:py-24 px-5 sm:px-6 lg:px-8 border-y border-line bg-surface/50">
    <div className="max-w-5xl mx-auto">
      <div className="text-center mb-14">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent mb-3">
          Workflow
        </p>
        <h2 className="text-[34px] md:text-[46px] font-bold text-ink tracking-[-0.03em] leading-[1.08] mb-3">
          Simple by design.
        </h2>
        <p className="text-[15.5px] text-ink-secondary">
          Three clear steps to a more intentional daily system.
        </p>
      </div>

      <div className="relative">
        <div className="hidden md:block absolute top-7 left-[16.666%] right-[16.666%] h-px bg-line" aria-hidden="true" />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8 relative z-10">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.number} className="text-center flex flex-col items-center">
                <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mb-5 bg-surface shadow-xs ${step.iconClass}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="num text-[11px] font-semibold text-ink-muted uppercase tracking-[0.16em] mb-2">
                  Step {step.number}
                </span>
                <h3 className="text-[17px] font-semibold text-ink mb-2 tracking-tight">
                  {step.title}
                </h3>
                <p className="text-[13.5px] text-ink-secondary leading-relaxed max-w-[16rem]">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  </section>
);

export default HowItWorks;
