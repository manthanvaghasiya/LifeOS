import React from 'react';

const Shimmer = ({ className = '' }) => (
  <div className={`bg-subtle/90 rounded-xl animate-pulse ${className}`} />
);

const AssetSkeleton = () => {
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 lg:pb-10 space-y-5" aria-busy="true" aria-label="Loading investments">
      {/* Header Skeleton */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Shimmer className="h-3.5 w-28 rounded-full" />
          <Shimmer className="h-7 w-52 rounded-xl" />
        </div>
        <Shimmer className="h-10 w-28 rounded-xl shrink-0" />
      </div>

      {/* Mobile Skeleton (< lg) — 1:1 mirror of Portfolio Hero + Pill Rail + Groww Cards */}
      <div className="lg:hidden space-y-4">
        <div className="rounded-[26px] bg-accent/20 animate-pulse p-5 space-y-4 min-h-[176px]">
          <div className="space-y-2">
            <Shimmer className="h-3 w-36 rounded-full bg-white/30" />
            <Shimmer className="h-9 w-44 rounded-xl bg-white/30" />
            <Shimmer className="h-5 w-48 rounded-full bg-white/25" />
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/15">
            <Shimmer className="h-12 w-full rounded-2xl bg-white/20" />
            <Shimmer className="h-12 w-full rounded-2xl bg-white/20" />
          </div>
        </div>

        {/* Snap-scroll Tab Pills */}
        <div className="flex gap-2 overflow-hidden">
          {[96, 76, 120, 72].map((w, i) => (
            <Shimmer key={i} className="h-11 rounded-full shrink-0" style={{ width: w }} />
          ))}
        </div>

        {/* Broker Chips */}
        <div className="flex gap-2 overflow-hidden">
          {[56, 76, 98, 64].map((w, i) => (
            <Shimmer key={i} className="h-10 rounded-full shrink-0" style={{ width: w }} />
          ))}
        </div>

        {/* Holding Cards */}
        <div className="rounded-2xl bg-surface border border-line divide-y divide-line overflow-hidden">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-4 flex items-center justify-between gap-3">
              <div className="space-y-2 flex-1">
                <Shimmer className="h-4 w-40 rounded-md" />
                <Shimmer className="h-3 w-28 rounded-md" />
              </div>
              <div className="space-y-2 flex flex-col items-end">
                <Shimmer className="h-4 w-20 rounded-md" />
                <Shimmer className="h-3.5 w-16 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Desktop Skeleton (lg+) */}
      <div className="hidden lg:block space-y-5">
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bento-card p-5 space-y-3 min-h-[112px]">
              <Shimmer className="h-3.5 w-28 rounded-md" />
              <Shimmer className="h-7 w-32 rounded-lg" />
              <Shimmer className="h-3 w-24 rounded-md" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-6 bento-card p-5 h-56" />
          <div className="col-span-6 bento-card p-5 h-56" />
        </div>
        <div className="bento-card p-5 h-80" />
      </div>
    </div>
  );
};

export default AssetSkeleton;
