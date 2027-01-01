import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Eye, EyeOff } from 'lucide-react';
import OfflineSyncPill from '../../../ui/OfflineSyncPill';
import { Haptics } from '../../../../utils/haptics';

const getShortGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  return 'Evening';
};

const getDateEyebrow = () => {
  const now = new Date();
  const weekday = now.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase();
  const day = now.toLocaleDateString('en-IN', { day: '2-digit' });
  const month = now.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase();
  return `${weekday}, ${day} ${month}`;
};

const MobileHeader = ({
  user,
  unreadCount = 0,
  privacyBlur = false,
  onTogglePrivacy,
  onOpenAlerts,
}) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const firstName = user?.name && user.name !== 'User'
    ? user.name.trim().split(' ')[0]
    : 'there';
  const initial = firstName.charAt(0).toUpperCase();
  const level = Number(user?.level) || 1;

  return (
    <header
      className={`sticky top-0 z-30 flex items-center justify-between gap-2 min-[400px]:gap-3 px-4 min-[400px]:px-5 pb-2.5 transition-[background-color,border-color,box-shadow] duration-200 ${
        scrolled
          ? 'bg-[#F4F5F8]/88 dark:bg-[#0B0F19]/88 backdrop-blur-2xl border-b border-[#0B0F19]/[0.06] dark:border-white/[0.08] shadow-[0_10px_24px_-16px_rgba(11,15,25,0.2)]'
          : 'bg-[#F4F5F8] dark:bg-[#0B0F19] border-b border-transparent'
      }`}
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 min-[400px]:gap-2">
          <span className="num text-[10.5px] min-[400px]:text-[11px] font-semibold tracking-[0.08em] uppercase text-ink-muted whitespace-nowrap">
            {getDateEyebrow()}
          </span>
          <span className="num px-1.5 py-[1px] rounded-full bg-[#0B0F19]/[0.06] dark:bg-white/[0.1] text-[10px] font-bold text-[#0B0F19]/70 dark:text-white/80 shrink-0">
            LV {level}
          </span>
          <OfflineSyncPill variant="dot" />
        </div>
        <h1 className="text-[19px] min-[390px]:text-[21px] min-[420px]:text-[23px] font-bold tracking-[-0.035em] text-[#0B0F19] dark:text-white leading-tight truncate mt-0.5">
          {getShortGreeting()}, {firstName}
        </h1>
      </div>

      <div className="flex items-center gap-1.5 min-[400px]:gap-2 shrink-0">
        <button
          type="button"
          onClick={() => { Haptics.selection(); onTogglePrivacy?.(); }}
          aria-label={privacyBlur ? 'Show amounts' : 'Hide amounts'}
          className="w-9 h-9 min-[400px]:w-[38px] min-[400px]:h-[38px] rounded-full bg-white dark:bg-[#141926] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(11,15,25,0.03)] inline-flex items-center justify-center text-[#0B0F19] dark:text-white transition-transform duration-150 ease-out active:scale-[0.94]"
        >
          {privacyBlur ? (
            <EyeOff className="w-[16px] h-[16px] min-[400px]:w-[17px] min-[400px]:h-[17px]" strokeWidth={2} />
          ) : (
            <Eye className="w-[16px] h-[16px] min-[400px]:w-[17px] min-[400px]:h-[17px]" strokeWidth={2} />
          )}
        </button>

        <button
          type="button"
          onClick={() => { Haptics.light(); onOpenAlerts?.(); }}
          aria-label="Open smart alerts"
          className="relative w-9 h-9 min-[400px]:w-[38px] min-[400px]:h-[38px] rounded-full bg-white dark:bg-[#141926] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(11,15,25,0.03)] inline-flex items-center justify-center text-[#0B0F19] dark:text-white transition-transform duration-150 ease-out active:scale-[0.94]"
        >
          <Bell className="w-[16px] h-[16px] min-[400px]:w-[17px] min-[400px]:h-[17px]" strokeWidth={2} />
          {unreadCount > 0 && (
            <span className="absolute top-[7px] right-[7px] min-[400px]:right-[8px] w-[7px] h-[7px] rounded-full bg-[#EF4444] ring-[1.5px] ring-white dark:ring-[#141926]" />
          )}
        </button>

        <Link
          to="/settings"
          onClick={() => Haptics.light()}
          aria-label="Open profile and settings"
          className="w-9 h-9 min-[400px]:w-[38px] min-[400px]:h-[38px] rounded-full bg-[#0B0F19] dark:bg-white text-white dark:text-[#0B0F19] font-bold text-[13.5px] min-[400px]:text-[14px] inline-flex items-center justify-center border border-black/[0.06] dark:border-white/[0.1] overflow-hidden transition-transform duration-150 ease-out active:scale-[0.94]"
        >
          {user?.avatar ? (
            <img src={user.avatar} alt={firstName} className="w-full h-full object-cover" />
          ) : (
            <span>{initial}</span>
          )}
        </Link>
      </div>
    </header>
  );
};

export default MobileHeader;
