import { useState } from "react";
import { useParams, useLocation, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Star, ShoppingCart, Heart, Zap, Loader2, ArrowLeft,
  ChevronLeft, ChevronRight, Minus, Plus,
  Leaf, Sparkles, Tag, Truck, RotateCcw, Shield,
  CheckCircle2, Package, Share2, PenLine, ChevronLeft as ChevLeft, ChevronRight as ChevRight,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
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
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";
import { Skeleton } from "@/components/ui/skeleton";
import RatingBreakdown from "@/components/reviews/RatingBreakdown";
import ReviewFilters from "@/components/reviews/ReviewFilters";
import ReviewCard from "@/components/reviews/ReviewCard";
import WriteReviewModal from "@/components/reviews/WriteReviewModal";
import QASection from "@/components/reviews/QASection";
import { useProductReviews } from "@/hooks/useReviews";
import type { Review, ReviewFilters as ReviewFiltersType } from "@/hooks/useReviews";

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

const HIGHLIGHTS = [
  { icon: "🌿", label: "100% Natural", desc: "No artificial additives" },
  { icon: "🧑‍🌾", label: "Direct from Farm", desc: "Freshness guaranteed" },
  { icon: "🚚", label: "Free Delivery", desc: "On every order" },
  { icon: "✅", label: "FSSAI Certified", desc: "Regulatory compliant" },
  { icon: "📦", label: "Freshly Packed", desc: "Sealed for purity" },
  { icon: "🌱", label: "No Preservatives", desc: "Pure and wholesome" },
];

function StarRating({ rating, size = "sm" }: { rating: number; size?: "sm" | "lg" }) {
  const cls = size === "lg" ? "w-5 h-5" : "w-3.5 h-3.5";
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`${cls} ${i <= Math.round(rating) ? "text-amber-400 fill-amber-400" : "text-stone-200 fill-stone-200"}`} />
      ))}
    </div>
  );
}

function ImageGallery({ images, emoji, name }: { images: string[]; emoji: string | null; name: string }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const hasImages = images.length > 0;

  function prev() { setActiveIdx((i) => (i - 1 + images.length) % images.length); }
  function next() { setActiveIdx((i) => (i + 1) % images.length); }

  return (
    <div className="space-y-3">
      <div
        className={`relative rounded-3xl overflow-hidden bg-gradient-to-br ${BG_COLORS[0]} aspect-square flex items-center justify-center shadow-md`}
        onMouseEnter={() => setZoomed(true)}
        onMouseLeave={() => setZoomed(false)}
      >
        {hasImages ? (
          <AnimatePresence mode="wait">
            <motion.img
              key={activeIdx}
              src={images[activeIdx]}
              alt={`${name} - view ${activeIdx + 1}`}
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: zoomed ? 1.1 : 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="w-full h-full object-cover transition-transform duration-500 cursor-zoom-in"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
          </AnimatePresence>
        ) : (
          <motion.span
            className="text-[8rem] select-none"
            animate={{ scale: zoomed ? 1.1 : 1 }}
            transition={{ duration: 0.3 }}
          >
            {emoji ?? "🌿"}
          </motion.span>
        )}

        {hasImages && images.length > 1 && (
          <>
            <button
              onClick={prev}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm shadow flex items-center justify-center hover:bg-white transition-all z-10"
            >
              <ChevronLeft className="w-4 h-4 text-green-900" />
            </button>
            <button
              onClick={next}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm shadow flex items-center justify-center hover:bg-white transition-all z-10"
            >
              <ChevronRight className="w-4 h-4 text-green-900" />
            </button>
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
              {images.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setActiveIdx(i)}
                  className={`rounded-full transition-all ${i === activeIdx ? "w-5 h-2 bg-white" : "w-2 h-2 bg-white/50"}`}
                />
              ))}
            </div>
          </>
        )}

        <div className="absolute top-3 left-3 flex flex-col gap-2 z-10">
          {hasImages && (
            <div className="bg-black/50 backdrop-blur-sm text-white text-xs px-2.5 py-1 rounded-full">
              🔍 Hover to zoom
            </div>
          )}
        </div>
      </div>

      {hasImages && images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <button
              key={i}
              onClick={() => setActiveIdx(i)}
              className={`flex-shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 transition-all ${i === activeIdx ? "border-green-700 shadow-md scale-105" : "border-transparent opacity-60 hover:opacity-100"}`}
            >
              <img
                src={img}
                alt={`${name} thumb ${i + 1}`}
                className="w-full h-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RelatedProductCard({ product, onNavigate }: { product: Product; onNavigate: (slug: string) => void }) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [adding, setAdding] = useState(false);
  const bg = BG_COLORS[product.id % BG_COLORS.length];

  const addCartItem = useAddCartItem({
    mutation: { onSuccess() { qc.invalidateQueries({ queryKey: getGetCartQueryKey() }); } },
  });

  async function handleAdd(e: React.MouseEvent) {
    e.stopPropagation();
    if (!isAuthenticated) {
      toast({ title: "Please sign in", description: "Sign in to add to cart", variant: "destructive" });
      navigate("/login");
      return;
    }
    setAdding(true);
    try {
      await addCartItem.mutateAsync({ data: { productId: product.id, quantity: 1 } });
      toast({ title: "Added to cart 🛒" });
    } finally {
      setAdding(false);
    }
  }

  return (
    <motion.div
      whileHover={{ y: -6 }}
      onClick={() => onNavigate(product.slug)}
      className="group bg-white rounded-2xl border border-stone-100 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden cursor-pointer"
    >
      <div className={`relative h-44 bg-gradient-to-br ${bg} flex items-center justify-center overflow-hidden`}>
        {product.images?.[0] ? (
          <img
            src={product.images[0]}
            alt={product.name}
            className="h-full w-full object-cover absolute inset-0 group-hover:scale-105 transition-transform duration-400"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
        ) : (
          <span className="text-6xl select-none group-hover:scale-110 transition-transform duration-300">
            {product.emoji ?? "🌿"}
          </span>
        )}
        {product.discount != null && product.discount > 0 && (
          <div className="absolute top-2 left-2 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 z-10">
            <Tag className="w-2.5 h-2.5" />{product.discount}% OFF
          </div>
        )}
      </div>
      <div className="p-3">
        <h4 className="font-bold text-green-900 text-sm leading-tight mb-1 line-clamp-2">{product.name}</h4>
        <div className="flex items-center gap-1.5 mb-2">
          <StarRating rating={product.rating} />
          <span className="text-xs text-stone-400">{product.rating.toFixed(1)}</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-1">
            <span className="text-lg font-bold text-green-900">₹{product.price}</span>
            {product.originalPrice && (
              <span className="text-xs text-stone-400 line-through">₹{product.originalPrice}</span>
            )}
          </div>
        </div>
        <button
          onClick={handleAdd}
          disabled={product.stock === 0 || adding}
          className="mt-2 w-full flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-xs font-semibold bg-green-800 text-white hover:bg-green-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {adding ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShoppingCart className="w-3 h-3" />}
          {adding ? "Adding…" : product.stock === 0 ? "Out of Stock" : "Quick Add"}
        </button>
      </div>
    </motion.div>
  );
}

export default function ProductDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const [, navigate] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [qty, setQty] = useState(1);
  const [selectedSize, setSelectedSize] = useState<string>("100g");
  const [addingCart, setAddingCart] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);
  const [activeTab, setActiveTab] = useState<"description" | "highlights" | "delivery">("description");

  const [reviewFilters, setReviewFilters] = useState<ReviewFiltersType>({ sortBy: "recent", page: 1, limit: 10 });
  const [showWriteModal, setShowWriteModal] = useState(false);
  const [editingReview, setEditingReview] = useState<Review | null>(null);

  const { data: allData, isLoading } = useListProducts(
    { limit: 500 },
    { query: { queryKey: getListProductsQueryKey({ limit: 500 }) } },
  );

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

  const allProducts: Product[] = (allData?.products ?? []) as Product[];
  const product = allProducts.find((p) => p.slug === slug);
  const related = product
    ? allProducts.filter((p) => p.id !== product.id && p.categoryId === product.categoryId).slice(0, 8)
    : [];

  const { data: reviewData, isLoading: reviewsLoading } = useProductReviews(
    product?.id ?? 0,
    { ...reviewFilters, limit: 10 },
  );

  function requireAuth(action: () => void) {
    if (!isAuthenticated) {
      toast({ title: "Please sign in", description: "Sign in to continue", variant: "destructive" });
      navigate("/login");
      return;
    }
    action();
  }

  async function handleAddToCart() {
    if (!product) return;
    requireAuth(async () => {
      setAddingCart(true);
      try {
        await addCartItem.mutateAsync({ data: { productId: product.id, quantity: qty, size: selectedSize } as Parameters<typeof addCartItem.mutateAsync>[0]["data"] });
        toast({ title: `Added ${qty}×${selectedSize} to cart 🛒`, description: product.name });
      } finally {
        setAddingCart(false);
      }
    });
  }

  async function handleBuyNow() {
    if (!product) return;
    requireAuth(async () => {
      setBuyingNow(true);
      try {
        await addCartItem.mutateAsync({ data: { productId: product.id, quantity: qty, size: selectedSize } as Parameters<typeof addCartItem.mutateAsync>[0]["data"] });
        navigate("/checkout");
      } finally {
        setBuyingNow(false);
      }
    });
  }

  function toggleWishlist() {
    if (!product) return;
    requireAuth(() => {
      if (wishlistIds.has(product.id)) {
        removeWishlist.mutate({ productId: product.id });
        toast({ title: "Removed from wishlist" });
      } else {
        addWishlist.mutate({ data: { productId: product.id } });
        toast({ title: "Added to wishlist ❤️" });
      }
    });
  }

  function handleShare() {
    if (navigator.share) {
      navigator.share({ title: product?.name, url: window.location.href });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast({ title: "Link copied!" });
    }
  }

  const isWishlisted = product ? wishlistIds.has(product.id) : false;
  const selectedSizeStock = product?.sizes?.[selectedSize]?.stock ?? 0;
  const inStock = selectedSizeStock > 0;
  const lowStock = selectedSizeStock > 0 && selectedSizeStock <= 10;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-50">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 py-32 flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="w-12 h-12 text-green-700 animate-spin mx-auto mb-4" />
            <p className="text-stone-500 font-medium">Loading product details…</p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-stone-50">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 py-32 flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center"
          >
            <div className="w-24 h-24 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-6">
              <Package className="w-10 h-10 text-stone-300" />
            </div>
            <h1 className="font-serif text-3xl text-green-900 mb-3">Product Not Found</h1>
            <p className="text-stone-500 mb-8">This product doesn't exist or may have been removed.</p>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 bg-green-800 text-white font-semibold px-8 py-3 rounded-full hover:bg-green-700 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              Browse All Products
            </Link>
          </motion.div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />

      {/* Breadcrumb */}
      <div className="bg-white border-b border-stone-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <nav className="flex items-center gap-2 text-xs text-stone-400 flex-wrap">
            <Link href="/" className="hover:text-green-700 transition-colors font-medium">Home</Link>
            <ChevronRight className="w-3 h-3 flex-shrink-0" />
            <Link href="/products" className="hover:text-green-700 transition-colors font-medium">Products</Link>
            <ChevronRight className="w-3 h-3 flex-shrink-0" />
            <span className="text-green-800 font-semibold line-clamp-1">{product.name}</span>
          </nav>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-14">

        {/* Back button */}
        <button
          onClick={() => navigate(-1 as unknown as string)}
          className="inline-flex items-center gap-1.5 text-stone-500 hover:text-green-800 text-sm font-medium mb-8 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          Back
        </button>

        {/* Main product grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 xl:gap-16 mb-16">

          {/* Left: Gallery */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:sticky lg:top-24 lg:self-start"
          >
            <ImageGallery images={product.images ?? []} emoji={product.emoji} name={product.name} />
          </motion.div>

          {/* Right: Product info */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="flex flex-col gap-6"
          >
            {/* Badges row */}
            <div className="flex items-center flex-wrap gap-2">
              {product.badge && (
                <span className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold px-3 py-1 rounded-full">
                  <Sparkles className="w-3 h-3" /> {product.badge}
                </span>
              )}
              {product.featured && (
                <span className="inline-flex items-center gap-1.5 bg-green-50 border border-green-200 text-green-700 text-xs font-bold px-3 py-1 rounded-full">
                  ⭐ Featured
                </span>
              )}
              {product.discount != null && product.discount > 0 && (
                <span className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 text-red-600 text-xs font-bold px-3 py-1 rounded-full">
                  <Tag className="w-3 h-3" /> {product.discount}% OFF
                </span>
              )}
              <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${inStock ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-red-50 border-red-200 text-red-600"}`}>
                <CheckCircle2 className="w-3 h-3" />
                {inStock ? "In Stock" : "Out of Stock"}
              </span>
            </div>

            {/* Name */}
            <div>
              <h1 className="font-serif text-3xl md:text-4xl font-bold text-green-900 leading-tight mb-2">
                {product.name}
              </h1>
              {product.description && (
                <p className="text-stone-500 text-sm leading-relaxed">{product.description}</p>
              )}
            </div>

            {/* Rating */}
            <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
              <StarRating rating={product.rating} size="lg" />
              <span className="text-base font-bold text-green-900">{product.rating.toFixed(1)}</span>
              <span className="text-stone-400 text-sm">({product.reviewCount} reviews)</span>
              <span className="text-stone-200">|</span>
              <button
                onClick={handleShare}
                className="flex items-center gap-1.5 text-stone-400 hover:text-green-700 text-sm font-medium transition-colors"
              >
                <Share2 className="w-4 h-4" /> Share
              </button>
            </div>

            {/* Size selector + Pricing */}
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-2xl p-5 border border-green-100">
              <p className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-3">Select Pack Size</p>
              <div className="grid grid-cols-2 gap-2 mb-4">
                {(["100g", "200g", "500g", "1000g"]).map((sz) => {
                  const sv = product.sizes?.[sz];
                  const szPrice = sv?.price ?? (sz === "100g" ? product.price : 0);
                  const szStock = sv?.stock ?? 0;
                  const isSelected = selectedSize === sz;
                  const isOos = szStock === 0;
                  const basePrice100 = product.sizes?.["100g"]?.price ?? product.price;
                  const weight = parseInt(sz);
                  const expectedProRataPrice = basePrice100 * (weight / 100);
                  const saving = !isOos && szPrice > 0 && weight > 100
                    ? Math.max(0, Math.round(100 - (szPrice / expectedProRataPrice) * 100))
                    : 0;
                  return (
                    <button
                      key={sz}
                      disabled={isOos}
                      onClick={() => setSelectedSize(sz)}
                      className={`flex flex-col items-start px-4 py-3 rounded-xl border-2 transition-all duration-200 ${isSelected ? "border-green-800 bg-white shadow-md" : isOos ? "border-stone-100 bg-white/30 opacity-50 cursor-not-allowed" : "border-stone-200 bg-white/50 hover:border-green-400"}`}
                    >
                      <div className="flex items-center gap-2 w-full mb-1">
                        <span className={`text-sm font-bold ${isSelected ? "text-green-900" : isOos ? "text-stone-400" : "text-stone-600"}`}>{sz}</span>
                        {isSelected && <div className="ml-auto w-4 h-4 rounded-full bg-green-800 flex items-center justify-center"><div className="w-1.5 h-1.5 bg-white rounded-full" /></div>}
                        {isOos && <span className="ml-auto text-[9px] font-bold text-red-400">OOS</span>}
                      </div>
                      {isOos ? (
                        <span className="font-serif text-base font-bold text-stone-300">—</span>
                      ) : (
                        <span className={`font-serif text-xl font-bold ${isSelected ? "text-green-900" : "text-stone-500"}`}>₹{szPrice}</span>
                      )}
                      {saving > 0 && (
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full mt-1">Save {saving}%</span>
                      )}
                    </button>
                  );
                })}
              </div>
              {product.originalPrice && (
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-stone-400 line-through text-sm">₹{product.originalPrice}</span>
                  {product.discount != null && product.discount > 0 && (
                    <span className="text-green-600 font-bold text-sm">Save ₹{product.originalPrice - (product.sizes?.[selectedSize]?.price ?? product.price)}</span>
                  )}
                </div>
              )}
              <p className="text-xs text-stone-500">Inclusive of all taxes · Free delivery</p>
            </div>

            {/* Stock warning */}
            {lowStock && (
              <div className="flex items-center gap-2 bg-orange-50 border border-orange-100 rounded-xl px-4 py-2.5">
                <span className="text-orange-500 text-lg">⚡</span>
                <p className="text-orange-700 text-sm font-semibold">Only {selectedSizeStock} left in {selectedSize} — order soon!</p>
              </div>
            )}

            {/* Quantity selector */}
            <div className="flex items-center gap-4">
              <span className="text-sm font-semibold text-stone-600">Quantity</span>
              <div className="flex items-center bg-white border-2 border-stone-200 rounded-xl overflow-hidden">
                <button
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  disabled={qty <= 1}
                  className="w-10 h-10 flex items-center justify-center text-stone-600 hover:bg-stone-50 disabled:opacity-30 transition-all"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-12 text-center font-bold text-green-900">{qty}</span>
                <button
                  onClick={() => setQty((q) => Math.min(selectedSizeStock, q + 1))}
                  disabled={qty >= selectedSizeStock || !inStock}
                  className="w-10 h-10 flex items-center justify-center text-stone-600 hover:bg-stone-50 disabled:opacity-30 transition-all"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {inStock && (
                <span className="text-xs text-stone-400">{selectedSizeStock} available</span>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex gap-3 flex-wrap">
              <button
                onClick={handleAddToCart}
                disabled={!inStock || addingCart}
                data-testid={`add-to-cart-${product.id}`}
                className="flex-1 min-w-[140px] flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm border-2 border-green-800 text-green-800 hover:bg-green-800 hover:text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {addingCart ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
                {addingCart ? "Adding…" : "Add to Cart"}
              </button>
              <button
                onClick={handleBuyNow}
                disabled={!inStock || buyingNow}
                data-testid={`buy-now-${product.id}`}
                className="flex-1 min-w-[140px] flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm bg-amber-500 text-white hover:bg-amber-400 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-amber-900/15"
              >
                {buyingNow ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                {buyingNow ? "Processing…" : "Buy Now"}
              </button>
              <button
                onClick={toggleWishlist}
                className={`w-12 h-12 rounded-xl flex items-center justify-center border-2 transition-all duration-200 ${isWishlisted ? "bg-rose-500 border-rose-500 text-white" : "border-stone-200 text-stone-400 hover:border-rose-300 hover:text-rose-500 bg-white"}`}
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? "fill-current" : ""}`} />
              </button>
            </div>

            {/* Trust badges */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              {[
                { icon: <Truck className="w-4 h-4 text-green-700" />, label: "Free Delivery" },
                { icon: <RotateCcw className="w-4 h-4 text-green-700" />, label: "7-Day Returns" },
                { icon: <Shield className="w-4 h-4 text-green-700" />, label: "100% Secure" },
              ].map(({ icon, label }) => (
                <div key={label} className="flex flex-col items-center gap-1.5 bg-white rounded-xl border border-stone-100 p-3 text-center">
                  {icon}
                  <span className="text-[11px] font-semibold text-stone-600">{label}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Detail Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden mb-16"
        >
          <div className="flex border-b border-stone-100">
            {(["description", "highlights", "delivery"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-4 text-sm font-semibold capitalize transition-all ${activeTab === tab ? "text-green-800 border-b-2 border-green-700 bg-green-50/50" : "text-stone-400 hover:text-stone-600"}`}
              >
                {tab === "description" ? "Description" : tab === "highlights" ? "✨ Highlights" : "🚚 Delivery"}
              </button>
            ))}
          </div>

          <div className="p-6 md:p-8">
            <AnimatePresence mode="wait">
              {activeTab === "description" && (
                <motion.div
                  key="description"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  <div>
                    <h3 className="font-serif text-xl font-bold text-green-900 mb-3">About this product</h3>
                    <p className="text-stone-600 leading-relaxed">
                      {product.description ?? "Pure, farm-fresh, and naturally crafted — this product is a labour of love from Indian farmers. Made with care, packed with love, and delivered straight to your doorstep without a single artificial ingredient."}
                    </p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {[
                      { label: "Origin", value: "Indian Farms" },
                      { label: "Type", value: "100% Natural" },
                      { label: "Packaging", value: "Freshly Packed, Airtight Sealed" },
                      { label: "Storage", value: "Store in a cool, dry place" },
                      { label: "Best Before", value: "See pack for details" },
                      { label: "Manufactured by", value: "FarmByGaavwala Partners" },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex flex-col gap-0.5 bg-stone-50 rounded-xl px-4 py-3">
                        <span className="text-xs font-bold text-stone-400 uppercase tracking-wide">{label}</span>
                        <span className="text-sm font-semibold text-stone-700">{value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 flex gap-3">
                    <Leaf className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-800 leading-relaxed">
                      <strong>Freshness Promise:</strong> All our products are sourced directly from verified farm partners and packed within 24 hours of harvest. Zero preservatives. Zero compromise.
                    </p>
                  </div>
                </motion.div>
              )}

              {activeTab === "highlights" && (
                <motion.div
                  key="highlights"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  <h3 className="font-serif text-xl font-bold text-green-900 mb-6">Why you'll love this</h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {HIGHLIGHTS.map(({ icon, label, desc }) => (
                      <div key={label} className="flex items-start gap-3 bg-gradient-to-br from-green-50 to-emerald-50 border border-green-100 rounded-2xl p-4">
                        <span className="text-2xl flex-shrink-0">{icon}</span>
                        <div>
                          <p className="font-bold text-green-900 text-sm">{label}</p>
                          <p className="text-xs text-stone-500 mt-0.5">{desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  {product.badge && (
                    <div className="mt-6 bg-amber-50 border border-amber-200 rounded-2xl p-5 flex gap-3 items-center">
                      <Sparkles className="w-6 h-6 text-amber-500 flex-shrink-0" />
                      <div>
                        <p className="font-bold text-amber-800">{product.badge}</p>
                        <p className="text-xs text-amber-600 mt-0.5">Special recognition for premium quality</p>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === "delivery" && (
                <motion.div
                  key="delivery"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-4"
                >
                  <h3 className="font-serif text-xl font-bold text-green-900 mb-6">Delivery & Returns</h3>
                  {[
                    {
                      icon: <Truck className="w-6 h-6 text-green-700" />,
                      title: "Free Delivery",
                      desc: "Free delivery on all orders. Estimated 3–5 business days across India.",
                      bg: "from-green-50 to-emerald-50 border-green-100",
                    },
                    {
                      icon: <RotateCcw className="w-6 h-6 text-amber-600" />,
                      title: "7-Day Easy Returns",
                      desc: "Not satisfied? Return within 7 days for a full refund — no questions asked.",
                      bg: "from-amber-50 to-yellow-50 border-amber-100",
                    },
                    {
                      icon: <Shield className="w-6 h-6 text-blue-600" />,
                      title: "Secure Packaging",
                      desc: "Every item is carefully packed to prevent damage and preserve freshness during transit.",
                      bg: "from-blue-50 to-sky-50 border-blue-100",
                    },
                    {
                      icon: <CheckCircle2 className="w-6 h-6 text-purple-600" />,
                      title: "Quality Guarantee",
                      desc: "If you receive a damaged or incorrect item, we will replace it immediately at no cost.",
                      bg: "from-purple-50 to-violet-50 border-purple-100",
                    },
                  ].map(({ icon, title, desc, bg }) => (
                    <div key={title} className={`flex gap-4 bg-gradient-to-r ${bg} border rounded-2xl p-5`}>
                      <div className="flex-shrink-0">{icon}</div>
                      <div>
                        <p className="font-bold text-stone-800 text-sm mb-1">{title}</p>
                        <p className="text-stone-500 text-xs leading-relaxed">{desc}</p>
                      </div>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Related Products */}
        {related.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mb-12"
          >
            <div className="flex items-center justify-between mb-8">
              <div>
                <span className="block text-amber-600 text-xs font-bold tracking-widest uppercase mb-2">You May Also Like</span>
                <h2 className="font-serif text-2xl md:text-3xl font-bold text-green-900">Related Products</h2>
              </div>
              <Link
                href="/products"
                className="text-sm font-semibold text-green-700 hover:text-green-600 transition-colors flex items-center gap-1"
              >
                View all <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {related.map((p) => (
                <RelatedProductCard
                  key={p.id}
                  product={p}
                  onNavigate={(s) => navigate(`/product/${s}`)}
                />
              ))}
            </div>
          </motion.section>
        )}

        {/* ── Reviews Section ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden mb-8"
        >
          <div className="flex items-center justify-between px-6 md:px-8 pt-6 md:pt-8 pb-5 border-b border-stone-50">
            <div>
              <h3 className="font-serif text-2xl font-bold text-green-900">Customer Reviews</h3>
              <p className="text-stone-400 text-sm mt-1">
                {reviewData ? `${reviewData.totalCount} verified review${reviewData.totalCount !== 1 ? "s" : ""}` : "Loading…"}
              </p>
            </div>
            {isAuthenticated && (
              <button
                onClick={() => { setEditingReview(null); setShowWriteModal(true); }}
                className="flex items-center gap-2 px-4 py-2.5 bg-green-800 text-white font-semibold text-sm rounded-xl hover:bg-green-700 transition-all shadow-sm"
              >
                <PenLine className="w-4 h-4" />
                Write a Review
              </button>
            )}
          </div>

          <div className="px-6 md:px-8 py-6 space-y-6">
            <RatingBreakdown
              averageRating={reviewData?.averageRating ?? null}
              totalCount={reviewData?.totalCount ?? 0}
              breakdown={reviewData?.ratingBreakdown ?? [{ star: 5, count: 0, percentage: 0 }, { star: 4, count: 0, percentage: 0 }, { star: 3, count: 0, percentage: 0 }, { star: 2, count: 0, percentage: 0 }, { star: 1, count: 0, percentage: 0 }]}
              isLoading={reviewsLoading}
              onFilterStar={(star) => setReviewFilters((f) => ({ ...f, stars: star, page: 1 }))}
              activeStar={reviewFilters.stars}
            />

            {!isAuthenticated && (
              <div className="text-center py-4 bg-amber-50 rounded-2xl border border-amber-100">
                <p className="text-sm text-amber-700">
                  <button onClick={() => navigate("/login")} className="font-semibold underline underline-offset-2 hover:text-amber-800">Sign in</button> to write a review
                </p>
              </div>
            )}

            <ReviewFilters
              filters={reviewFilters}
              onChange={(partial) => setReviewFilters((f) => ({ ...f, ...partial }))}
            />

            {reviewsLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-stone-50 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <Skeleton className="w-9 h-9 rounded-full" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-20" />
                      </div>
                    </div>
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                ))}
              </div>
            ) : !reviewData || reviewData.reviews.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-stone-100 rounded-2xl">
                <Star className="w-10 h-10 text-stone-200 mx-auto mb-3" />
                <p className="font-serif text-lg text-stone-400">No reviews yet</p>
                <p className="text-sm text-stone-300 mt-1">
                  {Object.values({ stars: reviewFilters.stars, verifiedOnly: reviewFilters.verifiedOnly, withPhotos: reviewFilters.withPhotos, withVideos: reviewFilters.withVideos }).some(Boolean)
                    ? "No reviews match your current filters."
                    : "Be the first to share your experience!"}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {reviewData.reviews.map((review, idx) => (
                  <ReviewCard
                    key={review.id}
                    review={review}
                    productId={product.id}
                    currentUserId={user?.id}
                    onEdit={(r) => { setEditingReview(r); setShowWriteModal(true); }}
                    index={idx}
                  />
                ))}
              </div>
            )}

            {reviewData && reviewData.total > (reviewFilters.limit ?? 10) && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  onClick={() => setReviewFilters((f) => ({ ...f, page: Math.max(1, (f.page ?? 1) - 1) }))}
                  disabled={(reviewFilters.page ?? 1) <= 1}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg border border-stone-200 text-stone-500 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>
                <span className="text-sm text-stone-500">
                  Page {reviewFilters.page ?? 1} of {Math.ceil(reviewData.total / (reviewFilters.limit ?? 10))}
                </span>
                <button
                  onClick={() => setReviewFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }))}
                  disabled={(reviewFilters.page ?? 1) >= Math.ceil(reviewData.total / (reviewFilters.limit ?? 10))}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg border border-stone-200 text-stone-500 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium transition-colors"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </motion.div>

        {/* ── Q&A Section ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mb-8"
        >
          <QASection productId={product.id} />
        </motion.div>

        {showWriteModal && (
          <WriteReviewModal
            productId={product.id}
            productName={product.name}
            editingReview={editingReview}
            onClose={() => { setShowWriteModal(false); setEditingReview(null); }}
          />
        )}
      </main>

      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
