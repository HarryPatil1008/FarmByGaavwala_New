import { motion } from "framer-motion";
import { Phone, Mail, MapPin, MessageCircle, Send, Clock, Loader2, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useStoreSettings } from "@/hooks/useStoreSettings";

const inputClass = "w-full px-4 py-3 rounded-xl border border-stone-200 bg-stone-50 text-green-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400 transition-all placeholder:text-stone-400";

export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { settings } = useStoreSettings();

  const phone = settings.phone_number || settings.whatsapp_number || "+91 98765 43210";
  const whatsapp = settings.whatsapp_number || phone;
  const email = settings.store_email || "hello@farmbygaavwala.in";
  const fullAddress = [settings.store_address, settings.city, settings.state, settings.pincode].filter(Boolean).join(", ") || "Gaavwala Farm, Near Thrissur, Kerala 680001, India";
  const mapsUrl = settings.google_maps_url || "#";

  const rawWhatsapp = whatsapp.replace(/\s/g, "").replace(/^\+/, "");
  const rawPhone = phone.replace(/\s/g, "").replace(/^\+/, "");

  const contactItems = [
    settings.show_whatsapp !== "false" ? {
      icon: MessageCircle,
      label: "WhatsApp",
      value: whatsapp,
      href: settings.whatsapp_chat_url || `https://wa.me/${rawWhatsapp}`,
      color: "bg-green-100 text-green-700",
      cta: "Chat Now",
      ctaClass: "bg-green-600 hover:bg-green-500 text-white",
    } : null,
    settings.show_phone !== "false" ? {
      icon: Phone,
      label: "Phone",
      value: phone,
      href: `tel:+${rawPhone}`,
      color: "bg-blue-100 text-blue-700",
      cta: null,
      ctaClass: "",
    } : null,
    settings.show_email !== "false" ? {
      icon: Mail,
      label: "Email",
      value: email,
      href: `mailto:${email}`,
      color: "bg-amber-100 text-amber-700",
      cta: null,
      ctaClass: "",
    } : null,
    settings.show_address !== "false" ? {
      icon: MapPin,
      label: "Address",
      value: fullAddress,
      href: mapsUrl,
      color: "bg-rose-100 text-rose-700",
      cta: mapsUrl !== "#" ? "View Map" : null,
      ctaClass: "bg-rose-600 hover:bg-rose-500 text-white",
    } : null,
  ].filter(Boolean) as { icon: LucideIcon; label: string; value: string; href: string; color: string; cta: string | null; ctaClass: string }[];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone || null,
          message: form.message,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to send message");
      }
      setSubmitted(true);
      setForm({ name: "", email: "", phone: "", message: "" });
      setTimeout(() => setSubmitted(false), 5000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="contact"
      data-testid="contact-section"
      className="section-pad"
      style={{ background: "linear-gradient(180deg, hsl(152,18%,95%) 0%, hsl(42,35%,97%) 100%)" }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-14"
        >
          <span className="inline-flex items-center gap-2 text-amber-600 text-sm font-semibold tracking-widest uppercase">
            <span className="w-8 h-px bg-amber-400 inline-block" />
            We'd Love to Hear From You
            <span className="w-8 h-px bg-amber-400 inline-block" />
          </span>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-green-900 mt-3 mb-4">
            Get In Touch
          </h2>
          <p className="text-stone-500 max-w-lg mx-auto leading-relaxed">
            For orders, bulk inquiries, or just to say hello — our team responds within 24 hours.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            data-testid="contact-info"
          >
            <div className="space-y-4 mb-8">
              {contactItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-center gap-4 bg-white rounded-2xl p-4 border border-stone-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${item.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-stone-400 font-semibold uppercase tracking-wide mb-0.5">
                        {item.label}
                      </p>
                      <a
                        href={item.href}
                        data-testid={`contact-${item.label.toLowerCase()}`}
                        className="text-green-900 font-bold text-sm hover:text-amber-600 transition-colors truncate block"
                      >
                        {item.value}
                      </a>
                    </div>
                    {item.cta && (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`text-xs font-bold px-4 py-2 rounded-full transition-colors shrink-0 ${item.ctaClass}`}
                      >
                        {item.cta}
                      </a>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 text-amber-600" />
                <p className="font-bold text-green-900 text-sm">Business Hours</p>
              </div>
              <div className="space-y-2.5 text-sm">
                {[
                  { label: "Monday – Saturday", value: "9:00 AM – 7:00 PM", color: "text-green-900" },
                  { label: "Sunday", value: "10:00 AM – 4:00 PM", color: "text-green-900" },
                  { label: "WhatsApp Support", value: "24/7 Available 🟢", color: "text-green-600 font-bold" },
                ].map((item) => (
                  <div key={item.label} className="flex justify-between items-center py-2 border-b border-stone-50 last:border-0">
                    <span className="text-stone-500">{item.label}</span>
                    <span className={`font-semibold ${item.color}`}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            data-testid="contact-form-container"
          >
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-3xl border border-stone-100 shadow-sm p-7 space-y-5"
              data-testid="contact-form"
            >
              <h3 className="font-serif text-xl font-bold text-green-900">Send us a message</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-green-900 mb-1.5 uppercase tracking-wide">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Priya Sharma"
                    data-testid="input-name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-green-900 mb-1.5 uppercase tracking-wide">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder={phone}
                    data-testid="input-phone"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-green-900 mb-1.5 uppercase tracking-wide">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                  data-testid="input-email"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-green-900 mb-1.5 uppercase tracking-wide">
                  Message *
                </label>
                <textarea
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  rows={4}
                  placeholder="Tell us what you're looking for — product inquiry, bulk order, partnership..."
                  data-testid="input-message"
                  className={`${inputClass} resize-none`}
                />
              </div>

              {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || submitted}
                data-testid="button-submit"
                className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] shadow-sm disabled:cursor-not-allowed disabled:opacity-80 ${
                  submitted
                    ? "bg-green-600 text-white shadow-green-900/15"
                    : "bg-amber-500 hover:bg-amber-400 text-white shadow-amber-900/15"
                }`}
              >
                {submitted ? (
                  <>✅ Message Sent — We'll be in touch within 24 hours!</>
                ) : loading ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</>
                ) : (
                  <><Send className="w-4 h-4" /> Send Message</>
                )}
              </button>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
