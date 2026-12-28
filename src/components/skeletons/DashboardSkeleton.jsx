import React from 'react';

const Shimmer = ({ className = '' }) => (
  <div className={`bg-subtle/90 rounded-xl animate-pulse ${className}`} />
);

/**
 * DashboardSkeleton — exact 1:1 3-row Soft Blue Bento placeholder for zero layout shift (CLS).
 */
const DashboardSkeleton = () => {
  return (
    <div
      className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-24 lg:pb-8 space-y-4 lg:space-y-5"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      {/* Row 1: Greeting + Quick Add Tile + 3 Stat Cards */}
      <div className="grid grid-cols-12 gap-4 lg:gap-5 items-stretch">
        <div className="col-span-12 lg:col-span-4 flex flex-col justify-center gap-2.5 py-2">
          <Shimmer className="h-8 w-44 rounded-2xl" />
          <Shimmer className="h-6 w-64 rounded-xl" />
          <Shimmer className="h-3.5 w-48 rounded-lg mt-1" />
        </div>
        <div className="col-span-12 sm:col-span-4 lg:col-span-2 bento-card p-5 flex sm:flex-col items-center justify-center gap-3 min-h-[84px] sm:min-h-[144px]">
          <Shimmer className="w-12 h-12 rounded-2xl" />
          <Shimmer className="h-3 w-16 rounded-md" />
        </div>
        <div className="col-span-12 sm:col-span-8 lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bento-card p-5 flex flex-col justify-between gap-4 min-h-[144px]">
              <div className="flex items-start justify-between">
                <Shimmer className="w-10 h-10 rounded-2xl" />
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
      <div className="grid grid-cols-12 gap-4 lg:gap-5 items-stretch">
        {[
          'col-span-12 md:col-span-6 lg:col-span-4',
          'col-span-12 md:col-span-6 lg:col-span-4',
          'col-span-12 lg:col-span-4',
        ].map((span, idx) => (
          <div key={idx} className={`${span} bento-card p-5 sm:p-6 space-y-4 min-h-[248px]`}>
            <div className="flex items-center justify-between">
              <Shimmer className="h-5 w-32 rounded-lg" />
              <Shimmer className="h-4 w-12 rounded-md" />
            </div>
            <Shimmer className="h-20 w-full rounded-2xl" />
            <div className="space-y-2.5">
              <Shimmer className="h-10 w-full rounded-xl" />
              <Shimmer className="h-10 w-5/6 rounded-xl" />
            </div>
          </div>
        ))}
      </div>

      {/* Row 3: Today's Progress + Spotlight XP + Right Metrics */}
      <div className="grid grid-cols-12 gap-4 lg:gap-5 items-stretch">
        <div className="col-span-12 lg:col-span-6 bento-card p-5 sm:p-6 space-y-4 min-h-[296px]">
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

        <div className="col-span-12 sm:col-span-4 lg:col-span-2 rounded-3xl bg-accent/20 animate-pulse p-5 flex flex-col justify-between min-h-[240px]">
          <div className="space-y-3">
            <div className="h-5 w-16 rounded-full bg-white/30" />
            <div className="h-8 w-24 rounded-lg bg-white/30" />
            <div className="h-1.5 w-full rounded-full bg-white/25" />
          </div>
          <div className="h-10 w-full rounded-full bg-white/30" />
        </div>

        <div className="col-span-12 sm:col-span-8 lg:col-span-4 flex flex-col gap-4 sm:gap-5">
          <div className="grid grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div key={i} className="bento-card p-4 flex flex-col items-center gap-2.5">
                <Shimmer className="w-16 h-16 rounded-full" />
                <Shimmer className="h-3 w-16 rounded-md" />
                <Shimmer className="h-7 w-full rounded-full" />
              </div>
            ))}
          </div>
          <div className="bento-card p-5 flex-1 flex flex-col justify-between gap-4 min-h-[124px]">
            <Shimmer className="h-10 w-3/4 rounded-xl" />
            <div className="flex gap-2">
              <Shimmer className="h-9 flex-1 rounded-full" />
              <Shimmer className="h-9 flex-1 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardSkeleton;
