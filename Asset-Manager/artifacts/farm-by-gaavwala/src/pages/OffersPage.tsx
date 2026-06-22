import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, Clock, Tag, Check, Gift, ShoppingBag, Layers,
  ShoppingCart, Loader2, Filter, Search, X, Package, Zap, Share2, ChevronRight,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetCartQueryKey } from "@workspace/api-client-react";
import { toast } from "@/hooks/use-toast";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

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

const TYPE_META: Record<string, { label: string; emoji: string; header: string; card: string; border: string; btn: string; dot: string; badge: string }> = {
  combo:        { label: "Combo",         emoji: "🎁", header: "from-amber-400 to-orange-500",   card: "from-amber-50 to-orange-50",   border: "border-amber-200",  btn: "bg-amber-500 hover:bg-amber-400",  dot: "bg-amber-500",   badge: "🎁 Combo" },
  bxgy:         { label: "Buy X Get Y",   emoji: "🎉", header: "from-green-500 to-emerald-600",  card: "from-green-50 to-emerald-50",  border: "border-green-200",  btn: "bg-green-600 hover:bg-green-500",  dot: "bg-green-500",   badge: "🎉 Buy X Get Y Free" },
  mix_match:    { label: "Mix & Match",   emoji: "🛒", header: "from-violet-500 to-purple-600",  card: "from-violet-50 to-purple-50",  border: "border-violet-200", btn: "bg-violet-600 hover:bg-violet-500", dot: "bg-violet-500", badge: "🛒 Mix & Match" },
  fixed_bundle: { label: "Bundle Deal",   emoji: "📦", header: "from-rose-500 to-pink-600",      card: "from-rose-50 to-pink-50",      border: "border-rose-200",   btn: "bg-rose-500 hover:bg-rose-400",    dot: "bg-rose-500",    badge: "📦 Bundle Deal" },
  category:     { label: "Category Offer",emoji: "🏷️", header: "from-sky-500 to-blue-600",       card: "from-sky-50 to-blue-50",       border: "border-sky-200",    btn: "bg-sky-600 hover:bg-sky-500",      dot: "bg-sky-500",     badge: "🏷️ Category Offer" },
};

const FILTER_ALL = "all";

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
  const [shared, setShared] = useState(false);

  function handleShare() {
    const siteUrl = window.location.origin;
    const items = offer.products
      .filter((p) => p.role !== "free")
      .map((p) => `  • ${p.emoji ?? "🌿"} ${p.name}`)
      .join("\n");
    const freeItems = offer.products.filter((p) => p.role === "free");
    const typeLabel = TYPE_META[offer.offerType]?.badge ?? offer.offerType;
    const savings = offer.savings ? `\n💰 Save ₹${offer.savings.toLocaleString("en-IN")}` : "";
    const freeNote = freeItems.length > 0
      ? `\n🎁 FREE: ${freeItems.map((p) => p.name).join(", ")}`
      : "";
    const priceNote = offer.offerPrice
      ? `\n🏷️ Only ₹${offer.offerPrice.toLocaleString("en-IN")}${offer.originalPrice ? ` (was ₹${offer.originalPrice.toLocaleString("en-IN")})` : ""}`
      : "";

    const text = [
      `🌿 *${offer.name}* — ${typeLabel}`,
      offer.description ? `\n${offer.description}` : "",
      items ? `\n\n*Includes:*\n${items}` : "",
      freeNote,
      priceNote,
      savings,
      `\n\n🛒 Order here: ${siteUrl}/offers`,
      `\n📞 FarmByGaavwala — 100% Natural, Direct from Farm`,
    ].join("");

    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    setShared(true);
    setTimeout(() => setShared(false), 2000);
  }
  const meta = TYPE_META[offer.offerType] ?? TYPE_META.combo;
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
          ? `${offer.products.length} item${offer.products.length !== 1 ? "s" : ""} added · ${freeCount} FREE item${freeCount !== 1 ? "s" : ""} included`
          : `${offer.products.length} item${offer.products.length !== 1 ? "s" : ""} added from "${offer.name}"`,
      });
    } catch {
      toast({ title: "Error", description: "Failed to add offer to cart", variant: "destructive" });
    } finally {
      setAdding(false);
    }
  }

  const hasProducts = offer.products.length > 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.35 }}
      whileHover={{ y: -6, transition: { duration: 0.2 } }}
      className={`group rounded-3xl border-2 ${meta.border} bg-gradient-to-br ${meta.card} overflow-hidden hover:shadow-2xl hover:shadow-stone-200/80 transition-shadow duration-300 flex flex-col h-full`}
    >
      {/* Clickable top section — only navigates when offer has products */}
      <Link
        href={hasProducts ? `/offers/${offer.id}` : "#"}
        onClick={(e: React.MouseEvent) => { if (!hasProducts) e.preventDefault(); }}
        className={hasProducts ? "block cursor-pointer" : "block cursor-default pointer-events-none"}
      >
        <div className={`relative bg-gradient-to-r ${meta.header} p-5`}>
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0 pr-3">
              <div className="inline-flex items-center gap-1.5 bg-white/25 backdrop-blur-sm border border-white/30 text-white text-[10px] font-bold px-2.5 py-1 rounded-full mb-2.5">
                <Sparkles className="w-3 h-3" />{meta.badge}
              </div>
              <h3 className="font-serif text-xl font-bold text-white leading-tight">{offer.name}</h3>
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <div className="text-4xl drop-shadow-lg">{offer.products[0]?.emoji ?? "🎁"}</div>
              {hasProducts && (
                <div className="bg-white/20 group-hover:bg-white/35 rounded-full p-1 transition-colors">
                  <ChevronRight className="w-4 h-4 text-white" />
                </div>
              )}
            </div>
          </div>
          {(offer.discountPercent || offer.savings) && (
            <div className="mt-3 inline-flex items-center gap-1.5 bg-white/25 text-white text-xs font-bold px-2.5 py-1 rounded-full">
              <Tag className="w-3 h-3" />
              {offer.discountPercent ? `${offer.discountPercent}% OFF` : ""}
              {offer.savings ? ` — Save ₹${offer.savings}` : ""}
            </div>
          )}
        </div>

        <div className="px-5 pt-5">
          {offer.description && (
            <p className="text-stone-600 text-sm leading-relaxed mb-4">{offer.description}</p>
          )}

          {offer.offerType === "bxgy" && offer.buyQty && offer.getQty ? (
            <div className="mb-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-600 bg-stone-100/80 rounded-xl px-3 py-2">
                <ShoppingBag className="w-3.5 h-3.5 text-green-600" />
                Buy {offer.buyQty}: {buyProducts.map((p) => p.name).join(", ") || "selected products"}
              </div>
              {freeProducts.length > 0 && (
                <div className="flex items-center gap-2 text-xs font-semibold text-green-700 bg-green-50 rounded-xl px-3 py-2 border border-green-200">
                  <Gift className="w-3.5 h-3.5" />
                  Get {offer.getQty} FREE: {freeProducts.map((p) => p.name).join(", ")}
                </div>
              )}
            </div>
          ) : offer.offerType === "mix_match" && offer.minQty ? (
            <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-violet-700 bg-violet-50 rounded-xl px-3 py-2 border border-violet-200">
              <Layers className="w-3.5 h-3.5" />
              Any {offer.minQty}+ products for ₹{offer.offerPrice?.toLocaleString("en-IN")}
            </div>
          ) : buyProducts.length > 0 ? (
            <ul className="space-y-2 mb-4">
              {buyProducts.slice(0, 4).map((p) => (
                <li key={p.productId} className="flex items-center gap-2.5 text-sm text-stone-700">
                  <div className={`w-4 h-4 rounded-full ${meta.dot} flex items-center justify-center flex-shrink-0`}>
                    <Check className="w-2.5 h-2.5 text-white" />
                  </div>
                  {p.emoji} {p.name}
                </li>
              ))}
              {buyProducts.length > 4 && (
                <li className="text-xs text-stone-400 pl-6">+{buyProducts.length - 4} more items</li>
              )}
            </ul>
          ) : null}

          {hasProducts && (
            <p className="text-xs font-semibold text-stone-400 flex items-center gap-1 pb-3 group-hover:text-green-700 transition-colors">
              View all {offer.products.length} product{offer.products.length !== 1 ? "s" : ""} <ChevronRight className="w-3 h-3" />
            </p>
          )}
        </div>
      </Link>

      <div className="px-5 pb-5 flex flex-col justify-end mt-auto">

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-stone-200/70 mt-auto">
          <div>
            {offer.offerPrice ? (
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-3xl font-bold text-green-900">
                  ₹{offer.offerPrice.toLocaleString("en-IN")}
                </span>
                {offer.originalPrice && (
                  <span className="text-sm text-stone-400 line-through">
                    ₹{offer.originalPrice.toLocaleString("en-IN")}
                  </span>
                )}
              </div>
            ) : (
              <div className="font-serif text-lg font-bold text-green-900">Special Offer</div>
            )}
            <p className="text-xs text-stone-400 mt-0.5">incl. of all taxes · free delivery</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              title="Share on WhatsApp"
              className={`inline-flex items-center gap-1.5 border-2 font-bold px-3.5 py-2.5 rounded-full text-sm transition-all duration-200 active:scale-95 ${
                shared
                  ? "border-green-400 bg-green-50 text-green-700"
                  : "border-stone-200 bg-white text-stone-500 hover:border-green-400 hover:text-green-700 hover:bg-green-50"
              }`}
            >
              {shared ? (
                <>
                  <Check className="w-3.5 h-3.5 text-green-600" />
                  <span className="text-xs text-green-700">Shared!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="text-xs">Share</span>
                </>
              )}
            </button>
            <button
              onClick={handleAddToCart}
              disabled={adding}
              className={`inline-flex items-center gap-2 ${meta.btn} text-white font-bold px-5 py-2.5 rounded-full text-sm transition-all duration-200 shadow-md group-hover:scale-105 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed`}
            >
              {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShoppingCart className="w-3.5 h-3.5" />}
              {adding ? "Adding…" : "Add to Cart"}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 mt-3.5 text-[10px] text-stone-400 font-semibold">
          <Clock className="w-3 h-3" />
          {timeLeft ? `⚡ ${timeLeft}` : "Limited time offer"} · Ships within 2 days
        </div>
      </div>
    </motion.div>
  );
}

const TYPE_ORDER = ["all", "combo", "bxgy", "fixed_bundle", "mix_match", "category"];

export default function OffersPage() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState(FILTER_ALL);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/offers/active")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Offer[]) => setOffers(data.filter((o) => o.live)))
      .catch(() => setOffers([]))
      .finally(() => setLoading(false));
  }, []);

  const availableTypes = [...new Set(offers.map((o) => o.offerType))];
  const filterTabs = TYPE_ORDER.filter((t) => t === FILTER_ALL || availableTypes.includes(t));

  const filtered = offers.filter((o) => {
    const matchType = activeFilter === FILTER_ALL || o.offerType === activeFilter;
    const matchSearch = !search || o.name.toLowerCase().includes(search.toLowerCase()) ||
      (o.description ?? "").toLowerCase().includes(search.toLowerCase()) ||
      o.products.some((p) => p.name.toLowerCase().includes(search.toLowerCase()));
    return matchType && matchSearch;
  });

  const totalSavings = offers.reduce((sum, o) => sum + (o.savings ?? 0), 0);

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
      <Navbar />

      {/* ── Hero ───────────────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-gradient-to-br from-green-900 via-green-800 to-emerald-900 pt-28 pb-16">
        <div className="absolute inset-0 opacity-10">
          {["🎁","🌿","✨","🎉","🛒","📦"].map((e, i) => (
            <span key={i} className="absolute text-5xl select-none" style={{
              top: `${[15,55,25,70,40,80][i]}%`, left: `${[5,15,75,85,45,60][i]}%`,
              transform: `rotate(${[-15,12,-8,20,-5,10][i]}deg)`, opacity: 0.6,
            }}>{e}</span>
          ))}
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <span className="inline-flex items-center gap-2 bg-amber-400/20 border border-amber-400/30 text-amber-300 text-xs font-bold tracking-[0.2em] uppercase px-4 py-2 rounded-full mb-5">
              <Sparkles className="w-3.5 h-3.5" /> Exclusive Deals
            </span>
            <h1 className="font-serif text-5xl md:text-6xl font-bold text-white mb-4">
              All <span className="text-amber-400">Offers</span>
            </h1>
            <p className="text-green-200 text-lg max-w-xl mx-auto leading-relaxed mb-8">
              Handpicked bundles and deals straight from Indian farms — save more, eat better.
            </p>
            {totalSavings > 0 && !loading && (
              <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-sm font-bold px-5 py-2.5 rounded-full">
                <Zap className="w-4 h-4" /> Up to ₹{totalSavings.toLocaleString("en-IN")} in savings across all offers
              </div>
            )}
          </motion.div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">

        {/* ── Filters + Search ────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex flex-col sm:flex-row gap-4 mb-10"
        >
          <div className="flex items-center gap-2 overflow-x-auto pb-1 flex-1 scrollbar-hide">
            <Filter className="w-4 h-4 text-stone-400 shrink-0" />
            {filterTabs.map((type) => {
              const meta = type === FILTER_ALL ? null : TYPE_META[type];
              const count = type === FILTER_ALL ? offers.length : offers.filter((o) => o.offerType === type).length;
              const isActive = activeFilter === type;
              return (
                <button
                  key={type}
                  onClick={() => setActiveFilter(type)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold border transition-all duration-200 ${
                    isActive
                      ? "bg-green-900 text-white border-green-900 shadow-md"
                      : "bg-white text-stone-600 border-stone-200 hover:border-green-300 hover:text-green-800"
                  }`}
                >
                  <span>{meta ? meta.emoji : "🌟"}</span>
                  <span>{meta ? meta.label : "All Offers"}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isActive ? "bg-white/20 text-white" : "bg-stone-100 text-stone-500"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search offers…"
              className="w-full sm:w-56 h-10 pl-9 pr-9 rounded-full border border-stone-200 bg-white text-sm focus:outline-none focus:border-amber-400 text-stone-700 placeholder:text-stone-400"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </motion.div>

        {/* ── Content ─────────────────────────────────────────── */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="rounded-3xl border-2 border-stone-100 h-80 animate-pulse bg-stone-50" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-24">
            <div className="w-24 h-24 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6 text-5xl">
              {search ? "🔍" : "🎁"}
            </div>
            <h3 className="font-serif text-2xl font-bold text-green-900 mb-2">
              {search ? "No matches found" : "No offers available"}
            </h3>
            <p className="text-stone-400 text-sm max-w-xs mx-auto">
              {search ? `No offers match "${search}". Try a different search.` : "Check back soon for new deals and bundles."}
            </p>
            {(search || activeFilter !== FILTER_ALL) && (
              <button
                onClick={() => { setSearch(""); setActiveFilter(FILTER_ALL); }}
                className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-green-700 hover:text-green-900 transition-colors"
              >
                <X className="w-3.5 h-3.5" /> Clear filters
              </button>
            )}
          </motion.div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-6">
              <p className="text-stone-500 text-sm font-medium">
                Showing <span className="font-bold text-green-900">{filtered.length}</span> offer{filtered.length !== 1 ? "s" : ""}
                {activeFilter !== FILTER_ALL && <span> · <span className="text-amber-600">{TYPE_META[activeFilter]?.label}</span></span>}
              </p>
              {filtered.filter((o) => o.featured).length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                  <Sparkles className="w-3 h-3" /> {filtered.filter((o) => o.featured).length} Featured
                </span>
              )}
            </div>

            <AnimatePresence mode="popLayout">
              <motion.div
                key={activeFilter + search}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {filtered
                  .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0))
                  .map((offer) => (
                    <OfferCard key={offer.id} offer={offer} />
                  ))}
              </motion.div>
            </AnimatePresence>
          </>
        )}

        {/* ── Trust strip ─────────────────────────────────────── */}
        {!loading && filtered.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="mt-16 grid grid-cols-2 sm:grid-cols-4 gap-4"
          >
            {[
              { icon: <Package className="w-5 h-5" />, title: "Free Delivery", desc: "On all orders" },
              { icon: <Zap className="w-5 h-5" />, title: "Ships in 2 Days", desc: "Direct from farm" },
              { icon: <Gift className="w-5 h-5" />, title: "100% Natural", desc: "No preservatives" },
              { icon: <Sparkles className="w-5 h-5" />, title: "Best Prices", desc: "Guaranteed" },
            ].map((item) => (
              <div key={item.title} className="bg-white rounded-2xl border border-stone-100 p-4 text-center shadow-sm">
                <div className="w-10 h-10 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-3 text-green-700">
                  {item.icon}
                </div>
                <p className="font-bold text-green-900 text-sm">{item.title}</p>
                <p className="text-stone-400 text-xs mt-0.5">{item.desc}</p>
              </div>
            ))}
          </motion.div>
        )}
      </div>

      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
