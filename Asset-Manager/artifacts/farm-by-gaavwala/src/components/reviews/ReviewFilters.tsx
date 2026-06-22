import type { ReviewFilters } from "@/hooks/useReviews";

type Props = {
  filters: ReviewFilters;
  onChange: (f: Partial<ReviewFilters>) => void;
};

const FILTER_PILLS: { label: string; key: keyof ReviewFilters; value: unknown }[] = [
  { label: "All", key: "stars", value: undefined },
  { label: "5 ★", key: "stars", value: 5 },
  { label: "4 ★", key: "stars", value: 4 },
  { label: "3 ★", key: "stars", value: 3 },
  { label: "2 ★", key: "stars", value: 2 },
  { label: "1 ★", key: "stars", value: 1 },
];

const EXTRA_PILLS: { label: string; key: "verifiedOnly" | "withPhotos" | "withVideos" }[] = [
  { label: "✓ Verified", key: "verifiedOnly" },
  { label: "📷 With Photos", key: "withPhotos" },
  { label: "🎥 With Videos", key: "withVideos" },
];

const SORT_OPTIONS: { label: string; value: ReviewFilters["sortBy"] }[] = [
  { label: "Most Recent", value: "recent" },
  { label: "Oldest First", value: "oldest" },
  { label: "Highest Rating", value: "highest" },
  { label: "Lowest Rating", value: "lowest" },
  { label: "Most Helpful", value: "helpful" },
];

export default function ReviewFilters({ filters, onChange }: Props) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
      <div className="flex flex-wrap gap-2">
        {FILTER_PILLS.map(({ label, value }) => {
          const isActive = (filters.stars ?? undefined) === value;
          return (
            <button
              key={label}
              onClick={() => onChange({ stars: value as number | undefined, page: 1 })}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                isActive
                  ? "bg-green-800 text-white border-green-800 shadow-sm"
                  : "bg-white text-stone-500 border-stone-200 hover:border-green-700 hover:text-green-800"
              }`}
            >
              {label}
            </button>
          );
        })}
        {EXTRA_PILLS.map(({ label, key }) => {
          const isActive = !!filters[key];
          return (
            <button
              key={key}
              onClick={() => onChange({ [key]: !filters[key], page: 1 })}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                isActive
                  ? "bg-green-800 text-white border-green-800 shadow-sm"
                  : "bg-white text-stone-500 border-stone-200 hover:border-green-700 hover:text-green-800"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <select
        value={filters.sortBy ?? "recent"}
        onChange={(e) => onChange({ sortBy: e.target.value as ReviewFilters["sortBy"], page: 1 })}
        className="text-xs font-medium bg-white border border-stone-200 text-stone-600 rounded-lg px-3 py-2 focus:outline-none focus:border-green-700 cursor-pointer shrink-0"
      >
        {SORT_OPTIONS.map(({ label, value }) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </div>
  );
}
