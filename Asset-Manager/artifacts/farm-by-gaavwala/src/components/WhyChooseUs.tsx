import { motion } from "framer-motion";
import { Tractor, FlaskConical, PackageCheck, Award, Utensils, Truck } from "lucide-react";
import { Link } from "wouter";

const reasons = [
  {
    icon: Tractor,
    emoji: "👨‍🌾",
    title: "Direct From Farmers",
    desc: "We work hand-in-hand with 50+ partner farmers across India, cutting out middlemen completely. Real relationships, real prices.",
    iconBg: "bg-green-100",
    iconColor: "text-green-700",
    borderColor: "border-green-200",
    accentColor: "from-green-400 to-emerald-500",
  },
  {
    icon: FlaskConical,
    emoji: "🌿",
    title: "No Artificial Chemicals",
    desc: "Zero preservatives, no artificial colours or flavours. What you see is exactly what nature made — nothing more, nothing less.",
    iconBg: "bg-sky-100",
    iconColor: "text-sky-700",
    borderColor: "border-sky-200",
    accentColor: "from-sky-400 to-blue-500",
  },
  {
    icon: PackageCheck,
    emoji: "📦",
    title: "Hygienic Packaging",
    desc: "Food-grade, tamper-proof packaging done in ISO-compliant facilities with strict quality controls at every step.",
    iconBg: "bg-purple-100",
    iconColor: "text-purple-700",
    borderColor: "border-purple-200",
    accentColor: "from-purple-400 to-violet-500",
  },
  {
    icon: Award,
    emoji: "🏆",
    title: "Export Quality",
    desc: "FSSAI certified and meeting international export standards — the same quality we ship abroad, now at your doorstep.",
    iconBg: "bg-amber-100",
    iconColor: "text-amber-700",
    borderColor: "border-amber-200",
    accentColor: "from-amber-400 to-orange-500",
  },
  {
    icon: Utensils,
    emoji: "🍽️",
    title: "Authentic Taste",
    desc: "Traditional recipes refined over generations — the flavour of real Indian kitchens in every bite, just like Dadi made it.",
    iconBg: "bg-orange-100",
    iconColor: "text-orange-700",
    borderColor: "border-orange-200",
    accentColor: "from-orange-400 to-red-400",
  },
  {
    icon: Truck,
    emoji: "🚚",
    title: "Fast Delivery",
    desc: "Pan-India delivery within 3-5 days, with cold-chain packaging for perishable items and real-time order tracking.",
    iconBg: "bg-teal-100",
    iconColor: "text-teal-700",
    borderColor: "border-teal-200",
    accentColor: "from-teal-400 to-cyan-500",
  },
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export default function WhyChooseUs() {
  return (
    <section
      id="why-us"
      data-testid="why-choose-us-section"
      className="section-pad bg-background"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-14"
        >
          <span className="inline-flex items-center gap-2 text-amber-600 text-xs font-bold tracking-[0.2em] uppercase mb-4">
            <span className="w-8 h-px bg-amber-400 inline-block" />
            Why We Stand Out
            <span className="w-8 h-px bg-amber-400 inline-block" />
          </span>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-green-900 mt-2 mb-4">
            The Gaavwala Promise
          </h2>
          <p className="text-stone-500 max-w-lg mx-auto leading-relaxed">
            Six reasons thousands of Indian families trust Farm By Gaavwala for their daily pantry needs.
          </p>
        </motion.div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
          data-testid="why-choose-grid"
        >
          {reasons.map((reason) => {
            const Icon = reason.icon;
            return (
              <motion.div
                key={reason.title}
                variants={itemVariants}
                whileHover={{ y: -6, transition: { duration: 0.2 } }}
                className="group bg-white rounded-3xl border border-stone-100 hover:shadow-2xl hover:shadow-stone-200/60 transition-all duration-300 overflow-hidden"
                data-testid={`why-card-${reason.title.replace(/\s+/g, "-").toLowerCase()}`}
              >
                <div className={`h-1.5 w-full bg-gradient-to-r ${reason.accentColor} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
                <div className="p-6">
                  <div className="flex items-start gap-4 mb-4">
                    <div className={`w-13 h-13 rounded-2xl flex items-center justify-center flex-shrink-0 ${reason.iconBg} group-hover:scale-110 transition-transform duration-200 border border-white shadow-sm`}>
                      <span className="text-2xl">{reason.emoji}</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-green-900 text-base leading-tight">{reason.title}</h3>
                      <div className={`w-8 h-0.5 mt-2 rounded-full bg-gradient-to-r ${reason.accentColor} group-hover:w-12 transition-all duration-300`} />
                    </div>
                  </div>
                  <p className="text-stone-500 text-sm leading-relaxed">{reason.desc}</p>
                </div>
              </motion.div>
            );
          })}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-14 rounded-3xl overflow-hidden"
          style={{ background: "linear-gradient(135deg, #1B4332 0%, #2d6a4f 50%, #1B4332 100%)" }}
        >
          <div className="px-8 py-10 sm:px-12 flex flex-col sm:flex-row items-center justify-between gap-8">
            <div>
              <p className="text-amber-400 text-xs font-bold tracking-widest uppercase mb-2">Start Today</p>
              <h3 className="font-serif text-2xl md:text-3xl font-bold text-white mb-2">Ready to taste the difference?</h3>
              <p className="text-white/60 text-sm">Join 1200+ families who've made the switch to real, honest food.</p>
            </div>
            <Link
              href="/products"
              className="shrink-0 inline-flex items-center gap-2.5 bg-amber-500 hover:bg-amber-400 text-white font-bold px-9 py-4 rounded-full transition-all duration-200 hover:scale-105 active:scale-95 shadow-xl shadow-black/20 whitespace-nowrap text-[15px]"
            >
              Shop All Products
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
