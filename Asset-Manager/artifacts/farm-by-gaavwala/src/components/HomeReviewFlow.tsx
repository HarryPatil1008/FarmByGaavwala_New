import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, ChevronRight, Pencil } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLocation } from "wouter";
import WriteReviewModal from "@/components/reviews/WriteReviewModal";
import { toast } from "@/hooks/use-toast";

type Product = { id: number; name: string; emoji: string | null; slug: string };

export default function HomeReviewFlow() {
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();

  const [step, setStep] = useState<"idle" | "pick" | "write">("idle");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Fetch products when picker opens
  useEffect(() => {
    if (step !== "pick") return;
    fetch("/api/products?limit=200")
      .then((r) => r.ok ? r.json() : { products: [] })
      .then((data) => setProducts(data.products ?? data ?? []))
      .catch(() => {});
  }, [step]);

  // Focus search on open
  useEffect(() => {
    if (step === "pick") setTimeout(() => searchRef.current?.focus(), 50);
  }, [step]);

  function open() {
    if (!isAuthenticated) {
      toast({ title: "Please sign in to write a review", description: "You need an account to share your experience." });
      navigate("/login");
      return;
    }
    setStep("pick");
  }

  function pickProduct(p: Product) {
    setSelected(p);
    setStep("write");
  }

  function close() {
    setStep("idle");
    setSearch("");
    setSelected(null);
  }

  const filtered = search
    ? products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : products;

  return (
    <>
      {/* Trigger button */}
      <motion.button
        onClick={open}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-green-800 hover:bg-green-700 text-white font-semibold text-sm rounded-2xl shadow-lg shadow-green-900/20 transition-colors"
      >
        <Pencil className="w-4 h-4" />
        Write a Review
      </motion.button>

      {/* Product picker modal */}
      <AnimatePresence>
        {step === "pick" && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 sm:p-0">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={close}
            />
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.96 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-stone-100">
                <div>
                  <h2 className="font-serif text-xl font-bold text-green-900">Write a Review</h2>
                  <p className="text-xs text-stone-400 mt-0.5">Which product are you reviewing?</p>
                </div>
                <button
                  onClick={close}
                  className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center hover:bg-stone-200 transition-colors"
                >
                  <X className="w-4 h-4 text-stone-500" />
                </button>
              </div>

              {/* Search */}
              <div className="px-6 py-3 border-b border-stone-50">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                  <input
                    ref={searchRef}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search products…"
                    className="w-full pl-9 pr-4 py-2 text-sm border border-stone-200 rounded-xl focus:outline-none focus:border-green-700 bg-stone-50 transition-colors"
                  />
                </div>
              </div>

              {/* Product list */}
              <div className="overflow-y-auto flex-1 py-2">
                {filtered.length === 0 ? (
                  <div className="text-center py-10 text-stone-400 text-sm">No products found</div>
                ) : (
                  filtered.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => pickProduct(p)}
                      className="w-full flex items-center gap-3 px-6 py-3.5 hover:bg-stone-50 transition-colors text-left group"
                    >
                      <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-xl flex-shrink-0">
                        {p.emoji ?? "🌿"}
                      </div>
                      <span className="flex-1 text-sm font-medium text-stone-800 leading-tight">{p.name}</span>
                      <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-green-600 transition-colors flex-shrink-0" />
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Write review modal (existing component) */}
      {step === "write" && selected && (
        <WriteReviewModal
          productId={selected.id}
          productName={selected.name}
          onClose={close}
          onSuccess={() => {
            toast({ title: "Thanks for your review!", description: "It'll appear once approved by our team." });
            close();
          }}
        />
      )}
    </>
  );
}
