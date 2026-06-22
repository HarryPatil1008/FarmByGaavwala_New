import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Sparkles, Clock, Tag, ArrowRight, Check, Gift, ShoppingBag, Layers, ChevronLeft, ChevronRight, ShoppingCart, Loader2 } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetCartQueryKey } from "@workspace/api-client-react";
import { toast } from "@/hooks/use-toast";

type OfferProduct = {
  productId: number; name: string; emoji: string | null;
  image: string | null; price: number; slug: string; quantity: number; role: string;
};

type Offer = {
  id: number; name: string; description: string | null; image: string | null;
  offerType: string; offerPrice: number | null; originalPrice: number | null;
  discountPercent: number | null; savings: number | null; minQty: number | null;
  buyQty: number | null; getQty: number | null;
  active: boolean; featured: boolean; live: boolean;
  endsAt: string | null; products: OfferProduct[];
};

const TYPE_COLORS: Record<string, { header: string; card: string; border: string; btn: string; dot: string; badge: string }> = {
  combo:        { header: "from-amber-400 to-orange-500",   card: "from-amber-50 to-orange-50",   border: "border-amber-200",  btn: "bg-amber-500 hover:bg-amber-400",  dot: "bg-amber-500",   badge: "🎁 Combo" },
  bxgy:         { header: "from-green-500 to-emerald-600",  card: "from-green-50 to-emerald-50",  border: "border-green-200",  btn: "bg-green-600 hover:bg-green-500",  dot: "bg-green-500",   badge: "🎉 Buy X Get Y Free" },
  mix_match:    { header: "from-violet-500 to-purple-600",  card: "from-violet-50 to-purple-50",  border: "border-violet-200", btn: "bg-violet-600 hover:bg-violet-500", dot: "bg-violet-500", badge: "🛒 Mix & Match" },
  fixed_bundle: { header: "from-rose-500 to-pink-600",      card: "from-rose-50 to-pink-50",      border: "border-rose-200",   btn: "bg-rose-500 hover:bg-rose-400",    dot: "bg-rose-500",    badge: "📦 Bundle Deal" },
  category:     { header: "from-sky-500 to-blue-600",       card: "from-sky-50 to-blue-50",       border: "border-sky-200",    btn: "bg-sky-600 hover:bg-sky-500",      dot: "bg-sky-500",     badge: "🏷️ Category Offer" },
};

function getTimeLeft(endsAt: string | null) {
  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3600000);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d}d ${h % 24}h left`;
  return `${h}h ${Math.floor((ms % 3600000) / 60000)}m left`;
}

function OfferCard({ offer }: { offer: Offer }) {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const style = TYPE_COLORS[offer.offerType] ?? TYPE_COLORS.combo;
  const timeLeft = getTimeLeft(offer.endsAt);
  const buyProducts = offer.products.filter((p) => p.role === "buy" || p.role === "included");
  const freeProducts = offer.products.filter((p) => p.role === "free");

  async function handleAddToCart() {
    const token = localStorage.getItem("farm_token");
    if (!token) { navigate("/login"); return; }
    setAdding(true);
    try {
      const res = await fetch(`/api/cart/offer/${offer.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not add to cart", description: data.error ?? "Something went wrong", variant: "destructive" });
        return;
      }
      qc.invalidateQueries({ queryKey: getGetCartQueryKey() });
      const freeCount = offer.products.filter((p) => p.role === "free").length;
      toast({
        title: "🎉 Added to cart!",
        description: freeCount > 0
          ? `${offer.products.length} item${offer.products.length > 1 ? "s" : ""} added · ${freeCount} FREE item${freeCount > 1 ? "s" : ""} included`
          : `${offer.products.length} item${offer.products.length > 1 ? "s" : ""} added from "${offer.name}"`,
      });
    } catch {
      toast({ title: "Error", description: "Failed to add offer to cart", variant: "destructive" });
    } finally {
      setAdding(false);
    }
  }

  return (
    <div
      className={`group rounded-3xl border-2 ${style.border} bg-gradient-to-br ${style.card} overflow-hidden hover:shadow-2xl hover:shadow-stone-200/80 transition-all duration-300 flex flex-col h-full`}
    >
      <div className={`relative bg-gradient-to-r ${style.header} p-5`}>
        <div className="flex items-start justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-white/25 backdrop-blur-sm border border-white/30 text-white text-[10px] font-bold px-2.5 py-1 rounded-full mb-2.5">
              <Sparkles className="w-3 h-3" />{style.badge}
            </div>
            <h3 className="font-serif text-xl font-bold text-white leading-tight">{offer.name}</h3>
          </div>
          <div className="text-4xl drop-shadow-lg">{offer.products[0]?.emoji ?? "🎁"}</div>
        </div>
        {(offer.discountPercent || offer.savings) && (
          <div className="mt-3 inline-flex items-center gap-1.5 bg-white/25 text-white text-xs font-bold px-2.5 py-1 rounded-full">
            <Tag className="w-3 h-3" />
            {offer.discountPercent ? `${offer.discountPercent}% OFF` : ""}{offer.savings ? ` — Save ₹${offer.savings}` : ""}
          </div>
        )}
      </div>
      <div className="p-5 flex flex-col flex-1">
        {offer.description && <p className="text-stone-600 text-sm leading-relaxed mb-4">{offer.description}</p>}

        {offer.offerType === "bxgy" && offer.buyQty && offer.getQty ? (
          <div className="mb-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-600 bg-stone-100/80 rounded-xl px-3 py-2">
              <ShoppingBag className="w-3.5 h-3.5 text-green-600" /> Buy {offer.buyQty}: {buyProducts.map((p) => p.name).join(", ")}
            </div>
            {freeProducts.length > 0 && (
              <div className="flex items-center gap-2 text-xs font-semibold text-green-700 bg-green-50 rounded-xl px-3 py-2 border border-green-200">
                <Gift className="w-3.5 h-3.5" /> Get {offer.getQty} FREE: {freeProducts.map((p) => p.name).join(", ")}
              </div>
            )}
          </div>
        ) : offer.offerType === "mix_match" && offer.minQty ? (
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-violet-700 bg-violet-50 rounded-xl px-3 py-2 border border-violet-200">
            <Layers className="w-3.5 h-3.5" /> Any {offer.minQty}+ products for ₹{offer.offerPrice?.toLocaleString("en-IN")}
          </div>
        ) : (
          <ul className="space-y-2 mb-5 flex-1">
            {buyProducts.slice(0, 4).map((p) => (
              <li key={p.productId} className="flex items-center gap-2.5 text-sm text-stone-700">
                <div className={`w-4 h-4 rounded-full ${style.dot} flex items-center justify-center flex-shrink-0`}>
                  <Check className="w-2.5 h-2.5 text-white" />
                </div>
                {p.emoji} {p.name}
              </li>
            ))}
            {buyProducts.length > 4 && <li className="text-xs text-stone-400 pl-6">+{buyProducts.length - 4} more items</li>}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-stone-200/70 mt-auto">
          <div>
            {offer.offerPrice && (
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-3xl font-bold text-green-900">₹{offer.offerPrice.toLocaleString("en-IN")}</span>
                {offer.originalPrice && <span className="text-sm text-stone-400 line-through">₹{offer.originalPrice.toLocaleString("en-IN")}</span>}
              </div>
            )}
            <p className="text-xs text-stone-400 mt-0.5">incl. of all taxes · free delivery</p>
          </div>
          <button
            onClick={handleAddToCart}
            disabled={adding}
            className={`inline-flex items-center gap-2 ${style.btn} text-white font-bold px-5 py-2.5 rounded-full text-sm transition-all duration-200 shadow-md group-hover:scale-105 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed`}
          >
            {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShoppingCart className="w-3.5 h-3.5" />}
            {adding ? "Adding…" : "Add to Cart"}
          </button>
        </div>

        <div className="flex items-center gap-1.5 mt-3.5 text-[10px] text-stone-400 font-semibold">
          <Clock className="w-3 h-3" />
          {timeLeft ? `⚡ ${timeLeft}` : "Limited time offer"} · Ships within 2 days
        </div>
      </div>
    </div>
  );
}

export default function ComboOffers() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/offers/active")
      .then((r) => r.ok ? r.json() : [])
      .then((data: Offer[]) => {
        const live = data.filter((o) => o.live);
        const featured = live.filter((o) => o.featured);
        setOffers(featured.length > 0 ? featured : live);
      })
      .catch(() => setOffers([]))
      .finally(() => setLoading(false));
  }, []);

  const isSlider = offers.length > 3;

  const scrollTo = useCallback((idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const card = el.children[idx] as HTMLElement;
    if (card) {
      el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: "smooth" });
    }
    setActiveIdx(idx);
  }, []);

  const prev = () => scrollTo(Math.max(0, activeIdx - 1));
  const next = () => scrollTo(Math.min(offers.length - 1, activeIdx + 1));

  useEffect(() => {
    if (!isSlider) return;
    const el = carouselRef.current;
    if (!el) return;
    const onScroll = () => {
      const cardWidth = (el.children[0] as HTMLElement)?.offsetWidth ?? 0;
      if (cardWidth > 0) setActiveIdx(Math.round(el.scrollLeft / (cardWidth + 20)));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [isSlider, offers.length]);

  if (loading) {
    return (
      <section className="section-pad bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <div className="h-4 bg-stone-100 rounded w-40 mx-auto mb-4 animate-pulse" />
            <div className="h-10 bg-stone-100 rounded w-64 mx-auto mb-4 animate-pulse" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => <div key={i} className="rounded-3xl border-2 border-stone-100 h-80 animate-pulse bg-stone-50" />)}
          </div>
        </div>
      </section>
    );
  }

  if (offers.length === 0) {
    return null;
  }

  return (
    <section id="combos" data-testid="combo-offers-section" className="section-pad bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }} transition={{ duration: 0.6 }}
          className="text-center mb-14"
        >
          <span className="inline-flex items-center gap-2 text-amber-600 text-xs font-bold tracking-[0.2em] uppercase mb-4">
            <span className="w-8 h-px bg-amber-400 inline-block" />
            Save More Together
            <span className="w-8 h-px bg-amber-400 inline-block" />
          </span>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-green-900 mt-2 mb-4">Combo Offers</h2>
          <p className="text-stone-500 max-w-lg mx-auto leading-relaxed">
            Handpicked bundles that save you money and introduce you to the full richness of India's farm produce.
          </p>
        </motion.div>

        {isSlider ? (
          <div className="relative">
            <button
              onClick={prev}
              disabled={activeIdx === 0}
              className="absolute -left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-stone-200 shadow-md flex items-center justify-center text-stone-600 hover:bg-green-50 hover:border-green-300 hover:text-green-700 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div
              ref={carouselRef}
              className="flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-4"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
              {offers.map((offer) => (
                <div
                  key={offer.id}
                  className="snap-start flex-shrink-0 w-[calc(33.333%-14px)] min-w-[280px]"
                >
                  <OfferCard offer={offer} />
                </div>
              ))}
            </div>

            <button
              onClick={next}
              disabled={activeIdx >= offers.length - 1}
              className="absolute -right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-stone-200 shadow-md flex items-center justify-center text-stone-600 hover:bg-green-50 hover:border-green-300 hover:text-green-700 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="flex justify-center gap-2 mt-6">
              {offers.map((_, i) => (
                <button
                  key={i}
                  onClick={() => scrollTo(i)}
                  className={`h-2 rounded-full transition-all duration-300 ${i === activeIdx ? "w-6 bg-green-600" : "w-2 bg-stone-300 hover:bg-stone-400"}`}
                />
              ))}
            </div>
          </div>
        ) : (
          <motion.div
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className={`grid gap-5 ${
              offers.length === 1 ? "grid-cols-1 max-w-sm mx-auto" :
              offers.length === 2 ? "grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto" :
              "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
            }`}
            data-testid="combo-grid"
          >
            {offers.map((offer) => (
              <motion.div
                key={offer.id}
                variants={{ hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0, transition: { duration: 0.5 } } }}
                whileHover={{ y: -8, transition: { duration: 0.2 } }}
              >
                <OfferCard offer={offer} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </section>
  );
}
