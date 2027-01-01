import React, { useState, useEffect } from 'react';
import { Flame, Trophy, Zap, TrendingUp, Wallet, Sparkles } from 'lucide-react';

const bullets = [
  { icon: Zap, text: 'Earn XP from every routine block, habit check-in, and task' },
  { icon: Trophy, text: 'Track active streaks across your top daily commitments' },
  { icon: TrendingUp, text: 'Review real month-over-month consistency improvements' },
  { icon: Sparkles, text: 'Stay motivated without noisy, cluttered gamification' },
];

const GamificationShowcase = () => {
  const [xpWidth, setXpWidth] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setXpWidth(78.5), 350);
    return () => clearTimeout(t);
  }, []);

  return (
    <section className="py-20 lg:py-24 px-5 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left Copy */}
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-soft text-accent text-[11px] font-semibold uppercase tracking-wider mb-6">
              <Zap className="w-3.5 h-3.5" />
              <span>Momentum System</span>
            </div>

            <h2 className="text-[34px] lg:text-[48px] font-bold text-ink tracking-[-0.03em] leading-[1.08] mb-5">
              Consistency that
              <br />
              <span className="text-accent">actually compounds.</span>
            </h2>

            <p className="text-[15.5px] text-ink-secondary mb-8 leading-relaxed max-w-lg">
              Subtle XP progression and streak feedback reward showing up every day — keeping discipline sustainable without distracting gimmicks.
            </p>

            <div className="space-y-3.5">
              {bullets.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.text} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-[10px] bg-accent-soft text-accent flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[13.5px] text-ink-secondary font-medium">{item.text}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Preview Card */}
          <div className="rounded-3xl bg-[#161C29] text-[#F3F5FA] p-7 sm:p-8 border border-[#263147] shadow-elevated space-y-7">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#2563EB] flex flex-col items-center justify-center shrink-0">
                <span className="text-[9px] font-semibold text-white/75 uppercase tracking-wider leading-none">Lvl</span>
                <span className="num text-[22px] font-bold text-white leading-none mt-0.5">12</span>
              </div>
              <div>
                <p className="text-[10.5px] text-ink-muted font-semibold uppercase tracking-wider mb-0.5">Profile Rank</p>
                <p className="text-white font-bold text-[19px] tracking-tight leading-none">Focused Builder</p>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-[11px] text-ink-muted font-semibold uppercase tracking-wider">Experience</span>
                <span className="num text-[13px] text-[#3B82F6] font-semibold">7,850 / 10,000 XP</span>
              </div>
              <div className="h-2.5 bg-[#1D2638] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#2563EB] rounded-full transition-[width] duration-1000 ease-out"
                  style={{ width: `${xpWidth}%` }}
                />
              </div>
              <p className="num text-[11px] text-[#6B728A] mt-1.5 font-medium">2,150 XP to Level 13</p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { icon: Flame, label: 'Streak', value: '18d', color: 'text-[#F59E0B]' },
                { icon: Trophy, label: 'Habits', value: '92%', color: 'text-[#2DD4BF]' },
                { icon: Wallet, label: 'Saved', value: '₹2.4L', color: 'text-[#3B82F6]' },
              ].map(({ icon, label, value, color }) => (
                <div key={label} className="rounded-2xl bg-[#1D2638] border border-[#263147] p-3.5 text-center">
                  {React.createElement(icon, { className: `w-4 h-4 mx-auto mb-1.5 ${color}` })}
                  <p className="num text-[18px] font-bold text-white leading-none">{value}</p>
                  <p className="text-[10.5px] text-ink-muted mt-1 font-medium">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default GamificationShowcase;
