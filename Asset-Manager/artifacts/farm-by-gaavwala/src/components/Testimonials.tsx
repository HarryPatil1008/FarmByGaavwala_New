import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star, Quote, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import HomeReviewFlow from "@/components/HomeReviewFlow";

type FeaturedReview = {
  id: number;
  rating: number;
  title: string | null;
  comment: string | null;
  verifiedPurchase: boolean;
  createdAt: string;
  userName: string;
  productName: string | null;
  productEmoji: string | null;
};

const FALLBACK: FeaturedReview[] = [
  {
    id: 1,
    rating: 5,
    title: "The banana chips are simply unreal",
    comment: "I've tried so many banana chip brands but nothing compares to Farm By Gaavwala's Kerala chips. You can actually taste the coconut oil — real, pure, and incredibly crispy. My entire family is hooked. We've been ordering every month for over a year.",
    verifiedPurchase: true,
    createdAt: new Date().toISOString(),
    userName: "Priya Sharma",
    productName: "Kerala Banana Chips",
    productEmoji: "🍌",
  },
  {
    id: 2,
    rating: 5,
    title: "Finally found honest organic ghee",
    comment: "As someone who's been searching for authentic A2 desi ghee for years, I'm so glad I found Gaavwala. The bilona process is genuine, the ghee has that perfect grainy texture and deep aroma. This is the real deal. Worth every rupee.",
    verifiedPurchase: true,
    createdAt: new Date().toISOString(),
    userName: "Rajesh Kumar",
    productName: "A2 Bilona Ghee",
    productEmoji: "🧈",
  },
  {
    id: 3,
    rating: 5,
    title: "My grandmother approved the pickle",
    comment: "That's the highest praise in my house — when my Ammachi (86 years old!) says something tastes like how she used to make it in the village. She tried the mango pickle and smiled. I nearly cried. Order this pickle. Just do it.",
    verifiedPurchase: true,
    createdAt: new Date().toISOString(),
    userName: "Anita Menon",
    productName: "Homestyle Mango Pickle",
    productEmoji: "🫙",
  },
  {
    id: 4,
    rating: 5,
    title: "Premium quality, fast delivery",
    comment: "Ordered the Spice Master Kit as a gift for my sister's wedding. The packaging was premium, the spices were fragrant and clearly fresh-ground. Everyone at the wedding asked where we got the masalas from. Great product, will definitely reorder.",
    verifiedPurchase: true,
    createdAt: new Date().toISOString(),
    userName: "Vikram Singh Rathore",
    productName: "Spice Master Kit",
    productEmoji: "🌶️",
  },
];

const AVATAR_GRADIENTS = [
  "from-rose-400 to-pink-500",
  "from-blue-500 to-indigo-600",
  "from-purple-500 to-violet-600",
  "from-amber-500 to-orange-600",
  "from-emerald-400 to-teal-500",
  "from-cyan-500 to-sky-600",
  "from-fuchsia-500 to-pink-600",
  "from-lime-500 to-green-600",
];

const CARDS_PER_PAGE = 4;

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function Stars({ count }: { count: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${i <= count ? "text-amber-400 fill-amber-400" : "text-stone-200 fill-stone-200"}`}
        />
      ))}
    </div>
  );
}

function ReviewCard({ t, idx, grad }: { t: FeaturedReview; idx: number; grad: string }) {
  return (
    <motion.div
      key={t.id}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -24 }}
      transition={{ duration: 0.35, delay: idx * 0.07 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="group bg-white rounded-3xl border border-stone-100 p-7 hover:shadow-2xl hover:shadow-stone-200/60 transition-all duration-300 relative overflow-hidden"
    >
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 via-green-500 to-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <Quote className="absolute top-5 right-6 w-14 h-14 text-green-900/5" fill="currentColor" />

      <div className="flex items-start gap-3 mb-5">
        <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${grad} flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-md`}>
          {initials(t.userName)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-green-900 text-sm">{t.userName}</div>
          <div className="text-stone-400 text-xs mt-0.5">
            {new Date(t.createdAt ?? Date.now()).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
          </div>
        </div>
        {t.productName && (
          <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-100 px-2.5 py-1.5 rounded-full shrink-0">
            {t.productEmoji && <span className="text-sm">{t.productEmoji}</span>}
            <span className="text-amber-700 text-[10px] font-bold truncate max-w-[100px]">{t.productName}</span>
          </div>
        )}
      </div>

      <Stars count={t.rating} />

      {t.title && (
        <h3 className="font-bold text-green-900 text-base mt-3.5 mb-2.5 leading-snug">
          "{t.title}"
        </h3>
      )}
      <p className="text-stone-500 text-sm leading-relaxed mb-5 line-clamp-4">
        {t.comment}
      </p>

      <div className="flex items-center justify-between pt-4 border-t border-stone-50">
        <div className="flex items-center gap-1.5">
          {t.verifiedPurchase && (
            <>
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="text-xs text-stone-400 font-semibold">Verified Purchase</span>
            </>
          )}
        </div>
        <div className="text-xs text-stone-300 font-medium">Farm By Gaavwala</div>
      </div>
    </motion.div>
  );
}

const AUTOPLAY_DELAY = 5000;

export default function Testimonials() {
  const [reviews, setReviews] = useState<FeaturedReview[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [page, setPage] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    fetch("/api/reviews/featured")
      .then((r) => r.ok ? r.json() : [])
      .then((data: FeaturedReview[]) => {
        setReviews(data);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const cards = loaded && reviews.length >= 2 ? reviews : FALLBACK;
  const totalPages = Math.ceil(cards.length / CARDS_PER_PAGE);
  const pageCards = cards.slice(page * CARDS_PER_PAGE, (page + 1) * CARDS_PER_PAGE);

  const goNext = useCallback(() => {
    setDirection(1);
    setPage((p) => (p + 1) % totalPages);
  }, [totalPages]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setPage((p) => (p - 1 + totalPages) % totalPages);
  }, [totalPages]);

  const resetProgress = useCallback(() => {
    setProgress(0);
    if (progressRef.current) clearInterval(progressRef.current);
    if (!isPaused && totalPages > 1) {
      const tick = 50;
      progressRef.current = setInterval(() => {
        setProgress((p) => Math.min(p + (tick / AUTOPLAY_DELAY) * 100, 100));
      }, tick);
    }
  }, [isPaused, totalPages]);

  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (progressRef.current) clearInterval(progressRef.current);
    if (!isPaused && totalPages > 1) {
      resetProgress();
      intervalRef.current = setInterval(() => {
        setDirection(1);
        setPage((p) => (p + 1) % totalPages);
        setProgress(0);
      }, AUTOPLAY_DELAY);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (progressRef.current) clearInterval(progressRef.current);
    };
  }, [isPaused, totalPages, resetProgress]);

  useEffect(() => {
    resetProgress();
  }, [page]);

  function handleManualNav(action: () => void) {
    if (intervalRef.current) clearInterval(intervalRef.current);
    action();
    if (!isPaused && totalPages > 1) {
      intervalRef.current = setInterval(() => {
        setDirection(1);
        setPage((p) => (p + 1) % totalPages);
        setProgress(0);
      }, AUTOPLAY_DELAY);
    }
  }

  return (
    <section
      id="testimonials"
      data-testid="testimonials-section"
      className="section-pad"
      style={{ background: "linear-gradient(180deg, hsl(152,18%,95%) 0%, hsl(42,35%,97%) 100%)" }}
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
            What People Say
            <span className="w-8 h-px bg-amber-400 inline-block" />
          </span>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-green-900 mt-2 mb-4">
            Loved By Families
          </h2>
          <p className="text-stone-500 max-w-lg mx-auto leading-relaxed">
            Real stories from real customers — people who've made Farm By Gaavwala a part of their kitchen and their hearts.
          </p>
        </motion.div>

        {/* Carousel */}
        <div
          className="relative"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={page}
              initial={{ opacity: 0, x: direction * 60 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -60 }}
              transition={{ duration: 0.35, ease: "easeInOut" }}
              className="grid grid-cols-1 md:grid-cols-2 gap-5"
              data-testid="testimonials-grid"
            >
              {pageCards.map((t, idx) => {
                const grad = AVATAR_GRADIENTS[(page * CARDS_PER_PAGE + idx) % AVATAR_GRADIENTS.length];
                return <ReviewCard key={t.id} t={t} idx={idx} grad={grad} />;
              })}
            </motion.div>
          </AnimatePresence>

          {/* Navigation */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-8">
              <button
                onClick={() => handleManualNav(goPrev)}
                className="w-11 h-11 rounded-full border border-stone-200 bg-white hover:bg-green-800 hover:border-green-800 hover:text-white text-stone-500 flex items-center justify-center transition-all duration-200 shadow-sm hover:shadow-md"
                aria-label="Previous reviews"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {/* Dots + progress */}
              <div className="flex flex-col items-center gap-2">
                <div className="flex items-center gap-2">
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <button
                      key={i}
                      onClick={() => handleManualNav(() => { setDirection(i > page ? 1 : -1); setPage(i); })}
                      className={`rounded-full transition-all duration-200 ${
                        i === page
                          ? "w-6 h-2.5 bg-green-700"
                          : "w-2.5 h-2.5 bg-stone-300 hover:bg-stone-400"
                      }`}
                      aria-label={`Go to page ${i + 1}`}
                    />
                  ))}
                </div>
                {/* Progress bar */}
                <div className="w-20 h-0.5 bg-stone-200 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-green-600 rounded-full"
                    style={{ width: `${isPaused ? progress : progress}%` }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.05, ease: "linear" }}
                  />
                </div>
              </div>

              <button
                onClick={() => handleManualNav(goNext)}
                className="w-11 h-11 rounded-full border border-stone-200 bg-white hover:bg-green-800 hover:border-green-800 hover:text-white text-stone-500 flex items-center justify-center transition-all duration-200 shadow-sm hover:shadow-md"
                aria-label="Next reviews"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Page counter + pause indicator */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-3">
              <p className="text-xs text-stone-400">
                {page + 1} of {totalPages} · {cards.length} reviews
              </p>
              <button
                onClick={() => setIsPaused((p) => !p)}
                className="flex items-center gap-1 text-[10px] text-stone-400 hover:text-stone-600 transition-colors font-semibold"
                aria-label={isPaused ? "Resume auto-play" : "Pause auto-play"}
              >
                {isPaused
                  ? <><Play className="w-3 h-3" /> Resume</>
                  : <><Pause className="w-3 h-3" /> Pause</>
                }
              </button>
            </div>
          )}
        </div>

        {/* Write a Review CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="mt-10 flex flex-col items-center gap-3"
        >
          <p className="text-stone-500 text-sm">Tried our products? We'd love to hear from you.</p>
          <HomeReviewFlow />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="mt-10 rounded-3xl overflow-hidden"
          style={{ background: "linear-gradient(135deg, #1B4332 0%, #2d6a4f 50%, #1a3a28 100%)" }}
          data-testid="testimonials-summary"
        >
          <div className="px-8 py-12 sm:px-12 flex flex-col sm:flex-row items-center justify-center gap-0 sm:gap-0 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
            {[
              { value: "4.8/5", label: "Average Rating", icon: "⭐" },
              { value: "1,200+", label: "Happy Customers", icon: "😊" },
              { value: "98%", label: "Would Recommend", icon: "🙌" },
            ].map((stat, i) => (
              <div key={stat.label} className={`text-center px-10 py-4 sm:py-0 ${i > 0 ? "sm:pl-10" : ""}`}>
                <div className="text-2xl mb-2">{stat.icon}</div>
                <div className="font-serif text-4xl font-bold text-amber-400">{stat.value}</div>
                <div className="text-white/60 text-sm mt-1.5 font-semibold">{stat.label}</div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
