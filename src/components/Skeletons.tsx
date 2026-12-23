export function FeedSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-[24px] overflow-hidden shadow-[var(--shadow-soft)]"
        >
          <div className="aspect-[4/3] w-full skeleton-shimmer" />
          <div className="p-4 space-y-3">
            <div className="h-5 w-3/4 rounded-lg skeleton-shimmer" />
            <div className="h-3.5 w-1/2 rounded-lg skeleton-shimmer" />
            <div className="flex items-center justify-between pt-2">
              <div className="h-9 w-24 rounded-xl skeleton-shimmer" />
              <div className="h-9 w-20 rounded-xl skeleton-shimmer" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function LatestStripSkeleton() {
  return (
    <div className="flex gap-3 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="w-28 shrink-0 space-y-2">
          <div className="w-28 h-24 rounded-2xl skeleton-shimmer" />
          <div className="h-3 w-20 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function AdminSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading admin records">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-[24px] p-5 shadow-[var(--shadow-soft)] flex flex-col sm:flex-row gap-4">
          <div className="w-full sm:w-28 h-32 sm:h-28 rounded-2xl skeleton-shimmer shrink-0" />
          <div className="flex-1 space-y-3">
            <div className="h-5 w-2/3 rounded-lg skeleton-shimmer" />
            <div className="h-4 w-1/2 rounded-lg skeleton-shimmer" />
            <div className="h-9 w-48 rounded-xl skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}
