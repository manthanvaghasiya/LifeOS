import React from 'react';
import Skeleton from '../ui/Skeleton';

const HealthSkeleton = () => (
  <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-10 space-y-5">
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-36 rounded-md" />
        <Skeleton className="h-7 w-56 rounded-xl" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-10 w-36 rounded-xl" />
        <Skeleton className="h-10 w-28 rounded-xl" />
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <Skeleton className="lg:col-span-3 h-[196px] rounded-2xl" />
      <div className="lg:col-span-9 grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[196px] rounded-2xl" />
        ))}
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <Skeleton className="lg:col-span-7 h-[360px] rounded-2xl" />
      <Skeleton className="lg:col-span-5 h-[360px] rounded-2xl" />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <Skeleton className="lg:col-span-6 h-[240px] rounded-2xl" />
      <Skeleton className="lg:col-span-6 h-[240px] rounded-2xl" />
    </div>
  </div>
);

export default HealthSkeleton;
