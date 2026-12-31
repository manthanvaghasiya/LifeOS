import React from 'react';
import { Link } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { Haptics } from '../../../../utils/haptics';

const MotionCircle = Motion.circle;

const DailyProgressCard = ({ done = 0, total = 0 }) => {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (circumference * pct) / 100;

  const message =
    total === 0
      ? 'Add tasks or habits to start tracking today.'
      : pct === 100
      ? 'All done today! Outstanding focus.'
      : pct >= 70
      ? "Keep going! You're doing great!"
      : pct >= 40
      ? 'Solid momentum — keep checking off items.'
      : "Let's knock out the next small win.";

  return (
    <Link
      to="/review"
      onClick={() => Haptics.light()}
      className="w-full rounded-[24px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-5 shadow-[0_10px_28px_-8px_rgba(26,33,56,0.07)] flex items-center gap-4 tap-scale"
    >
      {/* Crisp 76px Animated Progress Ring */}
      <div className="relative w-[76px] h-[76px] shrink-0">
        <svg viewBox="0 0 76 76" className="w-[76px] h-[76px] -rotate-90">
          <circle
            cx="38"
            cy="38"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            className="text-[#EEF0F8] dark:text-[#28324E]"
          />
          <MotionCircle
            cx="38"
            cy="38"
            r={radius}
            fill="none"
            stroke="#5B67F1"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        <span className="num absolute inset-0 flex items-center justify-center text-[16px] font-extrabold text-[#1A2138] dark:text-white tracking-[-0.02em]">
          {pct}%
        </span>
      </div>

      {/* Text Copy */}
      <div className="min-w-0 flex-1 space-y-0.5">
        <h2 className="text-[15px] font-bold text-[#1A2138] dark:text-white leading-snug">
          Daily Progress
        </h2>
        <div className="num text-[13px] font-semibold text-[#5B6278] dark:text-[#A3ACC4]">
          {done} of {total} items done
        </div>
        <p className="text-[11.5px] text-[#8E95A9] dark:text-[#7C86A2] leading-snug">
          {message}
        </p>
      </div>

      <ChevronRight className="w-5 h-5 text-[#8E95A9] shrink-0" />
    </Link>
  );
};

export default DailyProgressCard;
