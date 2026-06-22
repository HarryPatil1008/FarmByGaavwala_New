import { motion } from "framer-motion";
import { CheckCircle2, ArrowRight } from "lucide-react";

const values = [
  "Sourced directly from 50+ partner farmers across India",
  "Zero artificial preservatives or additives — ever",
  "Traditional recipes preserved for generations",
  "Export-quality packaging & hygienic standards",
  "Fair prices that truly support farming communities",
];

const milestones = [
  { year: "2018", event: "First batch of banana chips from Kerala" },
  { year: "2020", event: "50+ farmer partnerships across 8 states" },
  { year: "2022", event: "FSSAI certification & export quality approval" },
  { year: "2024", event: "1200+ happy families & counting" },
];

export default function About() {
  return (
    <section
      id="about"
      data-testid="about-section"
      className="section-pad overflow-hidden"
      style={{ background: "linear-gradient(145deg, #0a1f10 0%, #1B4332 35%, #2d6a4f 65%, #1a3a28 100%)" }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 lg:gap-20 items-center">
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="relative"
            data-testid="about-illustration"
          >
            <div className="relative rounded-[2.5rem] overflow-hidden border border-white/10" style={{ height: "460px", background: "radial-gradient(ellipse at 30% 70%, rgba(240,192,64,0.15) 0%, transparent 55%), radial-gradient(ellipse at 80% 20%, rgba(139,94,60,0.2) 0%, transparent 45%), linear-gradient(180deg, #0d2818 0%, #1B4332 50%, #2d6a4f 100%)" }}>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-8">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-amber-400/30 to-amber-600/10 border-2 border-amber-400/40 flex items-center justify-center shadow-2xl">
                  <span className="text-5xl">🌾</span>
                </div>
                <div className="text-center">
                  <div className="font-serif text-3xl font-bold text-white leading-tight">Farm By Gaavwala</div>
                  <div className="text-amber-400 text-xs mt-1.5 tracking-[0.25em] uppercase font-semibold">
                    Gaavwala Ki Guarantee
                  </div>
                </div>

                <div className="w-full mt-2 space-y-3">
                  {milestones.map((m, i) => (
                    <motion.div
                      key={m.year}
                      initial={{ opacity: 0, x: -20 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.3 + i * 0.12, duration: 0.5 }}
                      className="flex items-center gap-3 bg-white/6 rounded-xl px-4 py-2.5 border border-white/8"
                    >
                      <span className="font-serif font-bold text-amber-400 text-sm w-10 shrink-0">{m.year}</span>
                      <span className="text-white/70 text-xs leading-snug">{m.event}</span>
                    </motion.div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-3 w-full mt-1">
                  {[
                    { icon: "🌿", label: "Natural" },
                    { icon: "🤝", label: "Farmers" },
                    { icon: "✨", label: "Pure" },
                  ].map((item) => (
                    <div key={item.label} className="flex flex-col items-center gap-1.5 bg-white/6 rounded-2xl py-3 border border-white/8">
                      <span className="text-2xl">{item.icon}</span>
                      <span className="text-white/65 text-xs font-medium">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5, duration: 0.5 }}
              className="absolute -bottom-5 -right-5 bg-white rounded-2xl shadow-2xl p-4 flex items-center gap-3"
            >
              <div className="text-3xl">🏆</div>
              <div>
                <div className="font-bold text-green-900 text-sm">Export Quality</div>
                <div className="text-xs text-amber-600 font-medium">FSSAI Certified</div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.6, duration: 0.5 }}
              className="absolute -top-5 -left-5 bg-amber-500 rounded-2xl shadow-2xl p-4 text-white"
            >
              <div className="font-bold text-3xl font-serif">50+</div>
              <div className="text-xs opacity-85 font-medium">Farmer Partners</div>
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            data-testid="about-content"
          >
            <span className="inline-flex items-center gap-2 text-amber-400 text-sm font-semibold tracking-widest uppercase">
              <span className="w-6 h-px bg-amber-400 inline-block" />
              Our Story
            </span>
            <h2 className="font-serif text-4xl md:text-5xl font-bold text-white mt-4 mb-6 leading-[1.1]">
              Rooted in Soil,
              <br />
              <span className="italic text-amber-400">Built with Purpose</span>
            </h2>
            <p className="text-white/70 text-base leading-relaxed mb-5">
              Farm By Gaavwala was born from a simple belief — that the best food in the world is already growing in Indian farms, tended by hands that have known these fields for generations. We just help it reach your table.
            </p>
            <p className="text-white/70 text-base leading-relaxed mb-8">
              Our name means <em className="text-amber-300 not-italic font-medium">"one who belongs to the village."</em> We partner directly with small farmers, using traditional methods passed down through centuries — no shortcuts, no compromises, no artificial ingredients.
            </p>

            <ul className="space-y-3 mb-10" data-testid="about-values">
              {values.map((val, i) => (
                <motion.li
                  key={val}
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08, duration: 0.4 }}
                  className="flex items-start gap-3"
                >
                  <CheckCircle2 className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" />
                  <span className="text-white/75 text-sm leading-relaxed">{val}</span>
                </motion.li>
              ))}
            </ul>

            <a
              href="#contact"
              className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-white font-semibold px-8 py-4 rounded-full transition-all duration-200 hover:scale-105 active:scale-95 shadow-lg shadow-amber-900/30 group"
              data-testid="about-cta"
            >
              Get in Touch with Us
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
