import React from 'react';
import { Sun, Moon, Sparkles, Mic } from 'lucide-react';
import { Haptics } from '../../utils/haptics';

/**
 * DailySpeedDock — Ultra-compact 1-tap launch strip for both Desktop & Mobile Home:
 * 1) Morning Briefing / Night Check-In wizard trigger
 * 2) Jarvis Voice trigger
 * 3) AI Multi-Add trigger
 */
const DailySpeedDock = ({
  uncheckedCount = 0,
  onOpenCheckin,
  onOpenAiCapture,
  mobile = false,
}) => {
  const isEvening = new Date().getHours() >= 17;

  return (
    <div
      className={
        mobile
          ? 'px-5'
          : 'bento-card px-4 py-3 flex items-center justify-between gap-3 flex-wrap'
      }
    >
      {/* Primary Speed Actions */}
      <div className={`flex items-center gap-2 ${mobile ? 'w-full' : 'shrink-0'}`}>
        <button
          type="button"
          onClick={() => { Haptics.light(); onOpenCheckin(isEvening ? 'night' : 'morning'); }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1A2138] dark:bg-[#5B67F1] text-white font-semibold shadow-sm transition-transform active:scale-95 ${
            mobile ? 'flex-1 h-10 px-3.5 text-[12.5px]' : 'h-9 px-3.5 text-[12.5px]'
          }`}
        >
          {isEvening ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          <span>{isEvening ? 'Night Check-In' : 'Morning Briefing'}</span>
          {uncheckedCount > 0 && (
            <span className="num px-1.5 py-[1px] rounded-full bg-white/20 text-[10.5px] font-bold">
              {uncheckedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            Haptics.medium();
            window.dispatchEvent(new Event('lifeos-open-jarvis'));
          }}
          title="Jarvis Hands-Free Voice Mode (Alt+J)"
          className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#5B67F1] to-[#0EA5E9] text-white font-semibold shadow-[0_8px_18px_-6px_rgba(91,103,241,0.55)] transition-transform active:scale-95 shrink-0 ${
            mobile ? 'h-10 px-3.5 text-[12.5px]' : 'h-9 px-3.5 text-[12.5px]'
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Jarvis</span>
        </button>

        <button
          type="button"
          onClick={() => { Haptics.light(); onOpenAiCapture(); }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-white dark:bg-[#1E2538] border border-[#0B0F19]/[0.08] dark:border-white/[0.1] text-[#0B0F19] dark:text-white font-semibold shadow-xs transition-transform active:scale-95 hover:border-accent/50 ${
            mobile ? 'h-10 px-3 text-[12px] shrink-0' : 'h-9 px-3.5 text-[12.5px]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-accent" />
          <span>AI Add</span>
        </button>
      </div>
    </div>
  );
};

export default DailySpeedDock;
