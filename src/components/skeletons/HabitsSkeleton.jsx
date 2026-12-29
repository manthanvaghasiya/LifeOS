import React from 'react';
import Skeleton from '../ui/Skeleton';

const HabitsSkeleton = () => (
  <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
    {/* Header */}
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-24 rounded-md" />
        <Skeleton className="h-8 w-44 rounded-xl" />
        <Skeleton className="h-4 w-64 rounded-md" />
      </div>
      <Skeleton className="h-10 w-32 rounded-xl" />
    </div>

    {/* 4-Column KPI Strip */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-[106px] rounded-2xl" />
      ))}
    </div>

    {/* Segmented View Switcher */}
    <Skeleton className="h-10 w-80 max-w-full rounded-xl" />

    {/* Top Heatmap + Momentum Row */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <Skeleton className="lg:col-span-8 h-[212px] rounded-2xl" />
      <Skeleton className="lg:col-span-4 h-[212px] rounded-2xl" />
    </div>

    {/* 3-Column Habit Cards Grid */}
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-[228px] rounded-2xl" />
      ))}
    </div>
  </div>
);

export default HabitsSkeleton;
