import React from 'react';
import Skeleton from '../ui/Skeleton';

const HealthSkeleton = () => (
  <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-10 space-y-5">
    {/* Header */}
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-28 rounded-md" />
        <Skeleton className="h-7 w-36 rounded-xl" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="hidden lg:block h-9 w-24 rounded-xl" />
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
    </div>

    {/* Mobile Skeleton (< lg) — 2×2 Vital Tiles + Single Chart + Log List */}
    <div className="lg:hidden space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-3xl bg-surface border border-line p-3.5 space-y-3 min-h-[138px]">
            <div className="flex items-center justify-between">
              <Skeleton className="w-8 h-8 rounded-xl" />
              <Skeleton className="w-12 h-7 rounded-full" />
            </div>
            <Skeleton className="h-6 w-16 rounded-lg" />
            <Skeleton className="h-1.5 w-full rounded-full" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-surface border border-line p-4 space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-28 rounded-md" />
          <Skeleton className="h-7 w-20 rounded-full" />
        </div>
        <div className="flex gap-1.5">
          {[64, 68, 72, 72].map((w, i) => (
            <Skeleton key={i} className="h-9 rounded-full" style={{ width: w }} />
          ))}
        </div>
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>

      <Skeleton className="h-12 w-full rounded-2xl" />

      <div className="rounded-2xl bg-surface border border-line divide-y divide-line overflow-hidden">
        {[0, 1, 2].map((i) => (
          <div key={i} className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-4 w-28 rounded-md" />
              <Skeleton className="h-3 w-40 rounded-md" />
            </div>
            <Skeleton className="h-5 w-14 rounded-md" />
          </div>
        ))}
      </div>
    </div>

    {/* Desktop Skeleton (lg+) — UNTOUCHED */}
    <div className="hidden lg:block space-y-5">
      <div className="grid grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[186px] rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-12 gap-4">
        <Skeleton className="col-span-6 h-[328px] rounded-2xl" />
        <Skeleton className="col-span-6 h-[328px] rounded-2xl" />
      </div>
      <Skeleton className="h-[116px] rounded-2xl" />
      <Skeleton className="h-[240px] rounded-2xl" />
    </div>
  </div>
);

export default HealthSkeleton;
