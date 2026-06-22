import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Star, ShoppingCart, Tag, Heart, Zap, Loader2, ArrowLeft, Package } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useAddCartItem,
  getGetCartQueryKey,
  useGetWishlist,
  getGetWishlistQueryKey,
  useAddToWishlist,
  useRemoveFromWishlist,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

type Category = { id: number; name: string; slug: string; emoji: string | null; description: string | null };
type SizeVariant = { price: number; stock: number };
type Product = {
  id: number; name: string; slug: string; description: string | null;
  price: number; originalPrice: number | null; discount: number | null;
  sizes?: Record<string, SizeVariant>;
  stock: number; categoryId: number | null; rating: number; reviewCount: number;
  images: string[]; badge: string | null; emoji: string | null;
  featured: boolean; active: boolean;
};

const BG_COLORS = [
  "from-amber-100 to-yellow-200", "from-orange-100 to-red-200",
  "from-lime-100 to-green-200", "from-yellow-100 to-amber-200",
  "from-emerald-100 to-teal-200", "from-red-100 to-orange-200",
  "from-green-100 to-emerald-200", "from-amber-50 to-orange-100",
  "from-teal-100 to-cyan-200", "from-yellow-100 to-green-100",
];

const PALETTES = [
  { bg: "from-yellow-50 to-amber-100", border: "border-amber-200", dot: "bg-amber-400" },
  { bg: "from-red-50 to-orange-100", border: "border-orange-200", dot: "bg-orange-500" },
  { bg: "from-amber-50 to-yellow-100", border: "border-yellow-200", dot: "bg-yellow-500" },
  { bg: "from-lime-50 to-green-100", border: "border-green-200", dot: "bg-green-500" },
];

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`w-3 h-3 ${i <= Math.floor(rating) ? "text-amber-400 fill-amber-400" : "text-gray-200 fill-gray-200"}`} />
      ))}
    </div>
  );
}

async function fetchCategory(slug: string): Promise<Category> {
  const res = await fetch(`/api/categories/${slug}`);
  if (!res.ok) throw new Error("Category not found");
  return res.json();
}

async function fetchProductsByCategory(slug: string): Promise<Product[]> {
  const res = await fetch(`/api/products?category=${encodeURIComponent(slug)}&limit=100`);
  if (!res.ok) throw new Error("Failed to fetch products");
  const data = await res.json();
  return data.products ?? [];
}

export default function CategoryProductsPage() {
  const { slug } = useParams<{ slug: string }>();
  const [, navigate] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [addingCart, setAddingCart] = useState<number | null>(null);
  const [buyingNow, setBuyingNow] = useState<number | null>(null);
  const [selectedSizes, setSelectedSizes] = useState<Record<number, string>>({});

  const { data: category, isLoading: catLoading, isError: catError } = useQuery<Category>({
    queryKey: ["category", slug],
    queryFn: () => fetchCategory(slug!),
    enabled: !!slug,
  });

  const { data: products = [], isLoading: prodLoading } = useQuery<Product[]>({
    queryKey: ["products-by-category", slug],
    queryFn: () => fetchProductsByCategory(slug!),
    enabled: !!slug,
  });

  const { data: wishlist } = useGetWishlist({
    query: { queryKey: getGetWishlistQueryKey(), enabled: isAuthenticated },
  });
  const wishlistIds = new Set((wishlist ?? []).map((w) => w.productId));

  const addCartItem = useAddCartItem({
    mutation: { onSuccess() { qc.invalidateQueries({ queryKey: getGetCartQueryKey() }); } },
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

  async function handleAddToCart(productId: number, size: string = "100g") {
    requireAuth(async () => {
      setAddingCart(productId);
      try {
        await addCartItem.mutateAsync({ data: { productId, quantity: 1, size } as Parameters<typeof addCartItem.mutateAsync>[0]["data"] });
        toast({ title: "Added to cart 🛒", description: "Item added successfully" });
      } finally { setAddingCart(null); }
    });
  }

  async function handleBuyNow(productId: number, size: string = "100g") {
    requireAuth(async () => {
      setBuyingNow(productId);
      try {
        await addCartItem.mutateAsync({ data: { productId, quantity: 1, size } as Parameters<typeof addCartItem.mutateAsync>[0]["data"] });
        navigate("/checkout");
      } finally { setBuyingNow(null); }
    });
  }

  function toggleWishlist(productId: number) {
    requireAuth(() => {
      if (wishlistIds.has(productId)) removeWishlist.mutate({ productId });
      else addWishlist.mutate({ data: { productId } });
    });
  }

  const isLoading = catLoading || prodLoading;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <main>
        {/* Hero header */}
        <section
          className="pt-24 pb-14"
          style={{ background: "linear-gradient(180deg, hsl(152,28%,12%) 0%, hsl(42,28%,14%) 100%)" }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <button
              onClick={() => navigate("/#categories")}
              className="inline-flex items-center gap-2 text-amber-300 hover:text-amber-200 text-sm font-medium mb-8 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Categories
            </button>

            {catLoading ? (
              <div className="animate-pulse">
                <div className="w-20 h-20 rounded-3xl bg-white/10 mb-5" />
                <div className="h-8 bg-white/10 rounded-full w-64 mb-3" />
                <div className="h-4 bg-white/10 rounded-full w-96" />
              </div>
            ) : catError ? (
              <div className="text-amber-300">
                <p className="text-lg font-serif">Category not found</p>
              </div>
            ) : category ? (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
                <div className="w-20 h-20 rounded-3xl bg-white/10 backdrop-blur-sm flex items-center justify-center text-5xl mb-5 shadow-lg">
                  {category.emoji ?? "🛒"}
                </div>
                <h1 className="font-serif text-4xl md:text-5xl font-bold text-white mb-3">
                  {category.name}
                </h1>
                {category.description && (
                  <p className="text-stone-300 text-base max-w-xl leading-relaxed">{category.description}</p>
                )}
              </motion.div>
            ) : null}
          </div>
        </section>

        {/* Products grid */}
        <section
          className="py-14"
          style={{ background: "linear-gradient(180deg, hsl(42,35%,97%) 0%, hsl(152,18%,95%) 100%)" }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden animate-pulse">
                    <div className="h-52 bg-stone-100" />
                    <div className="p-5 space-y-3">
                      <div className="h-4 bg-stone-100 rounded-full w-3/4" />
                      <div className="h-3 bg-stone-100 rounded-full w-1/2" />
                      <div className="h-10 bg-stone-100 rounded-2xl" />
                    </div>
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                className="text-center py-24"
              >
                <div className="w-20 h-20 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-5">
                  <Package className="w-9 h-9 text-stone-300" />
                </div>
                <p className="font-serif text-2xl text-green-900 mb-2">No products yet</p>
                <p className="text-stone-400 text-sm mb-8">This category has no products added yet. Check back soon!</p>
                <button
                  onClick={() => navigate("/")}
                  className="inline-flex items-center gap-2 border-2 border-green-800 text-green-800 font-semibold px-8 py-3 rounded-full hover:bg-green-800 hover:text-white transition-all duration-200"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Home
                </button>
              </motion.div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-8">
                  <p className="text-stone-500 text-sm">
                    <span className="font-semibold text-green-900">{products.length}</span>{" "}
                    {products.length === 1 ? "product" : "products"} found
                  </p>
                </div>

                <motion.div
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
                  initial="hidden"
                  animate="visible"
                  variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.07 } } }}
                >
                  {products.map((product, idx) => {
                    const bg = BG_COLORS[idx % BG_COLORS.length];
                    const isWishlisted = wishlistIds.has(product.id);
                    const isAddingThis = addingCart === product.id;
                    const isBuyingThis = buyingNow === product.id;

                    return (
                      <motion.div
                        key={product.id}
                        variants={{ hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0, transition: { duration: 0.45 } } }}
                        whileHover={{ y: -7 }}
                        onClick={() => navigate(`/product/${product.slug}`)}
                        className="group bg-white rounded-3xl border border-stone-100 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden cursor-pointer"
                      >
                        <div className={`relative h-52 bg-gradient-to-br ${bg} flex items-center justify-center overflow-hidden`}>
                          {product.images?.[0] ? (
                            <img
                              src={product.images[0]}
                              alt={product.name}
                              className="h-full w-full object-cover absolute inset-0 group-hover:scale-105 transition-transform duration-400"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                            />
                          ) : null}

                          {product.discount != null && product.discount > 0 && (
                            <div className="absolute top-3 left-3 bg-red-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 z-10 shadow-sm">
                              <Tag className="w-2.5 h-2.5" />
                              {product.discount}% OFF
                            </div>
                          )}

                          <button
                            onClick={(e) => { e.stopPropagation(); toggleWishlist(product.id); }}
                            className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center z-10 transition-all duration-200 shadow-sm ${
                              isWishlisted
                                ? "bg-rose-500 text-white scale-110"
                                : "bg-white/90 backdrop-blur-sm text-stone-400 hover:text-rose-500 hover:bg-white"
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${isWishlisted ? "fill-current" : ""}`} />
                          </button>

                          {product.badge && (
                            <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm text-green-800 text-xs font-bold px-3 py-1 rounded-full z-10 shadow-sm">
                              ✨ {product.badge}
                            </div>
                          )}

                          {!product.images?.[0] && (
                            <span className="text-7xl select-none drop-shadow-sm relative z-0 group-hover:scale-110 transition-transform duration-300">
                              {product.emoji ?? "🌿"}
                            </span>
                          )}
                        </div>

                        <div className="p-5">
                          <h3 className="font-bold text-green-900 text-base leading-tight mb-1">{product.name}</h3>
                          {product.description && (
                            <p className="text-stone-500 text-xs mb-3 line-clamp-2 leading-relaxed">{product.description}</p>
                          )}

                          <div className="flex items-center gap-2 mb-4">
                            <StarRating rating={product.rating} />
                            <span className="text-xs text-stone-400 font-medium">
                              {product.rating.toFixed(1)} <span className="text-stone-300">({product.reviewCount})</span>
                            </span>
                          </div>

                          {/* Size selector */}
                          <div className="grid grid-cols-4 gap-1 mb-3" onClick={(e) => e.stopPropagation()}>
                            {(["100g", "200g", "500g", "1000g"]).map((sz) => {
                              const sv = product.sizes?.[sz];
                              const szPrice = sv?.price ?? (sz === "100g" ? product.price : 0);
                              const szStock = sv?.stock ?? 0;
                              const isSelectedSz = (selectedSizes[product.id] ?? "100g") === sz;
                              const isOos = szStock === 0;
                              return (
                                <button
                                  key={sz}
                                  disabled={isOos}
                                  onClick={() => setSelectedSizes((prev) => ({ ...prev, [product.id]: sz }))}
                                  className={`flex flex-col items-center py-1.5 rounded-xl border-2 transition-all ${isSelectedSz ? "border-green-800 bg-green-800 text-white" : isOos ? "border-stone-100 bg-stone-50 text-stone-300 cursor-not-allowed" : "border-stone-200 bg-stone-50 text-stone-700 hover:border-green-400"}`}
                                >
                                  <span className="text-[10px] font-bold leading-tight">{sz}</span>
                                  {isOos ? <span className="text-[9px] text-stone-300">—</span> : <span className={`text-[9px] font-semibold ${isSelectedSz ? "text-green-200" : "text-stone-400"}`}>₹{szPrice}</span>}
                                </button>
                              );
                            })}
                          </div>

                          {(() => {
                            const curSz = selectedSizes[product.id] ?? "100g";
                            const sv = product.sizes?.[curSz];
                            const curStock = sv?.stock ?? 0;
                            const sizes = product.sizes as Record<string, { price: number; stock: number }> | undefined;
                            const activePrices = sizes
                              ? Object.values(sizes).filter((s) => s.stock > 0 && s.price > 0).map((s) => s.price)
                              : [];
                            const fromPrice = activePrices.length > 0 ? Math.min(...activePrices) : product.price;
                            const isFrom = activePrices.length > 0;
                            return (
                              <div className="flex items-center justify-between mb-4">
                                <div className="flex items-baseline gap-2">
                                  {isFrom && <span className="text-xs text-stone-500 font-medium">from</span>}
                                  <span className="text-2xl font-bold text-green-800">₹{fromPrice}</span>
                                  {product.originalPrice && <span className="text-sm text-stone-400 line-through">₹{product.originalPrice}</span>}
                                </div>
                                {curStock > 0 && curStock <= 10 && <span className="text-[10px] font-bold text-orange-500 bg-orange-50 px-2 py-0.5 rounded-full">Only {curStock} left</span>}
                                {curStock === 0 && <span className="text-[10px] font-bold text-red-500 bg-red-50 px-2 py-0.5 rounded-full">Out of stock</span>}
                              </div>
                            );
                          })()}

                          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => handleAddToCart(product.id, selectedSizes[product.id] ?? "100g")}
                              disabled={(product.sizes?.[selectedSizes[product.id] ?? "100g"]?.stock ?? 0) === 0 || isAddingThis}
                              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-semibold border-2 border-green-800 text-green-800 hover:bg-green-800 hover:text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              {isAddingThis ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShoppingCart className="w-3.5 h-3.5" />}
                              {isAddingThis ? "Adding…" : "Add"}
                            </button>
                            <button
                              onClick={() => handleBuyNow(product.id, selectedSizes[product.id] ?? "100g")}
                              disabled={(product.sizes?.[selectedSizes[product.id] ?? "100g"]?.stock ?? 0) === 0 || isBuyingThis}
                              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-semibold bg-amber-500 text-white hover:bg-amber-400 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                            >
                              {isBuyingThis ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                              {isBuyingThis ? "…" : "Buy Now"}
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </motion.div>
              </>
            )}
          </div>
        </section>
      </main>

      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
