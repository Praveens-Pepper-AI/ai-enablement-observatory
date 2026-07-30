import { Skeleton } from "@/components/ui/primitives";

/** Route-level loading state, shown while a page's data resolves. */
export default function Loading() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading">
      <div className="space-y-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-6 w-96 max-w-full" />
        <Skeleton className="h-4 w-full max-w-3xl" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-32 rounded-card" />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Skeleton className="h-[420px] rounded-card" />
        <div className="space-y-4">
          <Skeleton className="h-52 rounded-card" />
          <Skeleton className="h-52 rounded-card" />
        </div>
      </div>

      <span className="sr-only">Loading dashboard data</span>
    </div>
  );
}
