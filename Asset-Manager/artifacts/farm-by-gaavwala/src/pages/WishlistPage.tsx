import { Link, useLocation } from "wouter";
import { useGetWishlist, useRemoveFromWishlist, useAddCartItem } from "@workspace/api-client-react";
import { getGetWishlistQueryKey, getGetCartQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Heart, ShoppingCart, Trash2, ArrowLeft, ShoppingBag } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

export default function WishlistPage() {
  const [, navigate] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: wishlist, isLoading } = useGetWishlist({ query: { queryKey: getGetWishlistQueryKey(), enabled: isAuthenticated } });

  const removeItem = useRemoveFromWishlist({ mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getGetWishlistQueryKey() }) } });
  const addToCart = useAddCartItem({
    mutation: {
      onSuccess() {
        qc.invalidateQueries({ queryKey: getGetCartQueryKey() });
        toast({ title: "Added to cart! 🛒" });
      },
    },
  });

  if (!isAuthenticated) { navigate("/login"); return null; }

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
      <div className="flex flex-col items-center gap-3">
        <div className="animate-spin rounded-full h-10 w-10 border-3 border-rose-400 border-t-transparent" />
        <p className="text-stone-400 text-sm font-medium">Loading your wishlist…</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
        <div className="flex items-center gap-3 mb-10">
          <button
            onClick={() => navigate("/")}
            className="w-10 h-10 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-green-800 hover:border-green-200 transition-all shadow-sm hover:shadow-md"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-serif text-3xl font-bold text-green-900">My Wishlist</h1>
            <p className="text-stone-400 text-sm font-medium mt-0.5">
              {wishlist?.length ?? 0} saved item{(wishlist?.length ?? 0) !== 1 ? "s" : ""}
            </p>
          </div>
          {(wishlist?.length ?? 0) > 0 && (
            <div className="ml-auto flex items-center gap-1.5 bg-rose-50 border border-rose-100 px-3 py-1.5 rounded-full">
              <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
              <span className="text-xs font-bold text-rose-600">{wishlist?.length} saved</span>
            </div>
          )}
        </div>

        {!wishlist?.length ? (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-24"
          >
            <div className="w-28 h-28 bg-gradient-to-br from-rose-100 to-pink-50 rounded-full flex items-center justify-center mx-auto mb-7 text-6xl shadow-inner">
              🤍
            </div>
            <h2 className="font-serif text-3xl font-bold text-green-900 mb-3">Your wishlist is empty</h2>
            <p className="text-stone-500 mb-9 max-w-xs mx-auto text-sm leading-relaxed">Save your favourite farm-fresh products and come back to them anytime.</p>
            <Button asChild className="bg-amber-500 hover:bg-amber-400 text-white rounded-full px-10 h-13 font-bold shadow-lg shadow-amber-900/15 text-[15px] hover:scale-105 transition-all duration-200">
              <Link href="/products">
                <ShoppingBag className="w-4 h-4 mr-2" />
                Explore Products
              </Link>
            </Button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {wishlist.map((item, idx) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.07 }}
                whileHover={{ y: -5, transition: { duration: 0.2 } }}
                className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden hover:shadow-xl hover:shadow-stone-200/60 transition-all duration-300 group"
              >
                <div className="h-44 bg-gradient-to-br from-amber-50 to-green-50 flex items-center justify-center text-6xl relative overflow-hidden">
                  {item.product?.images?.[0] ? (
                    <img src={item.product.images[0]} alt={item.product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-400" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                  ) : (
                    <span className="group-hover:scale-110 transition-transform duration-300 drop-shadow">{item.product?.emoji ?? "🌿"}</span>
                  )}
                  <button
                    onClick={() => removeItem.mutate({ productId: item.productId })}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center text-rose-400 hover:text-rose-600 hover:bg-white shadow-sm transition-all opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-5">
                  <h3 className="font-bold text-green-900 mb-1.5 leading-tight text-sm line-clamp-2">{item.product?.name}</h3>
                  <div className="flex items-baseline gap-2 mb-4">
                    {(() => {
                      const sizes = item.product?.sizes as Record<string, { price: number; stock: number }> | undefined;
                      const activePrices = sizes
                        ? Object.values(sizes).filter((s) => s.stock > 0 && s.price > 0).map((s) => s.price)
                        : [];
                      const fromPrice = activePrices.length > 0 ? Math.min(...activePrices) : (item.product?.price ?? 0);
                      const isFrom = activePrices.length > 0;
                      return (
                        <>
                          {isFrom && <span className="text-xs text-stone-500 font-medium">from</span>}
                          <span className="font-bold text-green-900 text-xl">₹{fromPrice}</span>
                          {item.product?.originalPrice && (
                            <span className="text-xs text-stone-400 line-through">₹{item.product.originalPrice}</span>
                          )}
                        </>
                      );
                    })()}
                  </div>
                  <Button
                    className="w-full bg-amber-500 hover:bg-amber-400 text-white rounded-xl h-10 text-sm font-bold shadow-sm shadow-amber-900/10 transition-all duration-200"
                    onClick={() => addToCart.mutate({ data: { productId: item.productId, quantity: 1 } })}
                  >
                    <ShoppingCart className="w-3.5 h-3.5 mr-1.5" /> Add to Cart
                  </Button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
