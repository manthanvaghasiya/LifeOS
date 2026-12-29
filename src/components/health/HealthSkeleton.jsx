import React from 'react';
import Skeleton from '../ui/Skeleton';

const HealthSkeleton = () => (
  <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
    {/* Header */}
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-28 rounded-md" />
        <Skeleton className="h-8 w-40 rounded-xl" />
        <Skeleton className="h-4 w-72 max-w-full rounded-md" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="hidden lg:block h-9 w-24 rounded-xl" />
        <Skeleton className="h-10 w-36 rounded-xl" />
      </div>
    </div>

    {/* 4-Column Vital Cards */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-[186px] rounded-2xl" />
      ))}
    </div>

    {/* 2-Column Biometric Trends */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <Skeleton className="lg:col-span-6 h-[328px] rounded-2xl" />
      <Skeleton className="lg:col-span-6 h-[328px] rounded-2xl" />
    </div>

    {/* Quick-Log Bar & Recent Logs Table */}
    <Skeleton className="hidden lg:block h-[116px] rounded-2xl" />
    <Skeleton className="hidden lg:block h-[240px] rounded-2xl" />
  </div>
);

export default HealthSkeleton;
