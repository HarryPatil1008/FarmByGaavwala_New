import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useGetCart, useAddCartItem, useUpdateCartItem, useRemoveCartItem, useClearCart } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetCartQueryKey } from "@workspace/api-client-react";
import type { Cart, CartItemDetails } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Minus, Plus, Trash2, ShoppingBag, ArrowLeft, Sprout, ArrowRight, ShoppingCart, Ticket, X, Loader2, Lock, Tag } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

type OfferSummary = { offerId: number; offerName: string; offerType: string; offerPrice: number; individualTotal: number; savings: number };
type CartWithOffers = Cart & { offerSummaries?: OfferSummary[] };

type AppliedCoupon = { code: string; discount: number; message: string };

function readStoredCoupon(): AppliedCoupon | null {
  try { const s = sessionStorage.getItem("farm_coupon"); return s ? JSON.parse(s) : null; } catch { return null; }
}

export default function CartPage() {
  const [, navigate] = useLocation();
  const { isAuthenticated } = useAuth();
  const qc = useQueryClient();

  const { data: cartRaw, isLoading } = useGetCart({ query: { queryKey: getGetCartQueryKey(), enabled: isAuthenticated } });
  const cart = cartRaw as CartWithOffers | undefined;

  const updateItem = useUpdateCartItem({ mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getGetCartQueryKey() }) } });
  const removeItem = useRemoveCartItem({ mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getGetCartQueryKey() }) } });
  const clearCart = useClearCart({ mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getGetCartQueryKey() }) } });

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(readStoredCoupon);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState("");

  async function handleApplyCoupon() {
    const code = couponInput.trim();
    if (!code) return;
    setCouponLoading(true);
    setCouponError("");
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("farm_token")}` },
        body: JSON.stringify({ code, orderTotal: cart?.total ?? 0 }),
      });
      const data = await res.json();
      if (res.ok) {
        const message =
          data.discountType === "percentage"
            ? `${data.discountValue}% off applied! You save ₹${data.discountAmount}`
            : `₹${data.discountAmount} off applied!`;
        const coupon: AppliedCoupon = { code: data.code, discount: data.discountAmount, message };
        setAppliedCoupon(coupon);
        sessionStorage.setItem("farm_coupon", JSON.stringify(coupon));
        setCouponInput("");
      } else {
        setCouponError(data.error ?? "Invalid coupon code");
      }
    } catch { setCouponError("Failed to validate coupon. Try again."); } finally { setCouponLoading(false); }
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    sessionStorage.removeItem("farm_coupon");
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
        <Navbar />
        <div className="min-h-screen flex items-center justify-center p-4 pt-24">
          <div className="text-center max-w-sm">
            <div className="w-24 h-24 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6 text-5xl shadow-inner">🛒</div>
            <h2 className="font-serif text-2xl font-bold text-green-900 mb-2">Sign in to view your cart</h2>
            <p className="text-stone-500 mb-7 text-sm leading-relaxed">Access your saved items and checkout securely</p>
            <Button asChild className="bg-amber-500 hover:bg-amber-400 text-white rounded-full px-8 h-12 font-bold shadow-lg shadow-amber-900/15">
              <Link href="/login">Sign In</Link>
            </Button>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
      <div className="flex flex-col items-center gap-3">
        <div className="animate-spin rounded-full h-10 w-10 border-3 border-amber-500 border-t-transparent" />
        <p className="text-stone-400 text-sm font-medium">Loading your cart…</p>
      </div>
    </div>
  );

  const items = cart?.items ?? [];
  type CartItemWithSize = (typeof items)[0] & { size?: string };
  function getSizePrice(item: CartItemWithSize) {
    const sz = item.size ?? "100g";
    const sizes = (item.product as { sizes?: Record<string, { price: number; stock: number }> } | null)?.sizes;
    return sizes?.[sz]?.price ?? item.product?.price ?? 0;
  }
  const subtotal = cart?.total ?? 0;
  const discount = appliedCoupon?.discount ?? 0;
  const finalTotal = Math.max(0, subtotal - discount);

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
            <h1 className="font-serif text-3xl font-bold text-green-900">Your Cart</h1>
            <p className="text-stone-400 text-sm font-medium mt-0.5">
              {items.length} item{items.length !== 1 ? "s" : ""} · Free delivery on all orders
            </p>
          </div>
        </div>

        {items.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-24"
          >
            <div className="w-28 h-28 bg-gradient-to-br from-amber-100 to-amber-50 rounded-full flex items-center justify-center mx-auto mb-7 text-6xl shadow-inner">
              🛒
            </div>
            <h2 className="font-serif text-2xl font-bold text-green-900 mb-2">Your cart is empty</h2>
            <p className="text-stone-400 text-sm mb-8 leading-relaxed max-w-xs mx-auto">
              Discover our range of natural farm products and add them to your cart
            </p>
            <Button asChild className="bg-amber-500 hover:bg-amber-400 text-white rounded-full px-8 h-12 font-bold shadow-lg shadow-amber-900/15">
              <Link href="/products"><ShoppingBag className="w-4 h-4 mr-2" /> Browse Products</Link>
            </Button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-7">
            <div className="lg:col-span-3 space-y-3">
              {items.map((item, i) => {
                const isOfferItem = !!(item as CartItemDetails & { offerId?: number | null }).offerId;
                const isFree = !!(item as CartItemDetails & { isFree?: boolean }).isFree;
                const isLockedQty = isOfferItem && !isFree;
                return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className={`bg-white rounded-2xl border shadow-sm p-4 flex items-center gap-4 ${isOfferItem ? "border-amber-100 bg-gradient-to-r from-white to-amber-50/30" : "border-stone-100"}`}
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-stone-50 border border-stone-100">
                    {item.product?.images?.[0] ? (
                      <img src={item.product.images[0]} alt={item.product.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-2xl">{item.product?.emoji ?? "🌿"}</div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link href={`/products/${item.product?.slug}`}>
                        <p className="font-bold text-green-900 text-sm leading-tight hover:text-amber-600 transition-colors line-clamp-2 cursor-pointer">
                          {item.product?.name ?? "Product"}
                        </p>
                      </Link>
                      {(item as CartItemWithSize).size && (
                        <span className="inline-flex items-center bg-stone-100 text-stone-600 text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0">
                          {(item as CartItemWithSize).size}
                        </span>
                      )}
                      {isFree && (
                        <span className="inline-flex items-center gap-1 bg-emerald-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                          🎁 FREE
                        </span>
                      )}
                      {isOfferItem && !isFree && (
                        <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                          <Tag className="w-2.5 h-2.5" /> Offer
                        </span>
                      )}
                    </div>
                    {isFree ? (
                      <p className="text-emerald-600 text-xs mt-0.5 font-semibold">Complimentary item · ₹0</p>
                    ) : isOfferItem ? (
                      <p className="text-amber-600 text-xs mt-0.5 font-medium">Priced as part of combo offer</p>
                    ) : (
                      <p className="text-stone-400 text-xs mt-0.5">₹{getSizePrice(item as CartItemWithSize)} each</p>
                    )}
                  </div>

                  {isLockedQty ? (
                    <div className="flex items-center gap-1.5 bg-stone-50 rounded-full px-3 py-1.5 border border-stone-100 shrink-0">
                      <Lock className="w-3 h-3 text-stone-400" />
                      <span className="font-bold text-sm text-green-900">{item.quantity}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 bg-stone-50 rounded-full px-2 py-1.5 border border-stone-100 shrink-0">
                      <button
                        onClick={() => item.quantity > 1 ? updateItem.mutate({ id: item.id, data: { quantity: item.quantity - 1 } }) : removeItem.mutate({ id: item.id })}
                        className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white transition-colors text-stone-600 hover:text-green-800"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className={`w-7 text-center font-bold text-sm ${item.quantity > (item.product?.stock ?? Infinity) ? "text-red-500" : "text-green-900"}`}>{item.quantity}</span>
                      <button
                        onClick={() => updateItem.mutate({ id: item.id, data: { quantity: item.quantity + 1 } })}
                        disabled={item.quantity >= (item.product?.stock ?? Infinity) || isFree}
                        className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white transition-colors text-stone-600 hover:text-green-800 disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {isFree ? (
                    <p className="font-bold text-emerald-600 w-16 text-right text-base">FREE</p>
                  ) : isOfferItem ? (
                    <p className="font-bold text-amber-600 w-16 text-right text-base line-through text-sm text-stone-400">
                      ₹{(item.product?.price ?? 0) * item.quantity}
                    </p>
                  ) : (
                    <p className="font-bold text-green-900 w-16 text-right text-base">₹{getSizePrice(item as CartItemWithSize) * item.quantity}</p>
                  )}

                  <button
                    onClick={() => removeItem.mutate({ id: item.id })}
                    title={isLockedQty ? "Remove entire offer" : "Remove item"}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-stone-300 hover:text-red-500 hover:bg-red-50 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
                );
              })}

              <div className="flex justify-end pt-1">
                <button
                  onClick={() => clearCart.mutate()}
                  className="text-xs text-stone-400 hover:text-red-500 font-semibold transition-colors"
                >
                  Clear entire cart
                </button>
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="lg:col-span-2 bg-white rounded-3xl border border-stone-100 shadow-sm h-fit overflow-hidden"
            >
              <div className="px-6 py-5 flex items-center gap-2.5 border-b border-stone-50">
                <div className="w-8 h-8 rounded-full bg-green-900 flex items-center justify-center">
                  <Sprout className="w-4 h-4 text-amber-400" />
                </div>
                <h2 className="font-bold text-green-900 text-base">Order Summary</h2>
              </div>

              <div className="p-6">
                {(() => {
                  const offerSummaries = cart?.offerSummaries ?? [];
                  const offerItemsMap = new Map<number, typeof items>();
                  const regularSummaryItems: typeof items = [];
                  for (const item of items) {
                    const oid = (item as CartItemDetails & { offerId?: number | null }).offerId;
                    if (oid != null) {
                      const g = offerItemsMap.get(oid) ?? [];
                      g.push(item);
                      offerItemsMap.set(oid, g);
                    } else {
                      regularSummaryItems.push(item);
                    }
                  }
                  return (
                    <div className="space-y-2.5 mb-5">
                      {regularSummaryItems.map((item) => (
                        <div key={item.id} className="flex justify-between text-sm">
                          <span className="text-stone-500 truncate mr-2 flex items-center gap-1.5 min-w-0">
                            <span className="shrink-0">{item.product?.emoji}</span>
                            <span className="truncate">{item.product?.name}</span>
                            {(item as CartItemWithSize).size && <span className="text-stone-400 bg-stone-50 rounded px-1 text-[10px] font-bold shrink-0">{(item as CartItemWithSize).size}</span>}
                            <span className="text-stone-400 shrink-0 font-medium">×{item.quantity}</span>
                          </span>
                          <span className="font-semibold text-green-900 shrink-0">₹{getSizePrice(item as CartItemWithSize) * item.quantity}</span>
                        </div>
                      ))}

                      {offerSummaries.map((summary) => {
                        const groupItems = offerItemsMap.get(summary.offerId) ?? [];
                        return (
                          <div key={summary.offerId} className="rounded-xl bg-amber-50 border border-amber-100 px-3 py-2.5 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-600 uppercase tracking-wide">
                              <Tag className="w-3 h-3" /> {summary.offerName}
                            </div>
                            {groupItems.map((item) => {
                              const isFree = !!(item as CartItemDetails & { isFree?: boolean }).isFree;
                              return (
                                <div key={item.id} className="flex justify-between text-xs">
                                  <span className="text-stone-500 flex items-center gap-1.5 min-w-0 truncate mr-2">
                                    <span className="shrink-0">{item.product?.emoji}</span>
                                    <span className="truncate">{item.product?.name}</span>
                                    <span className="text-stone-400 shrink-0">×{item.quantity}</span>
                                    {isFree && <span className="bg-emerald-100 text-emerald-700 text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0">FREE</span>}
                                  </span>
                                  {isFree ? (
                                    <span className="font-semibold text-emerald-600 shrink-0">₹0</span>
                                  ) : (
                                    <span className="text-stone-400 line-through shrink-0 text-[11px]">₹{getSizePrice(item as CartItemWithSize) * item.quantity}</span>
                                  )}
                                </div>
                              );
                            })}
                            <div className="flex justify-between items-center pt-1 border-t border-amber-200">
                              <span className="text-xs font-bold text-amber-700">Offer price</span>
                              <span className="font-bold text-green-900 text-sm">₹{summary.offerPrice}</span>
                            </div>
                            {summary.savings > 0 && (
                              <div className="flex justify-between items-center text-[11px]">
                                <span className="text-emerald-600 font-semibold">You save</span>
                                <span className="font-bold text-emerald-600">-₹{summary.savings}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                <div className="border-t border-dashed border-stone-200 pt-4 space-y-2.5 mb-4">
                  {(cart?.offerSummaries ?? []).length > 0 && (() => {
                    const totalSavings = (cart?.offerSummaries ?? []).reduce((s, o) => s + o.savings, 0);
                    return totalSavings > 0 ? (
                      <div className="flex justify-between text-sm">
                        <span className="text-emerald-600 font-medium flex items-center gap-1.5">🎁 Offer savings</span>
                        <span className="font-bold text-emerald-600">-₹{totalSavings}</span>
                      </div>
                    ) : null;
                  })()}
                  <div className="flex justify-between text-sm">
                    <span className="text-stone-500 font-medium">Subtotal</span>
                    <span className="font-bold text-green-900">₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-stone-500 font-medium">Delivery</span>
                    <span className="font-bold text-emerald-600">FREE 🚚</span>
                  </div>
                  {appliedCoupon && (
                    <div className="flex justify-between text-sm">
                      <span className="text-emerald-700 font-medium flex items-center gap-1.5">
                        <Ticket className="w-3.5 h-3.5" />
                        <span className="font-mono font-bold">{appliedCoupon.code}</span>
                        <button onClick={handleRemoveCoupon} className="text-stone-400 hover:text-red-500 transition-colors ml-0.5">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                      <span className="font-bold text-emerald-600">-₹{appliedCoupon.discount}</span>
                    </div>
                  )}
                </div>

                {!appliedCoupon ? (
                  <div className="mb-4">
                    <div className="flex gap-2">
                      <input
                        value={couponInput}
                        onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCouponError(""); }}
                        onKeyDown={(e) => e.key === "Enter" && handleApplyCoupon()}
                        placeholder="Coupon code"
                        maxLength={32}
                        className="flex-1 h-10 px-3 rounded-xl border border-stone-200 text-sm font-mono focus:outline-none focus:border-amber-400 placeholder:normal-case placeholder:text-stone-400 text-green-900"
                      />
                      <button
                        onClick={handleApplyCoupon}
                        disabled={couponLoading || !couponInput.trim()}
                        className="h-10 px-4 bg-green-900 hover:bg-green-800 text-white font-bold rounded-xl text-sm transition-all disabled:opacity-40 flex items-center gap-1.5"
                      >
                        {couponLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Apply"}
                      </button>
                    </div>
                    {couponError && <p className="text-red-500 text-xs mt-1.5 font-medium">{couponError}</p>}
                  </div>
                ) : (
                  <div className="mb-4 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2.5">
                    <p className="text-emerald-700 text-xs font-semibold">🎉 {appliedCoupon.message}</p>
                  </div>
                )}

                <div className="flex justify-between items-baseline border-t border-stone-100 pt-4 mb-6">
                  <span className="font-bold text-green-900 text-base">Total</span>
                  <div className="text-right">
                    {appliedCoupon && <p className="text-stone-400 text-sm line-through">₹{subtotal}</p>}
                    <span className="text-green-900 font-serif text-3xl font-bold">₹{finalTotal}</span>
                  </div>
                </div>

                {(() => {
                  const outOfStockItems = items.filter((i) => (i.product?.stock ?? 1) === 0);
                  const overStockItems = items.filter((i) => i.quantity > (i.product?.stock ?? Infinity));
                  if (outOfStockItems.length > 0 || overStockItems.length > 0) {
                    return (
                      <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-100 text-xs text-red-600 font-medium">
                        ⚠️ Some items in your cart have stock issues — please update quantities before checkout.
                      </div>
                    );
                  }
                  return null;
                })()}
                <Button
                  className="w-full h-13 bg-amber-500 hover:bg-amber-400 text-white font-bold rounded-2xl shadow-md shadow-amber-900/15 text-[15px] hover:scale-[1.02] transition-all duration-200 active:scale-[0.98]"
                  onClick={() => navigate("/checkout")}
                >
                  Proceed to Checkout
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>

                <div className="mt-5 pt-5 border-t border-stone-50">
                  <div className="flex items-center justify-center gap-4">
                    {["🔒 Secure", "🌿 Natural", "🚚 Free Delivery"].map((item) => (
                      <span key={item} className="text-[10px] text-stone-400 font-semibold">{item}</span>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </div>

      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
