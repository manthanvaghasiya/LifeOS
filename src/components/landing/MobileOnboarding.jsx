import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
  LayoutGrid, ArrowRight, CheckCircle2, Wallet, TrendingUp,
  Flame, CalendarDays, Sparkles, Clock
} from 'lucide-react';
import { Haptics } from '../../utils/haptics';

const SLIDES = [
  {
    id: 'tasks',
    badge: 'Daily Flow',
    title: 'Progress & Tasks',
    accent: 'text-[#5B67F1]',
    bg: 'from-[#EEF0FF] via-[#F7F8FF] to-white dark:from-[#1F2747] dark:via-[#1A2138] dark:to-[#161C31]',
    render: () => (
      <div className="space-y-3">
        <div className="rounded-[20px] bg-white dark:bg-[#1A2138] p-3.5 shadow-[0_8px_24px_-8px_rgba(26,33,56,0.08)] border border-[#EEF0F6] dark:border-[#28324E] flex items-center gap-3.5">
          <div className="relative w-14 h-14 shrink-0">
            <svg viewBox="0 0 56 56" className="w-14 h-14 -rotate-90">
              <circle cx="28" cy="28" r="22" fill="none" stroke="currentColor" strokeWidth="6" className="text-[#EEF0F6] dark:text-[#28324E]" />
              <circle
                cx="28"
                cy="28"
                r="22"
                fill="none"
                stroke="#5B67F1"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="138.2"
                strokeDashoffset="38.7"
              />
            </svg>
            <span className="num absolute inset-0 flex items-center justify-center text-[13px] font-bold text-[#1A2138] dark:text-white">
              72%
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[#1A2138] dark:text-white">Daily Progress</div>
            <div className="num text-[11.5px] text-[#6B7280] dark:text-[#9CA3B8]">4 of 6 tasks done</div>
            <div className="text-[10.5px] font-semibold text-[#5B67F1] mt-0.5">Keep going — great rhythm!</div>
          </div>
        </div>

        <div className="space-y-2">
          {[
            { title: 'Client Proposal Follow-up', time: '10:30 AM', done: true },
            { title: 'Evening Workout & Walk', time: '06:00 PM', done: false },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-[16px] bg-white dark:bg-[#1A2138] px-3.5 py-2.5 border border-[#EEF0F6] dark:border-[#28324E] flex items-center gap-2.5"
            >
              {item.done ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
              ) : (
                <span className="w-5 h-5 rounded-full border-2 border-[#5B67F1]/50 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className={`text-[12.5px] font-semibold truncate ${item.done ? 'line-through text-[#8E95A9]' : 'text-[#1A2138] dark:text-white'}`}>
                  {item.title}
                </div>
                <div className="num text-[10.5px] text-[#8E95A9] inline-flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5" /> {item.time}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'finance',
    badge: 'Wealth OS',
    title: 'Finance, Khata & Assets',
    accent: 'text-emerald-600',
    bg: 'from-[#ECFDF5] via-[#F4FDF9] to-white dark:from-[#132C2C] dark:via-[#172235] dark:to-[#161C31]',
    render: () => (
      <div className="space-y-3">
        <div className="rounded-[20px] bg-[#1A2138] text-white p-4 shadow-[0_12px_28px_-10px_rgba(26,33,56,0.45)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-white/65">Monthly Cashflow</span>
            <span className="num px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[10.5px] font-bold">
              +38% saved
            </span>
          </div>
          <div className="num text-[24px] font-bold tracking-[-0.03em] leading-none">₹76,466</div>
          <div className="flex items-center gap-3 text-[11px] num text-white/75">
            <span>In ₹59.7k</span>
            <span>·</span>
            <span>Out ₹36.7k</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-[16px] bg-white dark:bg-[#1A2138] p-3 border border-[#EEF0F6] dark:border-[#28324E]">
            <Wallet className="w-4 h-4 text-[#5B67F1] mb-1.5" />
            <div className="num text-[14px] font-bold text-[#1A2138] dark:text-white">Khata</div>
            <div className="text-[10.5px] text-[#8E95A9]">Clean party ledger</div>
          </div>
          <div className="rounded-[16px] bg-white dark:bg-[#1A2138] p-3 border border-[#EEF0F6] dark:border-[#28324E]">
            <TrendingUp className="w-4 h-4 text-emerald-500 mb-1.5" />
            <div className="num text-[14px] font-bold text-[#1A2138] dark:text-white">+14.2%</div>
            <div className="text-[10.5px] text-[#8E95A9]">SIP &amp; IPO tracker</div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'habits',
    badge: 'Consistency',
    title: 'Habits, Health & Calendar',
    accent: 'text-amber-600',
    bg: 'from-[#FFFBEB] via-[#FFFDF5] to-white dark:from-[#2C241B] dark:via-[#1B2235] dark:to-[#161C31]',
    render: () => (
      <div className="space-y-3">
        <div className="rounded-[20px] bg-white dark:bg-[#1A2138] p-3.5 border border-[#EEF0F6] dark:border-[#28324E] space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#1A2138] dark:text-white">
              <Flame className="w-4 h-4 text-amber-500" /> Active Streak
            </span>
            <span className="num px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
              18 days
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <div
                key={`${d}-${i}`}
                className={`h-7 rounded-lg flex items-center justify-center text-[10.5px] font-bold ${
                  i < 6
                    ? 'bg-[#5B67F1] text-white'
                    : 'bg-[#EEF0F6] dark:bg-[#28324E] text-[#8E95A9]'
                }`}
              >
                {d}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[16px] bg-white dark:bg-[#1A2138] p-3 border border-[#EEF0F6] dark:border-[#28324E] flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#EEF0FF] dark:bg-[#5B67F1]/20 text-[#5B67F1] inline-flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-[12.5px] font-bold text-[#1A2138] dark:text-white">Google Calendar Sync</div>
            <div className="text-[10.5px] text-[#8E95A9]">Tasks, meetings &amp; SIP dates</div>
          </div>
          <Sparkles className="w-4 h-4 text-[#5B67F1] shrink-0 ml-auto" />
        </div>
      </div>
    ),
  },
];

const MobileOnboarding = () => {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const touchStartX = useRef(0);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (delta < -42 && index < SLIDES.length - 1) {
      Haptics.selection();
      setIndex((i) => i + 1);
    } else if (delta > 42 && index > 0) {
      Haptics.selection();
      setIndex((i) => i - 1);
    }
  };

  const slide = SLIDES[index];

  return (
    <div
      className="md:hidden min-h-[100dvh] w-full flex flex-col justify-between px-6 pt-safe pb-safe relative overflow-hidden bg-white dark:bg-[#0F1423]"
      style={{
        backgroundImage:
          'radial-gradient(36rem 24rem at 92% -4%, rgba(91, 103, 241, 0.16), transparent 62%), radial-gradient(24rem 18rem at 8% 12%, rgba(238, 240, 255, 0.9), transparent 60%)',
      }}
    >
      {/* Top Bar: App Icon Badge + Subtle Skip */}
      <div className="flex items-center justify-between pt-2">
        <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#5B67F1] to-[#7579F7] text-white inline-flex items-center justify-center shadow-[0_10px_22px_-6px_rgba(91,103,241,0.5)]">
          <LayoutGrid className="w-5 h-5" strokeWidth={2.2} />
        </div>
        <Link
          to="/login"
          onClick={() => Haptics.light()}
          className="px-3 py-1.5 rounded-full text-[13px] font-semibold text-[#6B7280] dark:text-[#9CA3B8] hover:text-[#1A2138] tap-scale"
        >
          Skip
        </Link>
      </div>

      {/* Hero Copy */}
      <div className="pt-5 space-y-2.5">
        <h1 className="text-[34px] font-extrabold tracking-[-0.035em] leading-[1.08] text-[#1A2138] dark:text-white">
          Your Life,
          <br />
          <span className="text-[#5B67F1] dark:text-[#8189FA]">Organized</span>
          <br />
          in One Place
        </h1>
        <p className="text-[14px] text-[#6B7280] dark:text-[#9CA3B8] leading-relaxed max-w-[300px]">
          Track goals, manage tasks, and master your finances — all in one calm dashboard.
        </p>
      </div>

      {/* Interactive 3-Slide Preview Carousel */}
      <div
        className="my-5 flex-1 flex flex-col justify-center"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <AnimatePresence mode="wait">
          <Motion.div
            key={slide.id}
            initial={{ opacity: 0, x: 18, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -18, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className={`rounded-[28px] p-4 border border-[#EEF0F6] dark:border-[#28324E] bg-gradient-to-br ${slide.bg} shadow-[0_14px_34px_-12px_rgba(26,33,56,0.1)]`}
          >
            <div className="flex items-center justify-between mb-3 px-0.5">
              <span className={`text-[10.5px] font-bold uppercase tracking-[0.08em] ${slide.accent}`}>
                {slide.badge}
              </span>
              <span className="text-[11px] font-semibold text-[#6B7280] dark:text-[#9CA3B8]">
                {slide.title}
              </span>
            </div>
            {slide.render()}
          </Motion.div>
        </AnimatePresence>

        {/* Animated Pill Pagination Dots */}
        <div className="flex items-center justify-center gap-2 mt-4" role="tablist" aria-label="Onboarding slides">
          {SLIDES.map((s, i) => {
            const active = i === index;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Slide ${i + 1}: ${s.title}`}
                onClick={() => { Haptics.selection(); setIndex(i); }}
                className={`h-2 rounded-full transition-all duration-200 ${
                  active ? 'w-6 bg-[#5B67F1]' : 'w-2 bg-[#D6DAF0] dark:bg-[#2F3B5C]'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Bottom Sticky CTA Dock */}
      <div className="space-y-3.5 pb-4">
        <button
          type="button"
          onClick={() => { Haptics.medium(); navigate('/signup'); }}
          className="w-full h-[54px] rounded-full bg-[#1A2138] dark:bg-[#5B67F1] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_12px_28px_-8px_rgba(26,33,56,0.38)] tap-scale"
        >
          <span>Get Started</span>
          <ArrowRight className="w-[18px] h-[18px]" strokeWidth={2.4} />
        </button>

        <p className="text-center text-[13px] text-[#6B7280] dark:text-[#9CA3B8]">
          Already have an account?{' '}
          <Link
            to="/login"
            onClick={() => Haptics.light()}
            className="font-bold text-[#5B67F1] dark:text-[#8189FA]"
          >
            Log In
          </Link>
        </p>
      </div>
    </div>
  );
};

export default MobileOnboarding;
