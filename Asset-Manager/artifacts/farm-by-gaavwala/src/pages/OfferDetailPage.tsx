import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { motion } from "framer-motion";
import {
  ArrowLeft, Sparkles, Tag, Check, Gift, ShoppingCart, Loader2,
  Clock, Package, Zap, Share2, Star,
} from "lucide-react";
import { Link } from "wouter";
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
  combo:        { label: "Combo",          emoji: "🎁", header: "from-amber-400 to-orange-500",   card: "from-amber-50 to-orange-50",   border: "border-amber-200",  btn: "bg-amber-500 hover:bg-amber-400",  dot: "bg-amber-500",   badge: "🎁 Combo" },
  bxgy:         { label: "Buy X Get Y",    emoji: "🎉", header: "from-green-500 to-emerald-600",  card: "from-green-50 to-emerald-50",  border: "border-green-200",  btn: "bg-green-600 hover:bg-green-500",  dot: "bg-green-500",   badge: "🎉 Buy X Get Y Free" },
  mix_match:    { label: "Mix & Match",    emoji: "🛒", header: "from-violet-500 to-purple-600",  card: "from-violet-50 to-purple-50",  border: "border-violet-200", btn: "bg-violet-600 hover:bg-violet-500", dot: "bg-violet-500", badge: "🛒 Mix & Match" },
  fixed_bundle: { label: "Bundle Deal",    emoji: "📦", header: "from-rose-500 to-pink-600",      card: "from-rose-50 to-pink-50",      border: "border-rose-200",   btn: "bg-rose-500 hover:bg-rose-400",    dot: "bg-rose-500",    badge: "📦 Bundle Deal" },
  category:     { label: "Category Offer", emoji: "🏷️", header: "from-sky-500 to-blue-600",       card: "from-sky-50 to-blue-50",       border: "border-sky-200",    btn: "bg-sky-600 hover:bg-sky-500",      dot: "bg-sky-500",     badge: "🏷️ Category Offer" },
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

function ProductCard({ product, meta }: { product: OfferProduct; meta: typeof TYPE_META[string] }) {
  const isFree = product.role === "free";
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative rounded-2xl border-2 ${isFree ? "border-green-300 bg-green-50" : `${meta.border} bg-white`} overflow-hidden p-4 flex flex-col gap-3 shadow-sm`}
    >
      {isFree && (
        <div className="absolute top-3 right-3 bg-green-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
          <Gift className="w-3 h-3" /> FREE
        </div>
      )}
      <div className={`h-32 rounded-xl bg-gradient-to-br ${meta.card} flex items-center justify-center overflow-hidden`}>
        {product.image ? (
          <img
            src={product.image}
            alt={product.name}
            className="h-full w-full object-cover rounded-xl"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
        ) : (
          <span className="text-5xl">{product.emoji ?? "🌿"}</span>
        )}
      </div>
      <div className="flex-1">
        <h3 className="font-bold text-green-900 text-sm leading-snug">{product.name}</h3>
        {product.quantity > 1 && (
          <p className="text-xs text-stone-400 mt-0.5">Qty: {product.quantity}</p>
        )}
      </div>
      <div className="flex items-center justify-between">
        {isFree ? (
          <span className="font-serif text-lg font-bold text-green-600">FREE</span>
        ) : (
          <div className="flex items-baseline gap-1.5">
            <span className="font-serif text-base font-bold text-green-900">
              ₹{product.price.toLocaleString("en-IN")}
            </span>
          </div>
        )}
        <div className={`w-6 h-6 rounded-full ${meta.dot} flex items-center justify-center`}>
          <Check className="w-3.5 h-3.5 text-white" />
        </div>
      </div>
    </motion.div>
  );
}

export default function OfferDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [adding, setAdding] = useState(false);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    fetch(`/api/offers/${id}`)
      .then((r) => {
        if (!r.ok) { setNotFound(true); return null; }
        return r.json();
      })
      .then((data: Offer | null) => {
        if (!data) return;
        if (!data.products || data.products.length === 0) {
          setNotFound(true);
          return;
        }
        setOffer(data);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleAddToCart() {
    const token = localStorage.getItem("farm_token");
    if (!token) { navigate("/login"); return; }
    setAdding(true);
    try {
      const res = await fetch(`/api/cart/offer/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not add to cart", description: data.error ?? "Something went wrong", variant: "destructive" });
        return;
      }
      qc.invalidateQueries({ queryKey: getGetCartQueryKey() });
      const freeCount = offer?.products.filter((p) => p.role === "free").length ?? 0;
      toast({
        title: "🎉 Added to cart!",
        description: freeCount > 0
          ? `${offer?.products.length} items added · ${freeCount} FREE included`
          : `All ${offer?.products.length} items from "${offer?.name}" added`,
      });
    } catch {
      toast({ title: "Error", description: "Failed to add offer to cart", variant: "destructive" });
    } finally {
      setAdding(false);
    }
  }

  function handleShare() {
    if (!offer) return;
    const siteUrl = window.location.origin;
    const meta = TYPE_META[offer.offerType];
    const items = offer.products
      .filter((p) => p.role !== "free")
      .map((p) => `  • ${p.emoji ?? "🌿"} ${p.name}`)
      .join("\n");
    const freeItems = offer.products.filter((p) => p.role === "free");
    const freeNote = freeItems.length > 0 ? `\n🎁 FREE: ${freeItems.map((p) => p.name).join(", ")}` : "";
    const priceNote = offer.offerPrice
      ? `\n🏷️ Only ₹${offer.offerPrice.toLocaleString("en-IN")}${offer.originalPrice ? ` (was ₹${offer.originalPrice.toLocaleString("en-IN")})` : ""}`
      : "";
    const savings = offer.savings ? `\n💰 Save ₹${offer.savings.toLocaleString("en-IN")}` : "";
    const text = [
      `🌿 *${offer.name}* — ${meta?.badge ?? offer.offerType}`,
      offer.description ? `\n${offer.description}` : "",
      items ? `\n\n*Includes:*\n${items}` : "",
      freeNote, priceNote, savings,
      `\n\n🛒 Order here: ${siteUrl}/offers/${offer.id}`,
      `\n📞 FarmByGaavwala — 100% Natural, Direct from Farm`,
    ].join("");
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    setShared(true);
    setTimeout(() => setShared(false), 2000);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50">
        <Navbar />
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-10 h-10 text-green-700 animate-spin" />
        </div>
        <Footer />
      </div>
    );
  }

  if (notFound || !offer) {
    return (
      <div className="min-h-screen bg-stone-50">
        <Navbar />
        <div className="max-w-xl mx-auto px-6 py-32 text-center">
          <div className="text-6xl mb-6">🔍</div>
          <h2 className="font-serif text-3xl font-bold text-green-900 mb-3">Offer not found</h2>
          <p className="text-stone-400 mb-8">This offer may have expired or has no products attached.</p>
          <Link href="/offers" className="inline-flex items-center gap-2 bg-green-800 text-white font-bold px-6 py-3 rounded-full hover:bg-green-700 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Offers
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const meta = TYPE_META[offer.offerType] ?? TYPE_META.combo;
  const timeLeft = getTimeLeft(offer.endsAt);
  const buyProducts = offer.products.filter((p) => p.role === "buy" || p.role === "included");
  const freeProducts = offer.products.filter((p) => p.role === "free");

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
      <Navbar />

      {/* ── Hero banner ─────────────────────────────────────── */}
      <div className={`relative overflow-hidden bg-gradient-to-br ${meta.header} pt-28 pb-12`}>
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          {["🎁","🌿","✨","🎉"].map((e, i) => (
            <span key={i} className="absolute text-6xl select-none" style={{
              top: `${[20, 60, 30, 70][i]}%`, left: `${[5, 20, 75, 85][i]}%`,
              transform: `rotate(${[-15, 12, -8, 20][i]}deg)`,
            }}>{e}</span>
          ))}
        </div>
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link
            href="/offers"
            className="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm font-semibold mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> All Offers
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-end gap-6 justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 bg-white/25 border border-white/30 text-white text-[10px] font-bold px-3 py-1.5 rounded-full mb-3">
                <Sparkles className="w-3 h-3" /> {meta.badge}
              </div>
              <h1 className="font-serif text-4xl md:text-5xl font-bold text-white leading-tight mb-2">
                {offer.name}
              </h1>
              {offer.description && (
                <p className="text-white/80 text-base max-w-lg leading-relaxed">{offer.description}</p>
              )}
            </div>
            <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
              {(offer.discountPercent || offer.savings) && (
                <div className="flex items-center gap-2 bg-white/25 text-white text-sm font-bold px-4 py-2 rounded-2xl">
                  <Tag className="w-4 h-4" />
                  {offer.discountPercent ? `${offer.discountPercent}% OFF` : ""}
                  {offer.savings ? ` · Save ₹${offer.savings.toLocaleString("en-IN")}` : ""}
                </div>
              )}
              {timeLeft && (
                <div className="flex items-center gap-2 bg-red-500/30 border border-red-300/40 text-white text-xs font-bold px-3 py-1.5 rounded-full">
                  <Clock className="w-3 h-3" /> ⚡ {timeLeft}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* ── Products ──────────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-8">
            {buyProducts.length > 0 && (
              <section>
                <h2 className="font-serif text-xl font-bold text-green-900 mb-4 flex items-center gap-2">
                  <Package className="w-5 h-5 text-green-700" />
                  What's Included
                  <span className="ml-1 bg-green-100 text-green-700 text-xs font-bold px-2 py-0.5 rounded-full">
                    {buyProducts.length} item{buyProducts.length !== 1 ? "s" : ""}
                  </span>
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {buyProducts.map((p) => (
                    <ProductCard key={p.productId} product={p} meta={meta} />
                  ))}
                </div>
              </section>
            )}

            {freeProducts.length > 0 && (
              <section>
                <h2 className="font-serif text-xl font-bold text-green-900 mb-4 flex items-center gap-2">
                  <Gift className="w-5 h-5 text-green-600" />
                  You Get Free
                  <span className="ml-1 bg-green-100 text-green-700 text-xs font-bold px-2 py-0.5 rounded-full">
                    {freeProducts.length} FREE
                  </span>
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {freeProducts.map((p) => (
                    <ProductCard key={p.productId} product={p} meta={meta} />
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* ── Sticky order summary ───────────────────────────── */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-4">
              <div className={`rounded-3xl border-2 ${meta.border} bg-white shadow-xl p-6`}>
                <h3 className="font-bold text-green-900 text-base mb-4 flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" /> Order Summary
                </h3>

                <ul className="space-y-2.5 mb-5">
                  {offer.products.map((p) => (
                    <li key={p.productId} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-stone-700 truncate pr-2">
                        <span>{p.emoji ?? "🌿"}</span>
                        <span className="truncate">{p.name}</span>
                        {p.quantity > 1 && <span className="shrink-0 text-stone-400">×{p.quantity}</span>}
                      </span>
                      {p.role === "free" ? (
                        <span className="shrink-0 text-green-600 font-bold text-xs bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">FREE</span>
                      ) : (
                        <span className="shrink-0 font-semibold text-stone-600">₹{p.price.toLocaleString("en-IN")}</span>
                      )}
                    </li>
                  ))}
                </ul>

                <div className="border-t border-stone-100 pt-4 mb-5 space-y-2">
                  {offer.originalPrice && (
                    <div className="flex items-center justify-between text-sm text-stone-400">
                      <span>MRP</span>
                      <span className="line-through">₹{offer.originalPrice.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  {offer.savings && (
                    <div className="flex items-center justify-between text-sm text-green-600 font-semibold">
                      <span>You save</span>
                      <span>−₹{offer.savings.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  {offer.offerPrice && (
                    <div className="flex items-center justify-between text-base font-bold text-green-900">
                      <span>Total</span>
                      <span className="font-serif text-2xl">₹{offer.offerPrice.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  <p className="text-[10px] text-stone-400 mt-1">incl. all taxes · free delivery</p>
                </div>

                <button
                  onClick={handleAddToCart}
                  disabled={adding}
                  className={`w-full inline-flex items-center justify-center gap-2 ${meta.btn} text-white font-bold px-6 py-3.5 rounded-2xl text-sm transition-all duration-200 shadow-md hover:shadow-lg active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed`}
                >
                  {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
                  {adding ? "Adding to Cart…" : "Add Offer to Cart"}
                </button>

                <button
                  onClick={handleShare}
                  className={`w-full mt-2.5 inline-flex items-center justify-center gap-2 border-2 font-bold px-6 py-3 rounded-2xl text-sm transition-all duration-200 active:scale-95 ${
                    shared
                      ? "border-green-400 bg-green-50 text-green-700"
                      : "border-stone-200 bg-white text-stone-500 hover:border-green-400 hover:text-green-700 hover:bg-green-50"
                  }`}
                >
                  {shared ? <Check className="w-4 h-4 text-green-600" /> : <Share2 className="w-4 h-4" />}
                  {shared ? "Opening WhatsApp…" : "Share on WhatsApp"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { icon: <Package className="w-4 h-4" />, text: "Free Delivery" },
                  { icon: <Zap className="w-4 h-4" />, text: "Ships in 2 Days" },
                ].map((item) => (
                  <div key={item.text} className="bg-white rounded-2xl border border-stone-100 p-3 text-center">
                    <div className="text-green-700 flex justify-center mb-1.5">{item.icon}</div>
                    <p className="text-xs font-bold text-green-900">{item.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
