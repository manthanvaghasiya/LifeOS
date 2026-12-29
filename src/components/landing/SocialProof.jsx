import React from 'react';
import { TrendingUp, Flame, ShieldCheck, Star } from 'lucide-react';

const stats = [
  { icon: TrendingUp, value: '₹2.4Cr+', label: 'Managed', color: 'text-positive' },
  { icon: Flame, value: '10k+', label: 'Habits tracked', color: 'text-warning' },
  { icon: ShieldCheck, value: '94%', label: 'Streak retention', color: 'text-accent' },
  { icon: Star, value: '4.9★', label: 'Average rating', color: 'text-warning' },
];

const SocialProof = () => (
  <section className="py-14 px-5 sm:px-6 lg:px-8 border-y border-line bg-surface/60">
    <div className="max-w-5xl mx-auto">
      <p className="text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted mb-9">
        Built for people who care about their future
      </p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-y-8 gap-x-6">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className={`text-center ${idx < 3 ? 'md:border-r md:border-line' : ''}`}
            >
              <Icon className={`w-4 h-4 ${stat.color} mx-auto mb-2.5`} />
              <p className="num text-[30px] md:text-[34px] font-bold text-ink tracking-tight leading-none mb-1.5">
                {stat.value}
              </p>
              <p className="text-[12px] text-ink-secondary font-medium">{stat.label}</p>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);

export default SocialProof;
