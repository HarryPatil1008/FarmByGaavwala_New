import { Link, useLocation } from "wouter";
import { useListOrders, useCancelOrder } from "@workspace/api-client-react";
import { getListOrdersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Package, XCircle, Truck, CheckCircle2, Clock, RotateCcw } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

const STATUS_STYLES: Record<string, { bg: string; text: string; border: string; icon: typeof Clock }> = {
  pending:    { bg: "bg-yellow-50",  text: "text-yellow-700",  border: "border-yellow-200",  icon: Clock },
  confirmed:  { bg: "bg-blue-50",    text: "text-blue-700",    border: "border-blue-200",    icon: CheckCircle2 },
  processing: { bg: "bg-purple-50",  text: "text-purple-700",  border: "border-purple-200",  icon: RotateCcw },
  shipped:    { bg: "bg-indigo-50",  text: "text-indigo-700",  border: "border-indigo-200",  icon: Truck },
  delivered:  { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", icon: CheckCircle2 },
  cancelled:  { bg: "bg-red-50",     text: "text-red-600",     border: "border-red-200",     icon: XCircle },
};

export default function OrdersPage() {
  const [, navigate] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: orders, isLoading } = useListOrders({ query: { queryKey: getListOrdersQueryKey(), enabled: isAuthenticated } });

  const cancelOrder = useCancelOrder({
    mutation: {
      onSuccess() {
        qc.invalidateQueries({ queryKey: getListOrdersQueryKey() });
        toast({ title: "Order cancelled" });
      },
      onError() {
        toast({ title: "Cannot cancel order", variant: "destructive" });
      },
    },
  });

  if (!isAuthenticated) { navigate("/login"); return null; }

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
      <div className="flex flex-col items-center gap-3">
        <div className="animate-spin rounded-full h-10 w-10 border-3 border-amber-500 border-t-transparent" />
        <p className="text-stone-400 text-sm font-medium">Loading your orders…</p>
      </div>
    </div>
  );

  const sortedOrders = [...(orders ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
      <Navbar />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-28 pb-20">
        <div className="flex items-center gap-3 mb-10">
          <button
            onClick={() => navigate("/")}
            className="w-10 h-10 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-green-800 hover:border-green-200 transition-all shadow-sm hover:shadow-md"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-serif text-3xl font-bold text-green-900">My Orders</h1>
            <p className="text-stone-400 text-sm font-medium mt-0.5">
              {sortedOrders.length} order{sortedOrders.length !== 1 ? "s" : ""} placed
            </p>
          </div>
        </div>

        {sortedOrders.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-24"
          >
            <div className="w-28 h-28 bg-gradient-to-br from-amber-100 to-amber-50 rounded-full flex items-center justify-center mx-auto mb-7 text-6xl shadow-inner">
              📦
            </div>
            <h2 className="font-serif text-3xl font-bold text-green-900 mb-3">No orders yet</h2>
            <p className="text-stone-500 mb-9 max-w-xs mx-auto text-sm leading-relaxed">Start shopping to see your farm-fresh orders here!</p>
            <Button asChild className="bg-amber-500 hover:bg-amber-400 text-white rounded-full px-10 h-13 font-bold shadow-lg shadow-amber-900/15 text-[15px] hover:scale-105 transition-all duration-200">
              <Link href="/products">Shop Now 🌾</Link>
            </Button>
          </motion.div>
        ) : (
          <div className="space-y-4">
            {sortedOrders.map((order, idx) => {
              const style = STATUS_STYLES[order.status] ?? { bg: "bg-stone-50", text: "text-stone-600", border: "border-stone-200", icon: Package };
              const StatusIcon = style.icon;
              return (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden hover:shadow-lg hover:shadow-stone-200/50 transition-all duration-200"
                >
                  <div className="flex items-center justify-between px-6 py-4 border-b border-stone-50">
                    <div>
                      <p className="font-bold text-green-900 text-sm">
                        Order <span className="text-amber-600 font-serif">#{order.id}</span>
                      </p>
                      <p className="text-xs text-stone-400 font-medium mt-0.5">
                        {new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
                      </p>
                    </div>
                    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${style.bg} ${style.text} ${style.border}`}>
                      <StatusIcon className="w-3.5 h-3.5" />
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </div>
                  </div>

                  <div className="px-6 py-4">
                    <div className="space-y-2 mb-5">
                      {order.items.map((item) => (
                        <div key={item.id} className="flex justify-between text-sm items-center">
                          <span className="text-stone-600 font-medium flex items-center gap-1.5 flex-wrap">
                            {item.name}
                            {(item as typeof item & { size?: string }).size && (
                              <span className="bg-stone-100 text-stone-500 text-[10px] font-bold px-1.5 py-0.5 rounded">
                                {(item as typeof item & { size?: string }).size}
                              </span>
                            )}
                            <span className="text-stone-400">×{item.quantity}</span>
                          </span>
                          <span className="font-bold text-green-900">₹{item.price * item.quantity}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-dashed border-stone-200">
                      <div>
                        <p className="font-bold text-green-900 text-2xl font-serif">₹{order.total}</p>
                        <p className="text-xs text-stone-400 font-medium mt-0.5">
                          {order.paymentMethod === "cod" ? "💵 Cash on Delivery" : "💳 Online Payment"} · <span className="capitalize">{order.paymentStatus}</span>
                        </p>
                      </div>
                      {["pending", "confirmed"].includes(order.status) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => cancelOrder.mutate({ id: order.id })}
                          className="text-red-500 border-red-200 hover:bg-red-50 hover:text-red-600 rounded-xl h-9 text-xs font-bold"
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" /> Cancel Order
                        </Button>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
