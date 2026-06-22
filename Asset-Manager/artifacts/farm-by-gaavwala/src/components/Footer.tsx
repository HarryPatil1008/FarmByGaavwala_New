import { Sprout, Instagram, Facebook, Youtube, Twitter, Linkedin, MapPin, Phone, Mail, Heart, MessageCircle, type LucideIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useStoreSettings } from "@/hooks/useStoreSettings";

type Category = { id: number; name: string; slug: string; emoji: string | null; description: string | null };

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "Products", href: "/products" },
  { label: "About Us", href: "/#about" },
  { label: "Combo Offers", href: "/#combos" },
  { label: "FAQ", href: "/#faq" },
  { label: "Contact", href: "/#contact" },
];

export default function Footer() {
  const [, navigate] = useLocation();
  const { settings } = useStoreSettings();

  const phone = settings.phone_number || settings.whatsapp_number || "+91 98765 43210";
  const whatsapp = settings.whatsapp_number || phone;
  const email = settings.store_email || "hello@farmbygaavwala.in";
  const fullAddress = [settings.store_address, settings.city, settings.state, settings.pincode].filter(Boolean).join(", ") || "India — Farm to Table, Pan-India";

  const socials = [
    settings.instagram_url ? { icon: Instagram, label: "Instagram", href: settings.instagram_url, color: "hover:text-pink-400 hover:border-pink-400/40" } : null,
    settings.facebook_url ? { icon: Facebook, label: "Facebook", href: settings.facebook_url, color: "hover:text-blue-400 hover:border-blue-400/40" } : null,
    settings.youtube_url ? { icon: Youtube, label: "YouTube", href: settings.youtube_url, color: "hover:text-red-400 hover:border-red-400/40" } : null,
    settings.twitter_url ? { icon: Twitter, label: "X (Twitter)", href: settings.twitter_url, color: "hover:text-sky-400 hover:border-sky-400/40" } : null,
    settings.linkedin_url ? { icon: Linkedin, label: "LinkedIn", href: settings.linkedin_url, color: "hover:text-blue-300 hover:border-blue-300/40" } : null,
    (settings.whatsapp_chat_url || whatsapp) ? { icon: MessageCircle, label: "WhatsApp", href: settings.whatsapp_chat_url || `https://wa.me/${whatsapp.replace(/\D/g, "")}`, color: "hover:text-green-400 hover:border-green-400/40" } : null,
  ].filter(Boolean) as { icon: LucideIcon; label: string; href: string; color: string }[];

  const defaultSocials = socials.length === 0 ? [
    { icon: Instagram, label: "Instagram", href: "https://www.instagram.com/", color: "hover:text-pink-400 hover:border-pink-400/40" },
    { icon: Facebook, label: "Facebook", href: "https://www.facebook.com/", color: "hover:text-blue-400 hover:border-blue-400/40" },
    { icon: Youtube, label: "YouTube", href: "https://www.youtube.com/", color: "hover:text-red-400 hover:border-red-400/40" },
  ] : socials;

  const displaySocials = socials.length > 0 ? socials : defaultSocials;

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch("/api/categories");
      if (!res.ok) throw new Error("Failed to fetch categories");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  return (
    <footer
      data-testid="footer"
      style={{ background: "linear-gradient(180deg, #0a1f10 0%, #1B4332 40%, #0d2818 100%)" }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 border-b border-white/8">
          {/* Brand column */}
          <div className="lg:col-span-1">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center shadow-md">
                <Sprout className="w-5 h-5 text-white" />
              </div>
              <div className="leading-none">
                <div className="font-serif text-xl font-bold text-white">FarmBy<span className="text-amber-400">Gaavwala</span></div>
                <div className="text-amber-400/70 text-[9px] font-semibold tracking-[0.22em] uppercase mt-0.5">Pure • Natural • Indian</div>
              </div>
            </div>
            <p className="text-white/55 text-sm leading-relaxed mb-5">
              Connecting Indian farm families with urban households — one pure, honest product at a time. From our village to your kitchen.
            </p>
            <div className="flex gap-2.5 mb-6" data-testid="footer-socials">
              {displaySocials.map((s) => {
                const Icon = s.icon;
                return (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    data-testid={`social-${s.label.toLowerCase()}`}
                    className={`w-9 h-9 rounded-full bg-white/8 border border-white/10 flex items-center justify-center text-white/50 transition-all duration-200 hover:bg-white/15 ${s.color}`}
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                );
              })}
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="text-white/50 text-xs">{fullAddress}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <a href={`tel:${phone.replace(/\s/g, "")}`} className="text-white/50 text-xs hover:text-amber-400 transition-colors">
                  {phone}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <a href={`mailto:${email}`} className="text-white/50 text-xs hover:text-amber-400 transition-colors">
                  {email}
                </a>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div data-testid="footer-quick-links">
            <h4 className="text-white font-bold text-sm uppercase tracking-widest mb-5">
              Quick Links
            </h4>
            <ul className="space-y-2.5">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-white/50 text-sm hover:text-amber-400 transition-colors flex items-center gap-1.5 group"
                  >
                    <span className="w-3 h-px bg-amber-400/0 group-hover:bg-amber-400 transition-all duration-200 inline-block" />
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Our Products — dynamic from DB */}
          <div data-testid="footer-products">
            <h4 className="text-white font-bold text-sm uppercase tracking-widest mb-5">
              Our Products
            </h4>
            <ul className="space-y-2.5">
              {categories.length === 0 ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <li key={i}>
                    <div className="h-4 w-32 bg-white/10 rounded animate-pulse" />
                  </li>
                ))
              ) : (
                categories.map((cat) => (
                  <li key={cat.id}>
                    <button
                      onClick={() => navigate(`/category/${cat.slug}`)}
                      className="text-white/50 text-sm hover:text-amber-400 transition-colors flex items-center gap-1.5 group text-left w-full"
                    >
                      <span className="w-3 h-px bg-amber-400/0 group-hover:bg-amber-400 transition-all duration-200 inline-block shrink-0" />
                      {cat.emoji && (
                        <span className="text-sm leading-none">{cat.emoji}</span>
                      )}
                      <span>{cat.name}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>

          {/* Newsletter */}
          <div data-testid="footer-newsletter">
            <h4 className="text-white font-bold text-sm uppercase tracking-widest mb-5">
              Stay Connected
            </h4>
            <p className="text-white/55 text-sm mb-4 leading-relaxed">
              Get seasonal offers, new arrivals, and farm stories delivered to your inbox.
            </p>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="mb-6"
              data-testid="footer-newsletter-form"
            >
              <div className="flex flex-col gap-2.5">
                <input
                  type="email"
                  placeholder="your@email.com"
                  data-testid="input-newsletter-email"
                  className="w-full bg-white/8 border border-white/12 rounded-xl px-4 py-3 text-white text-sm placeholder:text-white/35 focus:outline-none focus:border-amber-400/50 transition-colors"
                />
                <button
                  type="submit"
                  data-testid="button-newsletter-subscribe"
                  className="w-full bg-amber-500 hover:bg-amber-400 text-white px-4 py-3 rounded-xl text-sm font-semibold transition-colors shadow-sm"
                >
                  Subscribe to Farm Stories
                </button>
              </div>
            </form>

            <div className="space-y-2">
              <h5 className="text-white/40 text-xs uppercase tracking-wider font-semibold">Certifications</h5>
              <div className="flex flex-wrap gap-2">
                {["FSSAI Certified", "100% Organic", "No Preservatives", "Export Quality"].map((cert) => (
                  <span
                    key={cert}
                    className="bg-white/8 border border-white/10 text-white/55 text-[10px] font-semibold px-2.5 py-1 rounded-full tracking-wide"
                  >
                    {cert}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-white/35 text-xs">
            &copy; {new Date().getFullYear()} Farm By Gaavwala. All rights reserved. Made with <Heart className="w-3 h-3 inline text-rose-400 fill-rose-400" /> for Indian farmers.
          </p>
          <div className="flex flex-wrap justify-center sm:justify-end gap-x-5 gap-y-2">
            {["Privacy Policy", "Terms of Service", "Shipping Policy"].map((item) => (
              <a key={item} href="#" className="text-white/35 text-xs hover:text-white/60 transition-colors">
                {item}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
