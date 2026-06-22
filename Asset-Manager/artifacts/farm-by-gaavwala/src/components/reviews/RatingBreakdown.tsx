import { Star } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { RatingBreakdownItem } from "@/hooks/useReviews";

type Props = {
  averageRating: number | null;
  totalCount: number;
  breakdown: RatingBreakdownItem[];
  isLoading?: boolean;
  onFilterStar?: (star: number | undefined) => void;
  activeStar?: number;
};

function StarDisplay({ rating, size = "sm" }: { rating: number; size?: "sm" | "lg" }) {
  const cls = size === "lg" ? "w-6 h-6" : "w-3.5 h-3.5";
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`${cls} ${i <= Math.round(rating) ? "text-amber-400 fill-amber-400" : "text-stone-200 fill-stone-200"}`}
        />
      ))}
    </div>
  );
}

export default function RatingBreakdown({ averageRating, totalCount, breakdown, isLoading, onFilterStar, activeStar }: Props) {
  if (isLoading) {
    return (
      <div className="flex flex-col sm:flex-row gap-6 p-6 bg-amber-50/60 rounded-2xl border border-amber-100">
        <div className="flex flex-col items-center justify-center min-w-[120px]">
          <Skeleton className="h-14 w-20 mb-2" />
          <Skeleton className="h-5 w-28 mb-1" />
          <Skeleton className="h-3 w-16" />
        </div>
        <div className="flex-1 space-y-2">
          {[5, 4, 3, 2, 1].map((s) => (
            <div key={s} className="flex items-center gap-3">
              <Skeleton className="h-4 w-8" />
              <Skeleton className="h-3 flex-1 rounded-full" />
              <Skeleton className="h-4 w-8" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const avg = averageRating ?? 0;

  return (
    <div className="flex flex-col sm:flex-row gap-6 p-6 bg-amber-50/60 rounded-2xl border border-amber-100">
      <div className="flex flex-col items-center justify-center min-w-[120px]">
        <p className="font-serif text-5xl font-bold text-green-900 leading-none mb-2">
          {totalCount > 0 ? avg.toFixed(1) : "—"}
        </p>
        <StarDisplay rating={avg} size="lg" />
        <p className="text-xs text-stone-400 mt-2">
          {totalCount > 0 ? `${totalCount} review${totalCount !== 1 ? "s" : ""}` : "No reviews yet"}
        </p>
      </div>

      <div className="flex-1 space-y-2">
        {breakdown.map(({ star, count, percentage }) => (
          <button
            key={star}
            onClick={() => onFilterStar?.(activeStar === star ? undefined : star)}
            className={`w-full flex items-center gap-3 group rounded-lg px-1 py-0.5 transition-all ${onFilterStar ? "hover:bg-amber-100/50 cursor-pointer" : "cursor-default"} ${activeStar === star ? "bg-amber-100/80 ring-1 ring-amber-300" : ""}`}
          >
            <div className="flex items-center gap-1 w-12 flex-shrink-0">
              <span className="text-xs font-semibold text-stone-600">{star}</span>
              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
            </div>
            <div className="flex-1 h-2.5 bg-stone-200 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-400 transition-all duration-500"
                style={{ width: `${percentage}%` }}
              />
            </div>
            <span className="text-xs text-stone-400 w-10 text-right flex-shrink-0">{count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
