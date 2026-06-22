import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { ArrowLeft, User2, Mail, Phone, ShieldCheck, ShoppingBag, Heart, LogOut, ChevronRight, Sprout } from "lucide-react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";

export default function ProfilePage() {
  const [, navigate] = useLocation();
  const { user, isAuthenticated, logout } = useAuth();

  if (!isAuthenticated) { navigate("/login"); return null; }

  function handleLogout() {
    logout();
    navigate("/");
  }

  const initials = user?.name?.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2) ?? "U";

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}>
      <Navbar />

      <div className="max-w-lg mx-auto px-4 sm:px-6 pt-28 pb-20">
        <div className="flex items-center gap-3 mb-10">
          <button
            onClick={() => navigate("/")}
            className="w-10 h-10 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-green-800 hover:border-green-200 transition-all shadow-sm hover:shadow-md"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-serif text-3xl font-bold text-green-900">My Profile</h1>
            <p className="text-stone-400 text-sm font-medium mt-0.5">Manage your account</p>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden mb-5"
        >
          <div className="relative px-6 py-10 overflow-hidden" style={{ background: "linear-gradient(135deg, #071510 0%, #1B4332 45%, #2d6a4f 100%)" }}>
            <div className="absolute inset-0" style={{ backgroundImage: "radial-gradient(ellipse at 80% 20%, rgba(245,158,11,0.2) 0%, transparent 55%)" }} />
            <div className="relative flex items-center gap-5">
              <div className="relative">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center shadow-2xl">
                  <span className="font-serif text-3xl font-bold text-white">{initials}</span>
                </div>
                <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-white" />
                </div>
              </div>
              <div>
                <h2 className="font-serif text-2xl font-bold text-white leading-tight">{user?.name}</h2>
                <p className="text-white/55 text-sm mt-0.5">{user?.email}</p>
                {user?.role === "admin" && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] bg-amber-400/20 border border-amber-400/30 text-amber-300 px-3 py-1 rounded-full mt-2.5 font-bold">
                    <ShieldCheck className="w-3 h-3" /> Admin Account
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="p-5 space-y-2.5">
            <div className="flex items-center gap-3 py-3 px-4 rounded-2xl bg-stone-50 border border-stone-100">
              <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center">
                <Mail className="w-3.5 h-3.5 text-amber-700" />
              </div>
              <div>
                <p className="text-[10px] text-stone-400 font-semibold uppercase tracking-wide">Email</p>
                <p className="text-green-900 text-sm font-semibold">{user?.email}</p>
              </div>
            </div>
            {user?.phone && (
              <div className="flex items-center gap-3 py-3 px-4 rounded-2xl bg-stone-50 border border-stone-100">
                <div className="w-8 h-8 rounded-xl bg-green-100 flex items-center justify-center">
                  <Phone className="w-3.5 h-3.5 text-green-700" />
                </div>
                <div>
                  <p className="text-[10px] text-stone-400 font-semibold uppercase tracking-wide">Phone</p>
                  <p className="text-green-900 text-sm font-semibold">{user.phone}</p>
                </div>
              </div>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-2 gap-3 mb-4"
        >
          <Link
            href="/orders"
            className="group bg-white rounded-2xl border border-stone-100 shadow-sm p-5 flex flex-col items-center gap-3 hover:shadow-lg hover:border-green-200 hover:-translate-y-1 transition-all duration-200"
          >
            <div className="w-13 h-13 rounded-2xl bg-green-50 border border-green-100 flex items-center justify-center group-hover:bg-green-100 transition-colors">
              <ShoppingBag className="w-6 h-6 text-green-700" />
            </div>
            <span className="text-sm font-bold text-green-900">My Orders</span>
          </Link>
          <Link
            href="/wishlist"
            className="group bg-white rounded-2xl border border-stone-100 shadow-sm p-5 flex flex-col items-center gap-3 hover:shadow-lg hover:border-rose-200 hover:-translate-y-1 transition-all duration-200"
          >
            <div className="w-13 h-13 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center group-hover:bg-rose-100 transition-colors">
              <Heart className="w-6 h-6 text-rose-500" />
            </div>
            <span className="text-sm font-bold text-green-900">Wishlist</span>
          </Link>
        </motion.div>

        {user?.role === "admin" && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mb-4"
          >
            <Link
              href="/admin"
              className="group flex items-center justify-between bg-gradient-to-r from-amber-50 to-amber-100/60 border border-amber-200 rounded-2xl p-4 hover:shadow-md hover:border-amber-300 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-200 flex items-center justify-center group-hover:bg-amber-300 transition-colors">
                  <ShieldCheck className="w-5 h-5 text-amber-800" />
                </div>
                <div>
                  <span className="font-bold text-amber-800 text-sm block">Admin Panel</span>
                  <span className="text-amber-600/70 text-xs">Manage products, orders & more</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-600 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </motion.div>
        )}

        <motion.button
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 py-4 bg-white border border-red-200 text-red-500 hover:bg-red-50 hover:text-red-600 rounded-2xl font-bold text-sm transition-all shadow-sm hover:shadow-md"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </motion.button>
      </div>

      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
