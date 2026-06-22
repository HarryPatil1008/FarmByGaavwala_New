import { Link } from "wouter";
import { motion } from "framer-motion";
import { Home, Sprout } from "lucide-react";

export default function NotFound() {
  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: "linear-gradient(145deg, #fdf8f0 0%, #f0f7f4 100%)" }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-md"
      >
        <div className="text-8xl mb-6">🌾</div>
        <h1 className="font-serif text-5xl font-bold text-green-900 mb-2">404</h1>
        <h2 className="font-serif text-2xl font-bold text-green-800 mb-4">Page Not Found</h2>
        <p className="text-stone-500 mb-8 leading-relaxed">
          Looks like this field hasn't been cultivated yet. Let's take you back to our farm!
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-white font-bold px-8 py-4 rounded-full transition-all hover:scale-105 active:scale-95 shadow-lg shadow-amber-900/20"
        >
          <Home className="w-4 h-4" />
          Back to Home
        </Link>
        <div className="mt-8 flex items-center justify-center gap-2 text-stone-400">
          <Sprout className="w-3.5 h-3.5 text-green-500" />
          <span className="text-xs">FarmByGaavwala — Pure, Natural, Indian</span>
        </div>
      </motion.div>
    </div>
  );
}
