import React from 'react';

export interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`animate-pulse rounded-xl bg-gray-200/80 motion-reduce:animate-none ${className}`}
  />
);

export const CategoryCardSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"
  >
    <Skeleton className="h-20 w-20 shrink-0 rounded-xl" />
    <div className="min-w-0 flex-1 space-y-2">
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-3.5 w-full" />
      <Skeleton className="h-3 w-1/3" />
    </div>
  </div>
);

export const ProductCardSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs"
  >
    <Skeleton className="aspect-[4/3] w-full rounded-none" />
    <div className="flex flex-1 flex-col gap-3 p-4">
      <Skeleton className="h-3 w-1/4" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-4 w-2/3" />
      <div className="mt-auto space-y-3 pt-2">
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    </div>
  </div>
);

export const ProductDetailSkeleton: React.FC = () => (
  <div aria-hidden="true" className="grid grid-cols-1 gap-10 lg:grid-cols-12">
    <div className="lg:col-span-6 space-y-4">
      <Skeleton className="aspect-square w-full max-w-xl rounded-2xl" />
      <div className="flex gap-3">
        {Array.from({ length: 4 }, (_, idx) => (
          <Skeleton key={idx} className="h-20 w-20 shrink-0 rounded-xl" />
        ))}
      </div>
    </div>
    <div className="lg:col-span-6 space-y-5">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-9 w-3/4" />
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  </div>
);
