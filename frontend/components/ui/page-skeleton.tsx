import { Card } from "./card";
import { Skeleton } from "./skeleton";

export function MetricCardSkeletonGrid({
  count,
  className = "dashboard-metrics",
}: {
  count: number;
  className?: string;
}) {
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <Card className="dashboard-metric skeleton" key={index}>
          <Skeleton className="metric-skeleton-icon" />
          <div className="metric-copy">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="mt-2 h-6 w-2/3" />
            <Skeleton className="mt-2 h-3 w-1/2" />
          </div>
        </Card>
      ))}
    </div>
  );
}
