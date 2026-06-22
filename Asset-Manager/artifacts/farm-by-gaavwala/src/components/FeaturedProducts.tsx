import { motion } from "framer-motion";
import { Star, ShoppingCart, Tag, Heart, Zap, Loader2, ArrowRight, Sparkles, Gift, Layers } from "lucide-react";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  useListProducts,
  getListProductsQueryKey,
  useAddCartItem,
  getGetCartQueryKey,
  useGetWishlist,
  getGetWishlistQueryKey,
  useAddToWishlist,
  useRemoveFromWishlist,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";

const BG_COLORS = [
  "from-amber-100 to-yellow-200",
  "from-orange-100 to-red-200",
  "from-lime-100 to-green-200",
  "from-yellow-100 to-amber-200",
  "from-emerald-100 to-teal-200",
  "from-red-100 to-orange-200",
  "from-green-100 to-emerald-200",
  "from-amber-50 to-orange-100",
  "from-teal-100 to-cyan-200",
  "from-yellow-100 to-green-100",
];

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`w-3 h-3 ${
            i <= Math.floor(rating) ? "text-amber-400 fill-amber-400" : "text-stone-200 fill-stone-200"
          }`}
        />
      ))}
    </div>
  );
}

type SizeVariant = { price: number; stock: number };

function getFromPrice(product: { price: number; sizes?: unknown }): { price: number; isFrom: boolean } {
  const sz = product.sizes as Record<string, SizeVariant> | null | undefined;
  if (!sz) return { price: product.price, isFrom: false };
  const active = Object.values(sz).filter((s) => s.stock > 0).map((s) => s.price).filter((p) => p > 0);
  if (active.length === 0) return { price: product.price, isFrom: false };
  return { price: Math.min(...active), isFrom: true };
}

export default function FeaturedProducts() {
  const [, navigate] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [addingCart, setAddingCart] = useState<number | null>(null);
  const [buyingNow, setBuyingNow] = useState<number | null>(null);
  const [offerBadgeMap, setOfferBadgeMap] = useState<Record<number, { label: string; color: string }>>({});

  useEffect(() => {
    fetch("/api/offers/active")
      .then((r) => r.ok ? r.json() : [])
      .then((offers: { offerType: string; announcementText: string | null; discountPercent: number | null; buyQty: number | null; getQty: number | null; products: { productId: number; role: string }[] }[]) => {
        const map: Record<number, { label: string; color: string }> = {};
        const typeInfo: Record<string, { label: string; color: string }> = {
          combo: { label: "🎁 Combo Deal", color: "bg-amber-500 text-white" },
          bxgy: { label: "🎉 Buy X Get Y", color: "bg-green-600 text-white" },
          mix_match: { label: "🛒 Mix & Match", color: "bg-violet-600 text-white" },
          fixed_bundle: { label: "📦 Bundle", color: "bg-rose-500 text-white" },
          category: { label: "🏷️ On Offer", color: "bg-sky-500 text-white" },
        };
        for (const o of offers) {
          const badge = typeInfo[o.offerType] ?? { label: "🏷️ Offer", color: "bg-amber-500 text-white" };
          for (const p of o.products) {
            if (!map[p.productId]) map[p.productId] = badge;
          }
        }
        setOfferBadgeMap(map);
      })
      .catch(() => {});
  }, []);

  const { data, isLoading } = useListProducts(
    { limit: 6, featured: true },
    { query: { queryKey: getListProductsQueryKey({ limit: 6, featured: true }) } },
  );

  const { data: wishlist } = useGetWishlist({
    query: { queryKey: getGetWishlistQueryKey(), enabled: isAuthenticated },
  });

  const wishlistIds = new Set((wishlist ?? []).map((w) => w.productId));

  const addCartItem = useAddCartItem({
    mutation: {
      onSuccess() {
        qc.invalidateQueries({ queryKey: getGetCartQueryKey() });
      },
    },
  });

  const addWishlist = useAddToWishlist({
    mutation: { onSuccess() { qc.invalidateQueries({ queryKey: getGetWishlistQueryKey() }); } },
  });
  const removeWishlist = useRemoveFromWishlist({
    mutation: { onSuccess() { qc.invalidateQueries({ queryKey: getGetWishlistQueryKey() }); } },
  });

  function requireAuth(action: () => void) {
    if (!isAuthenticated) {
      toast({ title: "Please sign in", description: "Sign in to continue", variant: "destructive" });
      navigate("/login");
      return;
    }
    action();
  }

  async function handleAddToCart(productId: number) {
    requireAuth(async () => {
      setAddingCart(productId);
      try {
        await addCartItem.mutateAsync({ data: { productId, quantity: 1 } });
        toast({ title: "Added to cart 🛒", description: "Item added successfully" });
      } finally {
        setAddingCart(null);
      }
    });
  }

  async function handleBuyNow(productId: number) {
    requireAuth(async () => {
      setBuyingNow(productId);
      try {
        await addCartItem.mutateAsync({ data: { productId, quantity: 1 } });
        navigate("/checkout");
      } finally {
        setBuyingNow(null);
      }
    });
  }

  function toggleWishlist(productId: number) {
    requireAuth(() => {
      if (wishlistIds.has(productId)) {
        removeWishlist.mutate({ productId });
      } else {
        addWishlist.mutate({ data: { productId } });
      }
    });
  }

  const products = data?.products ?? [];

  return (
    <section
      id="products"
      data-testid="products-section"
      className="section-pad"
      style={{ background: "linear-gradient(180deg, hsl(42,35%,97%) 0%, hsl(152,18%,95%) 100%)" }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span className="inline-flex items-center gap-2 text-amber-600 text-xs font-bold tracking-[0.2em] uppercase mb-4">
            <span className="w-8 h-px bg-amber-400 inline-block" />
            Handpicked for You
            <span className="w-8 h-px bg-amber-400 inline-block" />
          </span>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-green-900 mt-2 mb-4">
            Featured Products
          </h2>
          <p className="text-stone-500 max-w-md mx-auto text-base leading-relaxed">
            Our most-loved products — tried, tasted, and trusted by families across India.
          </p>
        </motion.div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden animate-pulse">
                <div className="h-56 bg-stone-100" />
                <div className="p-5 space-y-3">
                  <div className="h-4 bg-stone-100 rounded-full w-3/4" />
                  <div className="h-3 bg-stone-100 rounded-full w-1/2" />
                  <div className="h-3 bg-stone-100 rounded-full w-2/3" />
                  <div className="h-10 bg-stone-100 rounded-2xl mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="products-grid">
            {products.map((product, idx) => {
              const bg = BG_COLORS[idx % BG_COLORS.length];
              const isWishlisted = wishlistIds.has(product.id);
              const isAddingThis = addingCart === product.id;
              const isBuyingThis = buyingNow === product.id;
              const offerBadge = offerBadgeMap[product.id];

              return (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: idx * 0.07 }}
                  whileHover={{ y: -8, transition: { duration: 0.2 } }}
                  onClick={() => navigate(`/product/${product.slug}`)}
                  className="group bg-white rounded-3xl border border-stone-100 shadow-sm hover:shadow-2xl hover:shadow-green-900/10 transition-all duration-300 overflow-hidden cursor-pointer"
                  data-testid={`product-card-${product.id}`}
                >
                  <div className={`relative h-48 sm:h-56 bg-gradient-to-br ${bg} flex items-center justify-center overflow-hidden`}>
                    {product.images?.[0] ? (
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="h-full w-full object-cover absolute inset-0 group-hover:scale-107 transition-transform duration-500"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                      />
                    ) : null}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                    {product.discount != null && product.discount > 0 && (
                      <div className="absolute top-3 left-3 bg-red-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 z-10 shadow-md">
                        <Tag className="w-2.5 h-2.5" />
                        {product.discount}% OFF
                      </div>
                    )}

                    <button
                      onClick={(e) => { e.stopPropagation(); toggleWishlist(product.id); }}
                      className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center z-10 transition-all duration-200 shadow-md ${
                        isWishlisted
                          ? "bg-rose-500 text-white scale-110"
                          : "bg-white/95 text-stone-400 hover:text-rose-500 opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isWishlisted ? "fill-current" : ""}`} />
                    </button>

                    {product.badge && (
                      <div className="absolute bottom-3 left-3 bg-white/95 text-green-800 text-[11px] font-bold px-3 py-1 rounded-full z-10 shadow-sm flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        {product.badge}
                      </div>
                    )}
                    {offerBadge && !product.badge && (
                      <div className={`absolute bottom-3 left-3 text-[10px] font-bold px-2.5 py-1 rounded-full z-10 shadow-md ${offerBadge.color} flex items-center gap-1`}>
                        {offerBadge.label}
                      </div>
                    )}
                    {offerBadge && product.badge && (
                      <div className={`absolute bottom-3 right-3 text-[10px] font-bold px-2.5 py-1 rounded-full z-10 shadow-md ${offerBadge.color}`}>
                        {offerBadge.label}
                      </div>
                    )}

                    {!product.images?.[0] && (
                      <span className="text-7xl select-none drop-shadow-sm relative z-0 group-hover:scale-110 transition-transform duration-300">
                        {product.emoji ?? "🌿"}
                      </span>
                    )}
                  </div>

                  <div className="p-5">
                    <h3 className="font-bold text-green-900 text-base leading-snug mb-1.5 line-clamp-2">{product.name}</h3>
                    {product.description && (
                      <p className="text-stone-400 text-xs mb-3 line-clamp-1 leading-relaxed">{product.description}</p>
                    )}

                    <div className="flex items-center gap-2 mb-4">
                      <StarRating rating={product.rating} />
                      <span className="text-xs text-stone-400 font-medium">
                        {product.rating.toFixed(1)} <span className="text-stone-300">({product.reviewCount})</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between mb-5">
                      <div className="flex items-baseline gap-2">
                        {(() => { const fp = getFromPrice(product as { price: number; sizes?: unknown }); return (
                          <>
                            {fp.isFrom && <span className="text-xs text-stone-500 font-medium">from</span>}
                            <span className="text-2xl font-bold text-green-900">₹{fp.price}</span>
                          </>
                        ); })()}
                        {product.originalPrice && (
                          <span className="text-sm text-stone-400 line-through">₹{product.originalPrice}</span>
                        )}
                      </div>
                      {product.stock <= 10 && product.stock > 0 && (
                        <span className="text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-100 px-2 py-0.5 rounded-full">Only {product.stock} left</span>
                      )}
                      {product.stock === 0 && (
                        <span className="text-[10px] font-bold text-red-500 bg-red-50 border border-red-100 px-2 py-0.5 rounded-full">Out of stock</span>
                      )}
                    </div>

                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleAddToCart(product.id)}
                        disabled={product.stock === 0 || isAddingThis}
                        data-testid={`add-to-cart-${product.id}`}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-semibold border-2 border-green-800 text-green-800 hover:bg-green-800 hover:text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {isAddingThis ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShoppingCart className="w-3.5 h-3.5" />}
                        {isAddingThis ? "Adding…" : "Add"}
                      </button>
                      <button
                        onClick={() => handleBuyNow(product.id)}
                        disabled={product.stock === 0 || isBuyingThis}
                        data-testid={`buy-now-${product.id}`}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-bold bg-amber-500 text-white hover:bg-amber-400 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shadow-amber-900/15"
                      >
                        {isBuyingThis ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                        {isBuyingThis ? "…" : "Buy Now"}
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        <motion.div
          className="text-center mt-14"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <button
            onClick={() => navigate("/products")}
            data-testid="view-all-products"
            className="group inline-flex items-center gap-2.5 bg-green-900 hover:bg-green-800 text-white font-semibold px-9 py-4 rounded-full transition-all duration-200 hover:shadow-xl hover:shadow-green-900/20 hover:scale-105 active:scale-95"
          >
            View All Products
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </motion.div>
      </div>
    </section>
  );
}
