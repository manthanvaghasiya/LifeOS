import React from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import OfflineSyncPill from '../../../ui/OfflineSyncPill';
import { Haptics } from '../../../../utils/haptics';

const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning,';
  if (hour < 17) return 'Good Afternoon,';
  return 'Good Evening,';
};

const MobileHeader = ({ user, unreadCount = 0, onOpenAlerts }) => {
  const firstName = user?.name && user.name !== 'User'
    ? user.name.trim().split(' ')[0]
    : 'there';
  const initial = firstName.charAt(0).toUpperCase();

  return (
    <header className="flex items-center justify-between gap-3 pt-1">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-medium text-[#6B7280] dark:text-[#9CA3B8]">
            {getTimeGreeting()}
          </span>
          <OfflineSyncPill variant="dot" />
        </div>
        <h1 className="text-[22px] font-extrabold tracking-[-0.025em] text-[#1A2138] dark:text-white leading-tight truncate">
          {firstName}{' '}
          <span aria-hidden="true" className="inline-block">👋</span>
        </h1>
        <p className="text-[12px] text-[#8E95A9] dark:text-[#7C86A2] mt-0.5 truncate">
          Here&apos;s what&apos;s happening today
        </p>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => { Haptics.light(); onOpenAlerts?.(); }}
          aria-label="Open smart alerts"
          className="relative w-10 h-10 rounded-full bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] shadow-[0_6px_18px_-6px_rgba(26,33,56,0.12)] inline-flex items-center justify-center text-[#1A2138] dark:text-white tap-scale"
        >
          <Bell className="w-[18px] h-[18px]" strokeWidth={2} />
          {unreadCount > 0 && (
            <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#FB7185] ring-2 ring-white dark:ring-[#1A2138]" />
          )}
        </button>

        <Link
          to="/settings"
          onClick={() => Haptics.light()}
          aria-label="Open profile and settings"
          className="w-10 h-10 rounded-full bg-gradient-to-br from-[#5B67F1] to-[#7579F7] text-white font-bold text-[15px] inline-flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(91,103,241,0.5)] overflow-hidden tap-scale"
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
