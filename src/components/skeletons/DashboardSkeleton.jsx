import React from 'react';

const Shimmer = ({ className = '' }) => (
  <div className={`bg-subtle/90 rounded-xl animate-pulse ${className}`} />
);

/**
 * DashboardSkeleton — exact 1:1 geometry match for the mobile Cred/Wallet home feed (`< lg`)
 * and the 4-row desktop Soft Blue Bento command center (`lg+`) for zero layout shift (CLS = 0).
 */
const DashboardSkeleton = () => {
  return (
    <>
      {/* Phone Skeleton (< 768px / md:hidden) — 1:1 mirror of FlutterMobileDashboard */}
      <div
        className="md:hidden min-h-[100dvh] bg-[#F5F6FA] dark:bg-[#0F1423] px-4 pt-safe pb-28 space-y-5"
        aria-busy="true"
        aria-label="Loading dashboard"
      >
        {/* Greeting + Bell + Avatar */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="space-y-1.5">
            <Shimmer className="h-3 w-24 rounded-full" />
            <Shimmer className="h-7 w-32 rounded-xl" />
            <Shimmer className="h-2.5 w-40 rounded-full" />
          </div>
          <div className="flex items-center gap-2.5">
            <Shimmer className="w-10 h-10 rounded-full" />
            <Shimmer className="w-10 h-10 rounded-full" />
          </div>
        </div>

        {/* Hero Daily Progress Ring Card */}
        <div className="rounded-[24px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-5 flex items-center gap-4">
          <Shimmer className="w-[76px] h-[76px] rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <Shimmer className="h-4 w-28 rounded-lg" />
            <Shimmer className="h-3.5 w-36 rounded-md" />
            <Shimmer className="h-3 w-44 rounded-md" />
          </div>
        </div>

        {/* 2x2 KPI Grid */}
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="rounded-[20px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-4 flex items-center gap-3">
              <Shimmer className="w-[38px] h-[38px] rounded-2xl shrink-0" />
              <div className="flex-1 space-y-1.5">
                <Shimmer className="h-2.5 w-14 rounded-md" />
                <Shimmer className="h-5 w-12 rounded-lg" />
              </div>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="space-y-3">
          <Shimmer className="h-4 w-28 rounded-lg" />
          <div className="grid grid-cols-4 gap-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-[20px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] py-3.5 flex flex-col items-center gap-2">
                <Shimmer className="w-10 h-10 rounded-[14px]" />
                <Shimmer className="h-2.5 w-10 rounded-md" />
              </div>
            ))}
          </div>
          <div className="flex gap-2 overflow-hidden">
            {[1, 2, 3, 4].map((i) => (
              <Shimmer key={i} className="h-9 w-20 rounded-full shrink-0" />
            ))}
          </div>
        </div>

        {/* Today's Tasks Preview */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Shimmer className="h-4 w-28 rounded-lg" />
            <Shimmer className="h-3.5 w-12 rounded-md" />
          </div>
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-[18px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] px-4 py-3.5 flex items-center gap-3">
              <Shimmer className="w-6 h-6 rounded-full shrink-0" />
              <div className="flex-1 space-y-1.5">
                <Shimmer className="h-3.5 w-3/5 rounded-md" />
                <Shimmer className="h-2.5 w-20 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tablet Skeleton (768px–1023px) — preserved */}
      <div
        className="hidden md:block lg:hidden px-4 pt-3 pb-24 space-y-4 max-w-lg mx-auto"
        aria-busy="true"
        aria-label="Loading dashboard"
      >
        {/* Greeting + Streak + Customize */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="space-y-1.5">
            <Shimmer className="h-3 w-20 rounded-full" />
            <Shimmer className="h-7 w-32 rounded-xl" />
          </div>
          <div className="flex items-center gap-1.5">
            <Shimmer className="h-9 w-14 rounded-full" />
            <Shimmer className="h-9 w-9 rounded-full" />
          </div>
        </div>

        {/* Hero Balance Card */}
        <div className="rounded-[26px] bg-accent/20 animate-pulse p-5 space-y-4 min-h-[156px]">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <Shimmer className="h-3 w-28 rounded-full bg-white/30" />
              <Shimmer className="h-8 w-40 rounded-xl bg-white/30" />
            </div>
            <Shimmer className="w-10 h-10 rounded-2xl bg-white/25" />
          </div>
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/15">
            <Shimmer className="h-9 w-full rounded-xl bg-white/20" />
            <Shimmer className="h-9 w-full rounded-xl bg-white/20" />
          </div>
        </div>

        {/* Quick Actions Strip */}
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="min-h-[68px] rounded-2xl bg-surface border border-line p-2 flex flex-col items-center justify-center gap-1.5">
              <Shimmer className="w-8 h-8 rounded-xl" />
              <Shimmer className="h-2.5 w-10 rounded-md" />
            </div>
          ))}
        </div>

        {/* Horizontal Snap-Scroll KPI Rail */}
        <div className="-mx-4 px-4 overflow-hidden">
          <div className="flex gap-2.5 w-max">
            {[144, 144, 158].map((w, idx) => (
              <div
                key={idx}
                style={{ width: w }}
                className="bento-card p-3.5 rounded-2xl space-y-3 min-h-[96px]"
              >
                <div className="flex items-center justify-between">
                  <Shimmer className="h-3 w-12 rounded-md" />
                  <Shimmer className="h-4 w-9 rounded-full" />
                </div>
                <Shimmer className="h-5 w-20 rounded-lg" />
                <Shimmer className="h-1.5 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>

        {/* Smart Alert Banner */}
        <div className="bento-card p-3.5 rounded-2xl flex items-center justify-between gap-2.5 border-l-[3px] border-l-accent/40">
          <div className="flex items-center gap-2.5 flex-1">
            <Shimmer className="w-9 h-9 rounded-xl shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Shimmer className="h-2.5 w-16 rounded-md" />
              <Shimmer className="h-3.5 w-36 rounded-md" />
            </div>
          </div>
          <Shimmer className="h-9 w-16 rounded-full shrink-0" />
        </div>

        {/* Today's Segmented Checklist Card */}
        <div className="bento-card p-4 rounded-3xl space-y-3.5">
          <div className="flex items-center justify-between">
            <Shimmer className="h-5 w-16 rounded-lg" />
            <Shimmer className="h-8 w-44 rounded-full" />
          </div>
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-subtle/60 flex items-center gap-3">
                <Shimmer className="w-7 h-7 rounded-full shrink-0 bg-surface" />
                <div className="flex-1 space-y-1.5">
                  <Shimmer className="h-3.5 w-3/5 rounded-md bg-surface" />
                  <Shimmer className="h-2.5 w-2/5 rounded-md bg-surface" />
                </div>
                <Shimmer className="h-5 w-12 rounded-full shrink-0 bg-surface" />
              </div>
            ))}
          </div>
        </div>

        {/* Compact Financial & Portfolio Pulse */}
        <div className="bento-card p-4 rounded-3xl space-y-3">
          <div className="flex items-center justify-between">
            <Shimmer className="h-4 w-44 rounded-md" />
            <Shimmer className="h-8 w-14 rounded-full" />
          </div>
          <Shimmer className="h-2.5 w-full rounded-full" />
          <Shimmer className="h-14 w-full rounded-2xl" />
        </div>
      </div>

      {/* Desktop Skeleton (lg+) — Untouched 1:1 mirror of 4-row Soft Blue Bento */}
      <div
        className="hidden lg:block max-w-[1440px] mx-auto px-6 lg:px-8 pt-6 pb-10 space-y-5"
        aria-busy="true"
        aria-label="Loading dashboard"
      >
        {/* Row 1: Executive Greeting + Quick Add Tile + 3 Equal-Height KPI Cards */}
        <div className="grid grid-cols-12 gap-5 items-stretch">
          <div className="col-span-4 flex flex-col justify-center gap-2.5 py-2">
            <Shimmer className="h-4 w-36 rounded-full" />
            <Shimmer className="h-8 w-56 rounded-2xl" />
            <Shimmer className="h-3.5 w-48 rounded-lg" />
          </div>
          <div className="col-span-2 bento-card p-5 flex flex-col items-center justify-center gap-3 min-h-[144px]">
            <Shimmer className="w-11 h-11 rounded-2xl" />
            <Shimmer className="h-3 w-16 rounded-md" />
          </div>
          <div className="col-span-6 grid grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bento-card p-4 xl:p-5 flex flex-col justify-between gap-4 min-h-[144px]">
                <div className="flex items-start justify-between">
                  <Shimmer className="w-9 h-9 rounded-2xl" />
                  <Shimmer className="w-4 h-4 rounded-md" />
                </div>
                <div className="space-y-2">
                  <Shimmer className="h-3 w-20 rounded-md" />
                  <Shimmer className="h-6 w-28 rounded-lg" />
                  <Shimmer className="h-3 w-24 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Row 2: Smart Alerts + Priority Focus + Weekly Routine */}
        <div className="grid grid-cols-12 gap-5 items-stretch">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="col-span-4 bento-card p-6 space-y-4 min-h-[304px]">
              <div className="flex items-center justify-between">
                <Shimmer className="h-5 w-32 rounded-lg" />
                <Shimmer className="h-4 w-14 rounded-md" />
              </div>
              <Shimmer className="h-16 w-full rounded-2xl" />
              <div className="space-y-2.5">
                <Shimmer className="h-12 w-full rounded-xl" />
                <Shimmer className="h-12 w-5/6 rounded-xl" />
              </div>
            </div>
          ))}
        </div>

        {/* Row 3: Today's Progress + Spotlight XP Ring + Right Metrics */}
        <div className="grid grid-cols-12 gap-5 items-stretch">
          <div className="col-span-6 bento-card p-6 space-y-4 min-h-[344px]">
            <div className="flex items-center justify-between">
              <Shimmer className="h-5 w-36 rounded-lg" />
              <Shimmer className="h-7 w-40 rounded-full" />
            </div>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Shimmer className="w-8 h-8 rounded-xl shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Shimmer className="h-3.5 w-3/5 rounded-md" />
                  <Shimmer className="h-1.5 w-full rounded-full" />
                </div>
              </div>
            ))}
          </div>

          <div className="col-span-2 rounded-3xl bg-accent/20 animate-pulse p-5 flex flex-col items-center justify-between min-h-[344px]">
            <Shimmer className="h-5 w-16 rounded-full bg-white/30" />
            <div className="w-[84px] h-[84px] rounded-full bg-white/25" />
            <div className="w-full space-y-3">
              <Shimmer className="h-6 w-20 rounded-lg bg-white/25" />
              <Shimmer className="h-10 w-full rounded-full bg-white/30" />
            </div>
          </div>

          <div className="col-span-4 flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-4">
              {[1, 2].map((i) => (
                <div key={i} className="bento-card p-4 flex flex-col items-center gap-2.5">
                  <Shimmer className="w-[72px] h-[72px] rounded-full" />
                  <Shimmer className="h-3 w-16 rounded-md" />
                  <Shimmer className="h-7 w-full rounded-full" />
                </div>
              ))}
            </div>
            <div className="bento-card p-5 flex-1 flex flex-col justify-between gap-4 min-h-[140px]">
              <Shimmer className="h-10 w-3/4 rounded-xl" />
              <div className="flex gap-2">
                <Shimmer className="h-9 flex-1 rounded-full" />
                <Shimmer className="h-9 flex-1 rounded-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Row 4 (Desktop): Financial Pulse Charts */}
        <div className="grid grid-cols-12 gap-5 items-stretch">
          <div className="col-span-7 bento-card p-6 space-y-4 min-h-[388px]">
            <div className="flex items-center justify-between">
              <Shimmer className="h-5 w-36 rounded-lg" />
              <Shimmer className="h-7 w-48 rounded-full" />
            </div>
            <Shimmer className="h-[300px] w-full rounded-2xl" />
          </div>
          <div className="col-span-5 bento-card p-6 space-y-4 min-h-[388px]">
            <Shimmer className="h-5 w-28 rounded-lg" />
            <div className="flex items-center gap-6 pt-4">
              <Shimmer className="w-[180px] h-[180px] rounded-full shrink-0" />
              <div className="flex-1 space-y-2.5">
                <Shimmer className="h-8 w-full rounded-xl" />
                <Shimmer className="h-8 w-full rounded-xl" />
                <Shimmer className="h-8 w-4/5 rounded-xl" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default DashboardSkeleton;
