import { motion } from "framer-motion";
import { ArrowRight, ChevronDown, Leaf, ShoppingBag, Star } from "lucide-react";
import { Link } from "wouter";

const marqueeItems = [
  "🌿 100% Natural", "👨‍🌾 50+ Farmer Partners", "🏆 FSSAI Certified",
  "📦 Free Delivery", "🌾 Farm Fresh", "✅ No Preservatives",
  "🍯 Pure Honey", "🌶️ Authentic Spices", "🧈 A2 Bilona Ghee",
];

export default function Hero() {
  return (
    <section
      id="home"
      data-testid="hero-section"
      className="relative min-h-screen flex flex-col overflow-hidden pt-14"
    >
      <div className="absolute inset-0" style={{ background: "linear-gradient(155deg, #071510 0%, #0d2116 15%, #1B4332 40%, #2d6a4f 62%, #3a5c41 80%, #4a3d14 100%)" }} />

      <div className="absolute inset-0" style={{
        backgroundImage: `
          radial-gradient(ellipse at 10% 90%, rgba(217,119,6,0.25) 0%, transparent 42%),
          radial-gradient(ellipse at 90% 10%, rgba(120,80,40,0.20) 0%, transparent 38%),
          radial-gradient(ellipse at 50% 50%, rgba(45,106,79,0.18) 0%, transparent 55%)
        `
      }} />

      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`
      }} />

      <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-transparent to-black/50" />

      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(5)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full opacity-[0.07]"
            style={{
              width: `${100 + i * 50}px`,
              height: `${100 + i * 50}px`,
              border: "1px solid rgba(240,192,64,0.6)",
              left: `${[8, 78, 18, 88, 55][i]}%`,
              top: `${[12, 20, 72, 60, 85][i]}%`,
            }}
            animate={{ scale: [1, 1.1, 1], opacity: [0.05, 0.12, 0.05] }}
            transition={{ repeat: Infinity, duration: 5 + i, delay: i * 0.7 }}
          />
        ))}
      </div>

      <div className="relative z-10 flex-1 flex items-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            <div>
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55 }}
                className="inline-flex items-center gap-2.5 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-4 py-2 mb-8"
                data-testid="hero-badge"
              >
                <motion.span animate={{ scale: [1, 1.4, 1] }} transition={{ repeat: Infinity, duration: 2 }} className="w-2 h-2 bg-amber-400 rounded-full shadow-sm shadow-amber-400" />
                <span className="text-amber-200 text-[11px] font-bold tracking-[0.18em] uppercase">
                  Gaavwala Ki Guarantee — 100% Natural
                </span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.1 }}
                className="font-serif leading-[1.04] mb-7"
                data-testid="hero-headline"
              >
                <span className="block text-white text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold">From Our</span>
                <span className="block text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold italic" style={{ color: "#F59E0B", textShadow: "0 0 60px rgba(245,158,11,0.4)" }}>Village Farms</span>
                <span className="block text-white/90 text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold">To Your Table</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.25 }}
                className="text-white/65 text-lg leading-relaxed mb-10 max-w-md"
                data-testid="hero-subheading"
              >
                Every product carries the story of an Indian farmer — grown with care, packed with love, delivered to your doorstep without a single artificial ingredient.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.38 }}
                className="flex flex-col sm:flex-row gap-3 mb-14"
                data-testid="hero-ctas"
              >
                <Link
                  href="/products"
                  data-testid="hero-shop-now"
                  className="group inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-white font-bold px-9 py-4 rounded-full text-[15px] transition-all duration-200 hover:scale-105 active:scale-95 shadow-2xl shadow-amber-900/40"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Shop Now
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
                <a
                  href="#about"
                  data-testid="hero-explore-products"
                  className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/18 backdrop-blur-sm border border-white/25 text-white font-semibold px-9 py-4 rounded-full text-[15px] transition-all duration-200 hover:scale-105 active:scale-95"
                >
                  <Leaf className="w-4 h-4 text-amber-300" />
                  Our Story
                </a>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.5 }}
                className="grid grid-cols-3 gap-3 max-w-sm"
                data-testid="hero-stats"
              >
                {[
                  { value: "50+", label: "Farmer Partners", icon: "👨‍🌾" },
                  { value: "1200+", label: "Happy Families", icon: "🏠" },
                  { value: "100%", label: "Chemical Free", icon: "✅" },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white/8 backdrop-blur-sm border border-white/14 rounded-2xl p-3.5 text-center hover:bg-white/12 transition-colors">
                    <div className="text-xl mb-1">{stat.icon}</div>
                    <div className="font-serif text-2xl font-bold text-amber-400 leading-none">{stat.value}</div>
                    <div className="text-white/50 text-[10px] mt-1.5 leading-tight font-medium">{stat.label}</div>
                  </div>
                ))}
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.25 }}
              className="hidden lg:flex items-center justify-center relative"
            >
              <div className="relative w-[340px] h-[340px]">
                <div className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 0deg, rgba(245,158,11,0.15), rgba(27,67,50,0.3), rgba(245,158,11,0.15))", animation: "spin 20s linear infinite" }} />
                <div className="absolute inset-2 rounded-full bg-gradient-to-br from-amber-400/15 to-green-600/20 border border-amber-400/25 backdrop-blur-sm" />
                <div className="absolute inset-8 rounded-full bg-gradient-to-br from-green-800/80 to-green-900/90 border border-amber-400/20 shadow-2xl" />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="text-7xl mb-3 drop-shadow-xl">🌾</div>
                  <div className="font-serif text-white text-xl font-bold text-center leading-tight">Farm By<br /><span className="text-amber-400">Gaavwala</span></div>
                  <div className="flex items-center gap-0.5 mt-2.5">
                    {[1,2,3,4,5].map(i => <Star key={i} className="w-3 h-3 text-amber-400 fill-amber-400" />)}
                  </div>
                  <div className="text-white/45 text-xs mt-1.5 font-medium">Trusted by 1200+ families</div>
                </div>

                {[
                  { emoji: "🫙", label: "Pickles", top: "-18px", left: "50%", ml: "-28px" },
                  { emoji: "🌶️", label: "Spices", top: "50%", right: "-18px", mt: "-28px" },
                  { emoji: "🥜", label: "Dry Fruits", bottom: "-18px", left: "50%", ml: "-28px" },
                  { emoji: "🍯", label: "Honey", top: "50%", left: "-18px", mt: "-28px" },
                ].map((item, i) => (
                  <motion.div
                    key={item.label}
                    className="absolute w-14 h-14 bg-white rounded-full shadow-2xl flex items-center justify-center text-2xl border-2 border-amber-100"
                    style={{ top: item.top, right: item.right, bottom: item.bottom, left: item.left, marginLeft: item.ml, marginTop: item.mt }}
                    animate={{ y: [0, -6, 0] }}
                    transition={{ repeat: Infinity, duration: 2.8, delay: i * 0.65 }}
                    title={item.label}
                  >
                    {item.emoji}
                  </motion.div>
                ))}
              </div>

              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.9 }}
                className="absolute top-2 right-0 bg-amber-500 text-white rounded-2xl px-4 py-3 shadow-2xl shadow-amber-900/30"
              >
                <div className="font-bold text-2xl font-serif">50+</div>
                <div className="text-xs opacity-90 font-semibold">Farmer Partners</div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 1.1 }}
                className="absolute bottom-2 left-0 bg-white rounded-2xl px-4 py-3 shadow-2xl flex items-center gap-2.5"
              >
                <div className="text-2xl">🏆</div>
                <div>
                  <div className="font-bold text-green-900 text-sm">FSSAI Certified</div>
                  <div className="text-xs text-amber-600 font-semibold">Export Quality</div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>

      <div className="relative z-10 w-full overflow-hidden bg-white/8 backdrop-blur-sm border-t border-white/10 py-3">
        <div className="flex gap-12 whitespace-nowrap animate-[marquee_30s_linear_infinite]">
          {[...marqueeItems, ...marqueeItems].map((item, i) => (
            <span key={i} className="text-white/70 text-[11px] font-semibold tracking-wider flex-shrink-0">{item}</span>
          ))}
        </div>
      </div>

      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ repeat: Infinity, duration: 2.2 }}
        className="absolute bottom-14 left-1/2 -translate-x-1/2 text-white/35 z-10"
        data-testid="hero-scroll-indicator"
      >
        <ChevronDown className="w-6 h-6" />
      </motion.div>

      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </section>
  );
}
