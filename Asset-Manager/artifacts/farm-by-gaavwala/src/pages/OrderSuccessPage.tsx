import { useSearch, Link } from "wouter";
import { useGetOrder, getGetOrderQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ShoppingBag, Home, Sprout } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { motion } from "framer-motion";

export default function OrderSuccessPage() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const orderId = parseInt(params.get("id") ?? "0");
  const { isAuthenticated } = useAuth();

  const { data: order } = useGetOrder(orderId, { query: { queryKey: getGetOrderQueryKey(orderId), enabled: isAuthenticated && orderId > 0 } });

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-stone-100 overflow-hidden"
      >
        <div
          className="px-8 py-10 text-center"
          style={{ background: "linear-gradient(135deg, #1B4332 0%, #2d6a4f 100%)" }}
        >
          <motion.div
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            className="w-20 h-20 rounded-full bg-green-400/20 border-2 border-green-400/40 flex items-center justify-center mx-auto mb-5"
          >
            <CheckCircle2 className="w-10 h-10 text-green-300" />
          </motion.div>
          <h1 className="font-serif text-3xl font-bold text-white mb-2">Order Placed!</h1>
          <p className="text-white/65 text-sm leading-relaxed">
            Thank you for choosing Farm By Gaavwala. We'll start preparing your fresh farm products right away!
          </p>
          <div className="flex items-center justify-center gap-2 mt-4">
            <Sprout className="w-4 h-4 text-amber-400" />
            <span className="text-amber-300 text-xs font-semibold">Gaavwala Ki Guarantee</span>
          </div>
        </div>

        <div className="p-6">
          {order && (
            <div className="bg-amber-50 rounded-2xl border border-amber-100 p-5 mb-6 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-stone-500">Order ID</span>
                <span className="font-bold text-amber-600">#{order.id}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-stone-500">Status</span>
                <span className="font-bold text-green-700 capitalize flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-green-500 rounded-full" />
                  {order.status}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-stone-500">Payment</span>
                <span className="font-semibold text-green-900 capitalize">
                  {order.paymentMethod === "cod" ? "💵 Cash on Delivery" : "💳 Online Payment"}
                </span>
              </div>
              <div className="border-t border-amber-200 pt-3">
                <div className="flex justify-between text-sm font-bold mb-3">
                  <span className="text-green-900">Total</span>
                  <span className="font-serif text-xl text-green-800">₹{order.total}</span>
                </div>
                <div className="space-y-1.5">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between text-xs text-stone-500">
                      <span>{item.name} × {item.quantity}</span>
                      <span className="font-medium text-green-900">₹{item.price * item.quantity}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <Button
              asChild
              className="h-12 bg-green-800 hover:bg-green-700 text-white rounded-xl font-bold shadow-sm"
            >
              <Link href="/orders">
                <ShoppingBag className="w-4 h-4 mr-2" />
                View My Orders
              </Link>
            </Button>
            <Button
              variant="outline"
              asChild
              className="h-12 border-stone-200 text-green-900 rounded-xl font-semibold hover:bg-amber-50 hover:border-amber-200"
            >
              <Link href="/">
                <Home className="w-4 h-4 mr-2" />
                Continue Shopping
              </Link>
            </Button>
          </div>

          <p className="text-center text-xs text-stone-400 mt-4">
            🌿 Free delivery on all orders · Estimated 3–5 business days
          </p>
        </div>
      </motion.div>
    </div>
  );
}
