import { useState, useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Star, ShoppingCart, Tag, Heart, Zap, Loader2, Package,
  Search, X, ChevronDown, ArrowLeft,
} from "lucide-react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useAddCartItem, getGetCartQueryKey,
  useGetWishlist, getGetWishlistQueryKey,
  useAddToWishlist, useRemoveFromWishlist,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

type Category = { id: number; name: string; slug: string; emoji: string | null };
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

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`w-3 h-3 ${i <= Math.floor(rating) ? "text-amber-400 fill-amber-400" : "text-gray-200 fill-gray-200"}`} />
      ))}
    </div>
  );
}

async function fetchAllProducts(): Promise<Product[]> {
  const res = await fetch("/api/products?limit=200");
  if (!res.ok) throw new Error("Failed to fetch products");
  const data = await res.json();
  return data.products ?? [];
}

async function fetchCategories(): Promise<Category[]> {
  const res = await fetch("/api/categories");
  if (!res.ok) throw new Error("Failed to fetch categories");
  return res.json();
}

const SORT_OPTIONS = [
  { value: "default",   label: "Default" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc",label: "Price: High to Low" },
  { value: "rating",    label: "Top Rated" },
  { value: "newest",    label: "Newest" },
];

export default function AllProductsPage() {
  const [, navigate] = useLocation();
  const rawSearch = useSearch();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const initialQ = new URLSearchParams(rawSearch).get("q") ?? "";
  const [search, setSearch] = useState(initialQ);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [sort, setSort] = useState("default");
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [addingCart, setAddingCart] = useState<number | null>(null);
  const [buyingNow, setBuyingNow] = useState<number | null>(null);
  const [selectedSizes, setSelectedSizes] = useState<Record<number, string>>({});

  const { data: allProducts = [], isLoading: prodLoading } = useQuery<Product[]>({
    queryKey: ["all-products"],
    queryFn: fetchAllProducts,
    staleTime: 30_000,
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    staleTime: 60_000,
  });

  const { data: wishlist } = useGetWishlist({
    query: { queryKey: getGetWishlistQueryKey(), enabled: isAuthenticated },
  });
  const wishlistIds = new Set((wishlist ?? []).map((w) => w.productId));

  const addCartItem = useAddCartItem({ mutation: { onSuccess() { qc.invalidateQueries({ queryKey: getGetCartQueryKey() }); } } });
  const addWishlist = useAddToWishlist({ mutation: { onSuccess() { qc.invalidateQueries({ queryKey: getGetWishlistQueryKey() }); } } });
  const removeWishlist = useRemoveFromWishlist({ mutation: { onSuccess() { qc.invalidateQueries({ queryKey: getGetWishlistQueryKey() }); } } });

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

  const filtered = useMemo(() => {
    let list = [...allProducts];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q));
    }
    if (selectedCategory !== null) {
      list = list.filter((p) => p.categoryId === selectedCategory);
    }
    if (sort === "price-asc")  list.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
    if (sort === "rating")     list.sort((a, b) => b.rating - a.rating);
    return list;
  }, [allProducts, search, selectedCategory, sort]);

  const sortLabel = SORT_OPTIONS.find((o) => o.value === sort)?.label ?? "Sort";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* Hero */}
      <section
        className="pt-24 pb-12"
        style={{ background: "linear-gradient(180deg, hsl(152,28%,12%) 0%, hsl(42,28%,14%) 100%)" }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Link href="/" className="inline-flex items-center gap-1.5 text-stone-400 hover:text-amber-400 text-sm font-medium mb-5 transition-colors">
              <ArrowLeft className="w-4 h-4" /> Back to Home
            </Link>
            <span className="block text-amber-400 text-xs font-bold tracking-widest uppercase mb-3">All Products</span>
            <h1 className="font-serif text-4xl md:text-5xl font-bold text-white mb-3">
              Everything from the Farm
            </h1>
            <p className="text-stone-300 text-base max-w-xl leading-relaxed">
              Browse our full collection of farm-fresh, naturally made Indian products — straight from the source to your table.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Filters bar */}
      <section className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap gap-3 items-center">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products…"
              className="w-full pl-9 pr-8 py-2 text-sm rounded-full border border-stone-200 bg-stone-50 focus:outline-none focus:ring-2 focus:ring-green-300 focus:border-transparent"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category pills */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${selectedCategory === null ? "bg-green-800 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(selectedCategory === cat.id ? null : cat.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${selectedCategory === cat.id ? "bg-green-800 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}
              >
                {cat.emoji} {cat.name}
              </button>
            ))}
          </div>

          {/* Sort */}
          <div className="relative ml-auto">
            <button
              onClick={() => setShowSortMenu((v) => !v)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-50 transition-all"
            >
              {sortLabel}
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showSortMenu ? "rotate-180" : ""}`} />
            </button>
            {showSortMenu && (
              <div className="absolute right-0 top-full mt-1 bg-white border border-stone-100 rounded-2xl shadow-xl py-2 min-w-[180px] z-50">
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => { setSort(opt.value); setShowSortMenu(false); }}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${sort === opt.value ? "text-green-800 font-semibold bg-green-50" : "text-stone-600 hover:bg-stone-50"}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Products grid */}
      <section
        className="py-12"
        style={{ background: "linear-gradient(180deg, hsl(42,35%,97%) 0%, hsl(152,18%,95%) 100%)" }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {prodLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden animate-pulse">
                  <div className="h-48 bg-stone-100" />
                  <div className="p-4 space-y-3">
                    <div className="h-4 bg-stone-100 rounded-full w-3/4" />
                    <div className="h-3 bg-stone-100 rounded-full w-1/2" />
                    <div className="h-10 bg-stone-100 rounded-2xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-24">
              <div className="w-20 h-20 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-5">
                <Package className="w-9 h-9 text-stone-300" />
              </div>
              <p className="font-serif text-2xl text-green-900 mb-2">No products found</p>
              <p className="text-stone-400 text-sm mb-6">Try a different search or category filter.</p>
              <button
                onClick={() => { setSearch(""); setSelectedCategory(null); }}
                className="px-6 py-2.5 rounded-full bg-green-800 text-white text-sm font-semibold hover:bg-green-700 transition-all"
              >
                Clear filters
              </button>
            </motion.div>
          ) : (
            <>
              <p className="text-stone-500 text-sm mb-6">
                Showing <span className="font-semibold text-green-900">{filtered.length}</span> product{filtered.length !== 1 ? "s" : ""}
                {selectedCategory !== null && ` in ${categories.find((c) => c.id === selectedCategory)?.name ?? ""}`}
                {search && ` for "${search}"`}
              </p>

              <motion.div
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
                initial="hidden"
                animate="visible"
                variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.04 } } }}
              >
                {filtered.map((product, idx) => {
                  const bg = BG_COLORS[idx % BG_COLORS.length];
                  const isWishlisted = wishlistIds.has(product.id);
                  const isAddingThis = addingCart === product.id;
                  const isBuyingThis = buyingNow === product.id;

                  return (
                    <motion.div
                      key={product.id}
                      variants={{ hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4 } } }}
                      whileHover={{ y: -6 }}
                      onClick={() => navigate(`/product/${product.slug}`)}
                      className="group bg-white rounded-3xl border border-stone-100 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden cursor-pointer"
                    >
                      <div className={`relative h-48 bg-gradient-to-br ${bg} flex items-center justify-center overflow-hidden`}>
                        {product.images?.[0] ? (
                          <img src={product.images[0]} alt={product.name}
                            className="h-full w-full object-cover absolute inset-0 group-hover:scale-105 transition-transform duration-400"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                          />
                        ) : null}

                        {product.discount != null && product.discount > 0 && (
                          <div className="absolute top-3 left-3 bg-red-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 z-10 shadow-sm">
                            <Tag className="w-2.5 h-2.5" />{product.discount}% OFF
                          </div>
                        )}

                        <button
                          onClick={(e) => { e.stopPropagation(); toggleWishlist(product.id); }}
                          className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center z-10 transition-all duration-200 shadow-sm ${isWishlisted ? "bg-rose-500 text-white scale-110" : "bg-white/90 backdrop-blur-sm text-stone-400 hover:text-rose-500 hover:bg-white"}`}
                        >
                          <Heart className={`w-4 h-4 ${isWishlisted ? "fill-current" : ""}`} />
                        </button>

                        {product.badge && (
                          <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm text-green-800 text-xs font-bold px-3 py-1 rounded-full z-10 shadow-sm">
                            ✨ {product.badge}
                          </div>
                        )}

                        {!product.images?.[0] && (
                          <span className="text-6xl select-none drop-shadow-sm relative z-0 group-hover:scale-110 transition-transform duration-300">
                            {product.emoji ?? "🌿"}
                          </span>
                        )}
                      </div>

                      <div className="p-4">
                        <h3 className="font-bold text-green-900 text-sm leading-tight mb-1 line-clamp-2">{product.name}</h3>

                        <div className="flex items-center gap-2 mb-3">
                          <StarRating rating={product.rating} />
                          <span className="text-xs text-stone-400">{product.rating.toFixed(1)} ({product.reviewCount})</span>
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
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-baseline gap-1.5">
                                {isFrom && <span className="text-[10px] text-stone-500 font-medium">from</span>}
                                <span className="text-xl font-bold text-green-800">₹{fromPrice}</span>
                                {product.originalPrice && <span className="text-xs text-stone-400 line-through">₹{product.originalPrice}</span>}
                              </div>
                              {curStock === 0 && <span className="text-[10px] font-bold text-red-500 bg-red-50 px-2 py-0.5 rounded-full">Out of stock</span>}
                              {curStock > 0 && curStock <= 10 && <span className="text-[10px] font-bold text-orange-500 bg-orange-50 px-2 py-0.5 rounded-full">Only {curStock} left</span>}
                            </div>
                          );
                        })()}

                        <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleAddToCart(product.id, selectedSizes[product.id] ?? "100g")}
                            disabled={(product.sizes?.[selectedSizes[product.id] ?? "100g"]?.stock ?? 0) === 0 || isAddingThis}
                            className="flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-xs font-semibold border-2 border-green-800 text-green-800 hover:bg-green-800 hover:text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {isAddingThis ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShoppingCart className="w-3 h-3" />}
                            {isAddingThis ? "Adding…" : "Add"}
                          </button>
                          <button
                            onClick={() => handleBuyNow(product.id, selectedSizes[product.id] ?? "100g")}
                            disabled={(product.sizes?.[selectedSizes[product.id] ?? "100g"]?.stock ?? 0) === 0 || isBuyingThis}
                            className="flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-xs font-semibold bg-amber-500 text-white hover:bg-amber-400 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                          >
                            {isBuyingThis ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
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

      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
