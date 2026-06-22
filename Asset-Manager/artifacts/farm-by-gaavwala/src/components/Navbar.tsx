import { useState, useEffect, useRef, useCallback } from "react";
import { Menu, X, ShoppingCart, Heart, User2, ShieldCheck, Sprout, Package, Search, Loader2 } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { useGetCart, getGetCartQueryKey } from "@workspace/api-client-react";

type PublicCoupon = {
  code: string;
  name: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderAmount: number | null;
  maxDiscountAmount: number | null;
  expiresAt: string | null;
};

type AnnouncementItem = { id: number; message: string; emoji: string | null; link: string | null };
type ActiveOffer = { id: number; name: string; offerType: string; announcementText: string | null; discountPercent: number | null; buyQty: number | null; getQty: number | null };

function getExpiryLabel(expiresAt: string | null): { text: string; urgent: boolean } | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return null;
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (hours < 6)  return { text: `⚡ Expires in ${hours}h ${Math.floor((ms % (1000*60*60)) / (1000*60))}m!`, urgent: true };
  if (hours < 24) return { text: `⏳ Expires in ${hours} hours!`, urgent: true };
  if (days === 1) return { text: "⏳ Expires tomorrow!", urgent: false };
  return { text: `⏳ Expires in ${days} days`, urgent: false };
}

type SearchProduct = {
  id: number;
  name: string;
  slug: string;
  price: number;
  emoji: string | null;
  categoryId: number | null;
};

const navLinks = [
  { label: "Home", href: "/" },
  { label: "Products", href: "/products" },
  { label: "Offers", href: "/offers" },
  { label: "About", href: "#about" },
  { label: "Testimonials", href: "#testimonials" },
  { label: "Contact", href: "#contact" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [searchResults, setSearchResults] = useState<SearchProduct[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [coupons, setCoupons] = useState<PublicCoupon[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [, setNow] = useState(Date.now());
  const [announcementItems, setAnnouncementItems] = useState<AnnouncementItem[]>([]);
  const [activeOffers, setActiveOffers] = useState<ActiveOffer[]>([]);
  const [, navigate] = useLocation();
  const [location] = useLocation();
  const { isAuthenticated, user, isAdmin, logout } = useAuth();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch("/api/coupons/public")
      .then((r) => r.ok ? r.json() : [])
      .then((data: PublicCoupon[]) => setCoupons(data))
      .catch(() => {});
    fetch("/api/announcements")
      .then((r) => r.ok ? r.json() : [])
      .then((data: AnnouncementItem[]) => setAnnouncementItems(data))
      .catch(() => {});
    fetch("/api/offers/active")
      .then((r) => r.ok ? r.json() : [])
      .then((data: ActiveOffer[]) => setActiveOffers(data.filter((o) => o.announcementText)))
      .catch(() => {});
  }, []);

  // Tick every 60 s so expiry labels stay current
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  function handleCopyCode(code: string) {
    navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    });
  }

  const { data: cart } = useGetCart({ query: { queryKey: getGetCartQueryKey(), enabled: isAuthenticated } });
  const cartCount = cart?.items?.reduce((sum, i) => sum + i.quantity, 0) ?? 0;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
    else {
      setSearchValue("");
      setSearchResults([]);
      setShowDropdown(false);
    }
  }, [searchOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchSearchResults = useCallback(async (query: string) => {
    if (query.trim().length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }
    setSearchLoading(true);
    try {
      const res = await fetch(`/api/products?search=${encodeURIComponent(query.trim())}&limit=6`);
      if (res.ok) {
        const data = await res.json();
        const products: SearchProduct[] = data.products ?? [];
        setSearchResults(products);
        setShowDropdown(products.length > 0);
      }
    } catch {
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  }, []);

  function handleSearchChange(value: string) {
    setSearchValue(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }
    debounceRef.current = setTimeout(() => fetchSearchResults(value), 300);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (searchValue.trim()) {
      navigate(`/products?q=${encodeURIComponent(searchValue.trim())}`);
      setSearchValue("");
      setSearchOpen(false);
      setShowDropdown(false);
    }
  }

  function handleResultClick(slug: string) {
    navigate(`/product/${slug}`);
    setSearchValue("");
    setSearchOpen(false);
    setShowDropdown(false);
  }

  const isHome = location === "/";

  return (
    <>
      {/* ── Sliding announcement bar ── */}
      <div className="fixed top-0 left-0 right-0 z-[60] bg-green-900 text-amber-200 py-2 text-[11px] font-semibold tracking-wider overflow-hidden whitespace-nowrap">
        <style>{`
          @keyframes marquee-bar {
            0%   { transform: translateX(0); }
            100% { transform: translateX(-50%); }
          }
          .marquee-track {
            display: inline-flex;
            align-items: center;
            animation: marquee-bar 55s linear infinite;
          }
          .marquee-track:hover { animation-play-state: paused; }
          .coupon-chip { position: relative; display: inline-flex; align-items: center; }
          .coupon-chip .copy-btn {
            display: none;
            position: absolute;
            left: 50%;
            bottom: calc(100% + 6px);
            transform: translateX(-50%);
            background: #fff;
            color: #14532d;
            font-size: 10px;
            font-weight: 700;
            padding: 2px 8px;
            border-radius: 4px;
            white-space: nowrap;
            cursor: pointer;
            box-shadow: 0 2px 8px rgba(0,0,0,0.18);
            z-index: 100;
            border: 1px solid #d97706;
            letter-spacing: 0.05em;
          }
          .coupon-chip:hover .copy-btn { display: block; }
          .coupon-chip .copy-btn:hover { background: #fef3c7; }
        `}</style>
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <span key={copy} className="inline-flex items-center">
              {/* Dynamic announcements (fall back to static if none) */}
              {announcementItems.length > 0 ? announcementItems.map((a) => (
                <span key={a.id} className="mx-8">{a.emoji ?? "🌿"} {a.message}</span>
              )) : (
                <>
                  <span className="mx-8">🌿 Free delivery on all orders</span>
                  <span className="mx-8">🌾 100% Natural · Direct from Indian Farms</span>
                </>
              )}

              {/* Active offer announcements */}
              {activeOffers.map((o) => (
                <span key={o.id} className="mx-8 text-amber-300 font-bold">{o.announcementText}</span>
              ))}

              {/* coupon chips */}
              {coupons.map((c) => {
                const discount =
                  c.discountType === "percentage"
                    ? `${c.discountValue}% OFF`
                    : `₹${c.discountValue} OFF`;
                const minNote = c.minOrderAmount
                  ? ` on orders above ₹${c.minOrderAmount}`
                  : "";
                const isCopied = copiedCode === c.code;
                const expiry = getExpiryLabel(c.expiresAt);

                return (
                  <span key={c.code} className="mx-8 inline-flex items-center gap-1.5">
                    🏷️ Use code{" "}
                    <span className="coupon-chip">
                      <span className="bg-amber-400 text-green-900 font-extrabold px-1.5 py-0.5 rounded">
                        {c.code}
                      </span>
                      <button
                        className="copy-btn"
                        onClick={() => handleCopyCode(c.code)}
                      >
                        {isCopied ? "✓ Copied!" : "📋 Copy Code"}
                      </button>
                    </span>
                    {" "}— {discount}{minNote}
                    {expiry && (
                      <span
                        className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide ${
                          expiry.urgent
                            ? "bg-red-500 text-white animate-pulse"
                            : "bg-amber-200/30 text-amber-200"
                        }`}
                      >
                        {expiry.text}
                      </span>
                    )}
                  </span>
                );
              })}
            </span>
          ))}
        </div>
      </div>

      <header
        data-testid="navbar"
        className={`fixed top-8 left-0 right-0 z-50 transition-all duration-500 ${
          scrolled || !isHome
            ? "bg-white/97 backdrop-blur-2xl shadow-sm border-b border-stone-100"
            : "bg-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 md:h-[70px]">

            <Link href="/" className="flex items-center gap-2.5 group shrink-0" data-testid="navbar-logo">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300 ${scrolled || !isHome ? "bg-green-900" : "bg-white/15 border border-white/30 backdrop-blur-sm"}`}>
                <Sprout className={`w-4.5 h-4.5 transition-colors ${scrolled || !isHome ? "text-amber-400" : "text-amber-300"}`} />
              </div>
              <div className="leading-none">
                <span className={`font-serif text-[18px] font-bold block transition-colors ${scrolled || !isHome ? "text-green-900" : "text-white"}`}>
                  FarmBy<span className={scrolled || !isHome ? "text-amber-600" : "text-amber-300"}>Gaavwala</span>
                </span>
                <span className={`text-[8px] font-bold tracking-[0.2em] uppercase transition-colors ${scrolled || !isHome ? "text-amber-600/80" : "text-amber-200/70"}`}>
                  Pure · Natural · Indian
                </span>
              </div>
            </Link>

            <nav className="hidden lg:flex items-center gap-8" data-testid="navbar-links">
              {navLinks.map((link) => (
                link.href.startsWith("#") ? (
                  <a
                    key={link.href}
                    href={link.href}
                    data-testid={`nav-link-${link.label.toLowerCase()}`}
                    className={`text-[13px] font-semibold transition-colors relative group ${
                      scrolled || !isHome ? "text-stone-700 hover:text-green-900" : "text-white/85 hover:text-white"
                    }`}
                  >
                    {link.label}
                    <span className={`absolute -bottom-0.5 left-0 right-0 h-0.5 scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-left rounded-full ${scrolled || !isHome ? "bg-amber-500" : "bg-amber-300"}`} />
                  </a>
                ) : (
                  <Link
                    key={link.href}
                    href={link.href}
                    data-testid={`nav-link-${link.label.toLowerCase()}`}
                    className={`text-[13px] font-semibold transition-colors relative group ${
                      scrolled || !isHome ? "text-stone-700 hover:text-green-900" : "text-white/85 hover:text-white"
                    }`}
                  >
                    {link.label}
                    <span className={`absolute -bottom-0.5 left-0 right-0 h-0.5 scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-left rounded-full ${scrolled || !isHome ? "bg-amber-500" : "bg-amber-300"}`} />
                  </Link>
                )
              ))}
            </nav>

            <div className="flex items-center gap-1">
              {/* Desktop search with instant dropdown */}
              {searchOpen ? (
                <div className="relative" ref={dropdownRef}>
                  <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchValue}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        onFocus={() => searchResults.length > 0 && setShowDropdown(true)}
                        placeholder="Search products…"
                        className="w-44 sm:w-56 md:w-72 pl-9 pr-8 py-1.5 text-sm rounded-full border border-stone-200 bg-white/95 focus:outline-none focus:ring-2 focus:ring-green-300 text-stone-800 placeholder:text-stone-400 shadow-sm"
                      />
                      {searchLoading && (
                        <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 animate-spin" />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => { setSearchOpen(false); setSearchValue(""); setShowDropdown(false); }}
                      className={`p-2 rounded-full transition-colors ${scrolled || !isHome ? "text-stone-500 hover:bg-stone-100" : "text-white/70 hover:bg-white/10"}`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </form>

                  {/* Instant results dropdown */}
                  {showDropdown && (
                    <div className="absolute top-full left-0 mt-2 w-full min-w-[280px] bg-white rounded-2xl shadow-2xl border border-stone-100 overflow-hidden z-50">
                      <div className="px-3 pt-2 pb-1">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Products</span>
                      </div>
                      <ul>
                        {searchResults.map((product) => (
                          <li key={product.id}>
                            <button
                              onMouseDown={() => handleResultClick(product.slug)}
                              className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-amber-50 transition-colors text-left group"
                            >
                              <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0 text-base group-hover:bg-amber-100 transition-colors">
                                {product.emoji ?? "🌿"}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-stone-800 truncate">{product.name}</p>
                                <p className="text-xs text-amber-600 font-bold">₹{product.price.toLocaleString("en-IN")}</p>
                              </div>
                              <Search className="w-3 h-3 text-stone-300 group-hover:text-amber-400 transition-colors shrink-0" />
                            </button>
                          </li>
                        ))}
                      </ul>
                      <button
                        onMouseDown={() => {
                          if (searchValue.trim()) {
                            navigate(`/products?q=${encodeURIComponent(searchValue.trim())}`);
                            setSearchOpen(false);
                            setShowDropdown(false);
                            setSearchValue("");
                          }
                        }}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 border-t border-stone-50 text-xs font-semibold text-green-700 hover:bg-green-50 transition-colors"
                      >
                        <Search className="w-3 h-3" />
                        See all results for "{searchValue}"
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => setSearchOpen(true)}
                  className={`hidden md:flex p-2.5 rounded-full transition-colors ${scrolled || !isHome ? "text-stone-600 hover:bg-stone-100" : "text-white/80 hover:bg-white/10"}`}
                  aria-label="Search"
                >
                  <Search className="w-4.5 h-4.5" />
                </button>
              )}

              {isAuthenticated ? (
                <>
                  {isAdmin && (
                    <Link href="/admin" className={`hidden md:flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${scrolled || !isHome ? "bg-amber-100 text-amber-800 hover:bg-amber-200" : "bg-white/15 text-white hover:bg-white/25"}`}>
                      <ShieldCheck className="w-3 h-3" /> Admin
                    </Link>
                  )}
                  <Link href="/orders" className={`hidden md:flex p-2.5 rounded-full transition-colors ${scrolled || !isHome ? "text-stone-600 hover:bg-stone-100" : "text-white/80 hover:bg-white/10"}`} title="My Orders">
                    <Package className="w-4.5 h-4.5" />
                  </Link>
                  <Link href="/wishlist" className={`p-2.5 rounded-full transition-colors ${scrolled || !isHome ? "text-stone-600 hover:bg-stone-100" : "text-white/80 hover:bg-white/10"}`}>
                    <Heart className="w-4.5 h-4.5" />
                  </Link>
                  <Link href="/cart" className={`relative p-2.5 rounded-full transition-colors ${scrolled || !isHome ? "text-stone-600 hover:bg-stone-100" : "text-white/80 hover:bg-white/10"}`}>
                    <ShoppingCart className="w-4.5 h-4.5" />
                    {cartCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-amber-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-0.5 shadow-sm">
                        {cartCount > 9 ? "9+" : cartCount}
                      </span>
                    )}
                  </Link>
                  <Link href="/profile" className={`hidden md:flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold transition-all duration-200 ml-1 ${scrolled || !isHome ? "bg-green-900 text-white hover:bg-green-800" : "bg-white text-green-900 hover:bg-amber-50"}`}>
                    <User2 className="w-3.5 h-3.5" />
                    {user?.name?.split(" ")[0]}
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/login" className={`hidden md:inline-flex px-4 py-2 rounded-full text-[13px] font-semibold transition-colors ${scrolled || !isHome ? "text-stone-700 hover:bg-stone-100" : "text-white/90 hover:bg-white/10"}`}>
                    Sign In
                  </Link>
                  <Link href="/signup" data-testid="navbar-shop-now" className={`hidden md:inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-[13px] font-bold transition-all duration-200 hover:scale-105 active:scale-95 shadow-sm ml-1 ${scrolled || !isHome ? "bg-amber-500 text-white hover:bg-amber-400" : "bg-white text-green-900 hover:bg-amber-50"}`}>
                    Get Started
                  </Link>
                </>
              )}

              <button
                onClick={() => setMenuOpen(!menuOpen)}
                data-testid="navbar-mobile-toggle"
                className={`md:hidden p-2.5 rounded-xl transition-colors ml-1 ${scrolled || !isHome ? "text-stone-700 hover:bg-stone-100" : "text-white hover:bg-white/10"}`}
              >
                {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden bg-white border-t border-stone-100 shadow-2xl" data-testid="navbar-mobile-menu">
            <div className="px-4 pt-3 pb-4">
              <form onSubmit={handleSearchSubmit} className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search products…"
                  className="w-full pl-9 pr-4 py-2.5 text-sm rounded-full border border-stone-200 bg-stone-50 focus:outline-none focus:ring-2 focus:ring-green-300"
                />
              </form>

              {/* Mobile instant results */}
              {showDropdown && searchResults.length > 0 && (
                <div className="mb-3 rounded-2xl border border-stone-100 overflow-hidden shadow-sm">
                  {searchResults.map((product) => (
                    <button
                      key={product.id}
                      onMouseDown={() => { handleResultClick(product.slug); setMenuOpen(false); }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-amber-50 transition-colors text-left border-b border-stone-50 last:border-0"
                    >
                      <span className="text-lg">{product.emoji ?? "🌿"}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-stone-800 truncate">{product.name}</p>
                        <p className="text-xs text-amber-600 font-bold">₹{product.price.toLocaleString("en-IN")}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-0.5">
                {navLinks.map((link) => (
                  link.href.startsWith("#") ? (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      data-testid={`mobile-nav-link-${link.label.toLowerCase()}`}
                      className="text-stone-700 font-semibold text-sm py-3 px-3 rounded-xl hover:bg-stone-50 transition-colors"
                    >
                      {link.label}
                    </a>
                  ) : (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      data-testid={`mobile-nav-link-${link.label.toLowerCase()}`}
                      className="text-stone-700 font-semibold text-sm py-3 px-3 rounded-xl hover:bg-stone-50 transition-colors"
                    >
                      {link.label}
                    </Link>
                  )
                ))}
              </div>

              {isAuthenticated ? (
                <div className="flex flex-col gap-0.5 pt-3 border-t border-stone-100 mt-3">
                  <Link href="/cart" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 py-3 px-3 font-semibold text-sm rounded-xl hover:bg-stone-50 transition-colors text-stone-700">
                    <ShoppingCart className="w-4 h-4 text-amber-600" /> Cart {cartCount > 0 && <span className="bg-amber-100 text-amber-700 text-xs font-bold px-1.5 py-0.5 rounded-full">{cartCount}</span>}
                  </Link>
                  <Link href="/wishlist" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 py-3 px-3 font-semibold text-sm rounded-xl hover:bg-stone-50 transition-colors text-stone-700">
                    <Heart className="w-4 h-4 text-rose-500" /> Wishlist
                  </Link>
                  <Link href="/orders" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 py-3 px-3 font-semibold text-sm rounded-xl hover:bg-stone-50 transition-colors text-stone-700">
                    <Package className="w-4 h-4 text-green-700" /> My Orders
                  </Link>
                  <Link href="/profile" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 py-3 px-3 font-semibold text-sm rounded-xl hover:bg-stone-50 transition-colors text-stone-700">
                    <User2 className="w-4 h-4 text-green-700" /> Profile
                  </Link>
                  {isAdmin && (
                    <Link href="/admin" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 py-3 px-3 font-semibold text-sm rounded-xl hover:bg-amber-50 text-amber-700 transition-colors">
                      <ShieldCheck className="w-4 h-4" /> Admin Panel
                    </Link>
                  )}
                  <button onClick={() => { logout(); setMenuOpen(false); navigate("/"); }} className="text-left text-red-500 py-3 px-3 rounded-xl font-semibold text-sm hover:bg-red-50 transition-colors mt-1">
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 pt-3 border-t border-stone-100 mt-3">
                  <Link href="/login" onClick={() => setMenuOpen(false)} className="text-center py-3 border-2 border-green-900 text-green-900 rounded-full font-bold text-sm">
                    Sign In
                  </Link>
                  <Link href="/signup" onClick={() => setMenuOpen(false)} className="bg-amber-500 text-white text-center py-3 rounded-full font-bold text-sm shadow-sm">
                    Get Started
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}
