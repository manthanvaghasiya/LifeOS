import React from 'react';
import Skeleton from '../ui/Skeleton';

const HabitsSkeleton = () => (
  <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-10 space-y-5">
    {/* Header */}
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-24 rounded-md" />
        <Skeleton className="h-7 w-32 rounded-xl" />
      </div>
      <Skeleton className="h-10 w-28 rounded-xl" />
    </div>

    {/* Mobile Skeleton (< lg) — Today's Ring Banner + 3-Segment Switcher + Tactile Cards */}
    <div className="lg:hidden space-y-4">
      <div className="rounded-[26px] bg-surface border border-line p-4 flex items-center gap-4">
        <Skeleton className="w-[76px] h-[76px] rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-36 rounded-lg" />
          <Skeleton className="h-3.5 w-28 rounded-md" />
          <div className="flex gap-1.5 pt-0.5">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
        </div>
      </div>

      <Skeleton className="h-[52px] w-full rounded-2xl" />

      <div className="space-y-2.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-2xl bg-surface border border-line p-3.5 flex items-center gap-3">
            <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-36 rounded-md" />
              <div className="flex gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                  <Skeleton key={d} className="w-3.5 h-3.5 rounded-[4px]" />
                ))}
              </div>
            </div>
            <Skeleton className="w-12 h-12 rounded-2xl shrink-0" />
          </div>
        ))}
      </div>
    </div>

    {/* Desktop Skeleton (lg+) — UNTOUCHED */}
    <div className="hidden lg:block space-y-5">
      <div className="grid grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[106px] rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-10 w-80 max-w-full rounded-xl" />
      <div className="grid grid-cols-12 gap-4">
        <Skeleton className="col-span-8 h-[212px] rounded-2xl" />
        <Skeleton className="col-span-4 h-[212px] rounded-2xl" />
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-[228px] rounded-2xl" />
        ))}
      </div>
    </div>
  </div>
);

export default HabitsSkeleton;
