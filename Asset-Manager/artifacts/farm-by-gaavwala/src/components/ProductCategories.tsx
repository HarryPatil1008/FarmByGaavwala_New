import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useLocation } from "wouter";
import { ArrowRight } from "lucide-react";

type Category = {
  id: number;
  name: string;
  slug: string;
  emoji: string | null;
  description: string | null;
};

const PALETTES = [
  { bg: "from-amber-50 to-amber-100",     border: "border-amber-200/70",   accent: "bg-amber-500",   text: "text-amber-700",   hover: "hover:border-amber-300" },
  { bg: "from-red-50 to-orange-100",      border: "border-orange-200/70",  accent: "bg-orange-500",  text: "text-orange-700",  hover: "hover:border-orange-300" },
  { bg: "from-yellow-50 to-amber-100",    border: "border-yellow-200/70",  accent: "bg-yellow-500",  text: "text-yellow-700",  hover: "hover:border-yellow-300" },
  { bg: "from-lime-50 to-green-100",      border: "border-green-200/70",   accent: "bg-green-500",   text: "text-green-700",   hover: "hover:border-green-300" },
  { bg: "from-emerald-50 to-teal-100",    border: "border-emerald-200/70", accent: "bg-emerald-500", text: "text-emerald-700", hover: "hover:border-emerald-300" },
  { bg: "from-orange-50 to-amber-100",    border: "border-amber-200/70",   accent: "bg-amber-600",   text: "text-amber-700",   hover: "hover:border-amber-300" },
  { bg: "from-yellow-50 to-orange-100",   border: "border-orange-200/70",  accent: "bg-orange-400",  text: "text-orange-700",  hover: "hover:border-orange-300" },
  { bg: "from-green-50 to-lime-100",      border: "border-lime-200/70",    accent: "bg-lime-500",    text: "text-lime-700",    hover: "hover:border-lime-300" },
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45 } },
};

async function fetchCategories(): Promise<Category[]> {
  const res = await fetch("/api/categories");
  if (!res.ok) throw new Error("Failed to fetch categories");
  return res.json();
}

export default function ProductCategories() {
  const [, navigate] = useLocation();
  const { data: categories = [], isLoading } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    staleTime: 10_000,
    refetchInterval: 30_000,
  });

  return (
    <section
      id="categories"
      data-testid="categories-section"
      className="section-pad bg-background"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-14"
        >
          <span className="inline-flex items-center gap-2 text-amber-600 text-xs font-bold tracking-[0.2em] uppercase mb-4">
            <span className="w-8 h-px bg-amber-400 inline-block" />
            What We Offer
            <span className="w-8 h-px bg-amber-400 inline-block" />
          </span>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-green-900 mt-2 mb-4">
            Shop by Category
          </h2>
          <p className="text-stone-500 max-w-lg mx-auto text-base leading-relaxed">
            From mountain spices to coastal banana chips — every category tells a story of tradition, purity, and honest Indian craftsmanship.
          </p>
        </motion.div>

        {isLoading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-3xl border-2 border-stone-100 bg-stone-50 p-6 animate-pulse">
                <div className="w-16 h-16 rounded-2xl bg-stone-200 mb-5" />
                <div className="h-4 bg-stone-200 rounded w-3/4 mb-2" />
                <div className="h-3 bg-stone-100 rounded w-full mb-1" />
                <div className="h-3 bg-stone-100 rounded w-2/3" />
              </div>
            ))}
          </div>
        )}

        {!isLoading && categories.length === 0 && (
          <div className="text-center py-16 text-stone-400">
            <div className="text-5xl mb-3">🌾</div>
            <p className="font-serif text-lg text-green-900 mb-1">No categories yet</p>
            <p className="text-sm">The admin will add categories soon.</p>
          </div>
        )}

        {!isLoading && categories.length > 0 && (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5"
            data-testid="categories-grid"
          >
            {categories.map((cat, i) => {
              const palette = PALETTES[i % PALETTES.length];
              return (
                <motion.button
                  key={cat.id}
                  onClick={() => navigate(`/category/${cat.slug}`)}
                  variants={itemVariants}
                  whileHover={{ y: -6, transition: { duration: 0.2 } }}
                  className={`group cursor-pointer rounded-3xl border-2 ${palette.border} ${palette.hover} bg-gradient-to-br ${palette.bg} p-5 md:p-6 transition-all duration-250 hover:shadow-xl hover:shadow-stone-200/80 text-left w-full relative overflow-hidden`}
                  data-testid={`category-card-${cat.slug}`}
                >
                  <div className={`absolute top-0 right-0 w-24 h-24 rounded-full ${palette.accent} opacity-[0.08] -translate-y-8 translate-x-8 group-hover:opacity-[0.14] transition-opacity duration-300`} />

                  <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center mb-5 text-3xl group-hover:scale-110 transition-transform duration-200 border border-white/60">
                    {cat.emoji ?? "🛒"}
                  </div>

                  <h3 className="font-bold text-green-900 text-sm md:text-base leading-tight mb-1.5">
                    {cat.name}
                  </h3>
                  <p className="text-stone-500 text-xs leading-snug mb-4">
                    {cat.description ?? "Pure, natural & traditional"}
                  </p>

                  <div className={`inline-flex items-center gap-1 text-[11px] font-bold ${palette.text} group-hover:gap-2 transition-all duration-200`}>
                    Explore
                    <ArrowRight className="w-3 h-3" />
                  </div>
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </div>
    </section>
  );
}
