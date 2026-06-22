import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useGetCart, useCreateOrder } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetCartQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Loader2, MapPin, CreditCard, Truck, Sprout, ShieldCheck, Ticket, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";
import { useStoreSettings, getDeliveryCharge } from "@/hooks/useStoreSettings";

type AppliedCoupon = { code: string; discount: number; message: string };

function readStoredCoupon(): AppliedCoupon | null {
  try { const s = sessionStorage.getItem("farm_coupon"); return s ? JSON.parse(s) : null; } catch { return null; }
}

export default function CheckoutPage() {
  const [, navigate] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { settings } = useStoreSettings();

  const { data: cart } = useGetCart({ query: { queryKey: getGetCartQueryKey(), enabled: isAuthenticated } });

  const [form, setForm] = useState({
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "razorpay">("cod");

  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(readStoredCoupon);
  const [couponInput, setCouponInput] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState("");

  const createOrder = useCreateOrder({
    mutation: {
      onSuccess(order) {
        sessionStorage.removeItem("farm_coupon");
        qc.invalidateQueries({ queryKey: getGetCartQueryKey() });
        qc.invalidateQueries({ queryKey: ["all-products"] });
        qc.invalidateQueries({ queryKey: ["featured-products"] });
        navigate(`/order-success?id=${order.id}`);
      },
      async onError(err: unknown) {
        let description = "Could not place order. Please try again.";
        try {
          const body = err && typeof err === "object" && "response" in err
            ? await (err as { response: Response }).response.json()
            : null;
          if (body?.stockErrors?.length) {
            description = body.stockErrors.join(" · ");
          } else if (body?.error) {
            description = body.error;
          }
        } catch {}
        toast({ title: "Order failed", description, variant: "destructive" });
      },
    },
  });

  useEffect(() => {
    if (!isAuthenticated) navigate("/login");
    else if (cart && cart.items.length === 0) navigate("/cart");
  }, [isAuthenticated, cart]);

  if (!isAuthenticated || !cart || cart.items.length === 0) return null;

  function update(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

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
    } catch { setCouponError("Failed to validate coupon."); } finally { setCouponLoading(false); }
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    sessionStorage.removeItem("farm_coupon");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.phone || !form.line1 || !form.city || !form.state || !form.pincode) {
      toast({ title: "Missing fields", description: "Please fill all required address fields", variant: "destructive" });
      return;
    }
    createOrder.mutate({
      data: {
        shippingAddress: { name: form.name, phone: form.phone, line1: form.line1, line2: form.line2 || null, city: form.city, state: form.state, pincode: form.pincode },
        paymentMethod,
        couponCode: appliedCoupon?.code,
      } as Parameters<typeof createOrder.mutate>[0]["data"],
    });
  }

  const subtotal = cart.total;
  const discount = appliedCoupon?.discount ?? 0;
  const deliveryCharge = getDeliveryCharge(subtotal - discount, settings);
  const finalTotal = Math.max(0, subtotal - discount) + deliveryCharge;
  const freeDeliveryThreshold = parseFloat(settings.free_delivery_above) || 0;
  const codEnabled = settings.cod_enabled !== "false";
  const razorpayEnabled = settings.razorpay_enabled !== "false";

  const inputClass = "h-12 rounded-xl border-stone-200 focus:border-amber-400 bg-white text-green-900 placeholder:text-stone-400 text-sm shadow-none";

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
        <div className="flex items-center gap-3 mb-10">
          <button
            onClick={() => navigate("/cart")}
            className="w-10 h-10 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-green-800 hover:border-green-200 transition-all shadow-sm hover:shadow-md"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-serif text-3xl font-bold text-green-900">Checkout</h1>
            <p className="text-stone-400 text-sm font-medium mt-0.5">Review and complete your order</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
            <div className="lg:col-span-2 space-y-5">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden"
              >
                <div className="px-6 py-5 border-b border-stone-50 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-green-900 flex items-center justify-center">
                    <MapPin className="w-4 h-4 text-amber-400" />
                  </div>
                  <div>
                    <h2 className="font-bold text-green-900">Delivery Address</h2>
                    <p className="text-stone-400 text-xs mt-0.5">Where should we deliver your order?</p>
                  </div>
                </div>
                <div className="p-6 grid grid-cols-2 gap-4">
                  <div className="col-span-2 space-y-1.5">
                    <Label className="text-green-900 font-semibold text-xs uppercase tracking-wide">Full Name *</Label>
                    <Input value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Ramesh Kumar" required className={inputClass} />
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <Label className="text-green-900 font-semibold text-xs uppercase tracking-wide">Phone Number *</Label>
                    <Input value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="+91 98765 43210" required className={inputClass} />
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <Label className="text-green-900 font-semibold text-xs uppercase tracking-wide">Address Line 1 *</Label>
                    <Input value={form.line1} onChange={(e) => update("line1", e.target.value)} placeholder="House no., Street name" required className={inputClass} />
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <Label className="text-green-900 font-semibold text-xs uppercase tracking-wide">Address Line 2</Label>
                    <Input value={form.line2} onChange={(e) => update("line2", e.target.value)} placeholder="Landmark, Area (optional)" className={inputClass} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-green-900 font-semibold text-xs uppercase tracking-wide">City *</Label>
                    <Input value={form.city} onChange={(e) => update("city", e.target.value)} placeholder="Mumbai" required className={inputClass} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-green-900 font-semibold text-xs uppercase tracking-wide">State *</Label>
                    <Input value={form.state} onChange={(e) => update("state", e.target.value)} placeholder="Maharashtra" required className={inputClass} />
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <Label className="text-green-900 font-semibold text-xs uppercase tracking-wide">Pincode *</Label>
                    <Input value={form.pincode} onChange={(e) => update("pincode", e.target.value)} placeholder="400001" required maxLength={6} className={`${inputClass} max-w-44`} />
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden"
              >
                <div className="px-6 py-5 border-b border-stone-50 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-green-900 flex items-center justify-center">
                    <CreditCard className="w-4 h-4 text-amber-400" />
                  </div>
                  <div>
                    <h2 className="font-bold text-green-900">Payment Method</h2>
                    <p className="text-stone-400 text-xs mt-0.5">Select how you'd like to pay</p>
                  </div>
                </div>
                <div className="p-6 space-y-3">
                  {([
                    { value: "cod", icon: Truck, label: "Cash on Delivery", desc: "Pay with cash when your order arrives at your door", emoji: "🚚", enabled: codEnabled },
                    { value: "razorpay", icon: CreditCard, label: "Online Payment (Razorpay)", desc: "UPI, Credit/Debit Cards, Net Banking & Wallets", emoji: "💳", enabled: razorpayEnabled },
                  ] as { value: "cod" | "razorpay"; icon: typeof Truck; label: string; desc: string; emoji: string; enabled: boolean }[])
                    .filter((opt) => opt.enabled)
                    .map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-center gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${
                        paymentMethod === opt.value
                          ? "border-amber-400 bg-amber-50/80 shadow-sm"
                          : "border-stone-200 hover:border-stone-300 hover:bg-stone-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        value={opt.value}
                        checked={paymentMethod === opt.value}
                        onChange={() => setPaymentMethod(opt.value)}
                        className="accent-amber-500 w-4 h-4"
                      />
                      <span className="text-2xl">{opt.emoji}</span>
                      <div className="flex-1">
                        <p className="font-bold text-green-900 text-sm">{opt.label}</p>
                        <p className="text-stone-500 text-xs mt-0.5">{opt.desc}</p>
                      </div>
                      {paymentMethod === opt.value && (
                        <div className="w-5 h-5 bg-amber-500 rounded-full flex items-center justify-center shrink-0">
                          <div className="w-2 h-2 bg-white rounded-full" />
                        </div>
                      )}
                    </label>
                  ))}
                </div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="bg-white rounded-3xl border border-stone-100 shadow-sm h-fit overflow-hidden"
            >
              <div className="px-6 py-5 border-b border-stone-50 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-green-900 flex items-center justify-center">
                  <Sprout className="w-4 h-4 text-amber-400" />
                </div>
                <h2 className="font-bold text-green-900">Order Summary</h2>
              </div>
              <div className="p-6">
                <div className="space-y-2.5 mb-5">
                  {cart.items.map((item) => {
                    type ItemWithSize = typeof item & { size?: string };
                    const sz = (item as ItemWithSize).size ?? "100g";
                    const sizes = (item.product as { sizes?: Record<string, { price: number; stock: number }> } | null)?.sizes;
                    const sizePrice = sizes?.[sz]?.price ?? item.product?.price ?? 0;
                    return (
                    <div key={item.id} className="flex justify-between text-sm gap-2">
                      <span className="text-stone-500 truncate flex items-center gap-1.5 min-w-0">
                        <span className="shrink-0">{item.product?.emoji}</span>
                        <span className="truncate">{item.product?.name}</span>
                        {(item as ItemWithSize).size && <span className="bg-stone-100 text-stone-500 text-[10px] font-bold px-1 rounded shrink-0">{(item as ItemWithSize).size}</span>}
                        <span className="text-stone-400 shrink-0 font-medium">×{item.quantity}</span>
                      </span>
                      <span className="font-bold text-green-900 shrink-0">₹{sizePrice * item.quantity}</span>
                    </div>
                    );
                  })}
                </div>

                <div className="border-t border-dashed border-stone-200 pt-4 space-y-2.5 mb-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-stone-500 font-medium">Subtotal</span>
                    <span className="font-bold text-green-900">₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-stone-500 font-medium">Delivery</span>
                    {deliveryCharge === 0 ? (
                      <span className="font-bold text-emerald-600">FREE 🚚</span>
                    ) : (
                      <span className="font-bold text-green-900">₹{deliveryCharge}</span>
                    )}
                  </div>
                  {freeDeliveryThreshold > 0 && deliveryCharge > 0 && (
                    <p className="text-[11px] text-amber-600 font-medium">
                      Add ₹{Math.max(0, freeDeliveryThreshold - (subtotal - discount))} more for free delivery 🚚
                    </p>
                  )}
                  {appliedCoupon && (
                    <div className="flex justify-between text-sm">
                      <span className="text-emerald-700 font-medium flex items-center gap-1.5">
                        <Ticket className="w-3.5 h-3.5" />
                        <span className="font-mono font-bold">{appliedCoupon.code}</span>
                        <button type="button" onClick={handleRemoveCoupon} className="text-stone-400 hover:text-red-500 transition-colors ml-0.5">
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
                        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleApplyCoupon())}
                        placeholder="Coupon code"
                        maxLength={32}
                        className="flex-1 h-10 px-3 rounded-xl border border-stone-200 text-sm font-mono focus:outline-none focus:border-amber-400 placeholder:normal-case placeholder:text-stone-400 text-green-900"
                      />
                      <button
                        type="button"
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
                  <span className="font-bold text-green-900">Total</span>
                  <div className="text-right">
                    {appliedCoupon && <p className="text-stone-400 text-sm line-through">₹{subtotal}</p>}
                    <span className="font-serif text-3xl font-bold text-green-900">₹{finalTotal}</span>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full h-12 bg-amber-500 hover:bg-amber-400 text-white font-bold rounded-2xl shadow-md shadow-amber-900/15 text-[15px] hover:scale-[1.02] transition-all duration-200 active:scale-[0.98]"
                  disabled={createOrder.isPending}
                >
                  {createOrder.isPending ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Placing Order…</>
                  ) : (
                    `Place Order · ₹${finalTotal}`
                  )}
                </Button>

                <div className="flex items-center justify-center gap-1.5 mt-4 text-xs text-stone-400 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-green-600" />
                  Secure checkout · Free delivery · All orders
                </div>
              </div>
            </motion.div>
          </div>
        </form>
      </div>

      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
