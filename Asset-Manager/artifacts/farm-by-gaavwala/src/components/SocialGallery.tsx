import { motion } from "framer-motion";
import { Instagram, ExternalLink } from "lucide-react";

const gallery = [
  { id: 1, label: "Banana plantation at sunrise", gradient: "from-yellow-200 via-amber-300 to-orange-400", emoji: "🌅", size: "col-span-2 row-span-2" },
  { id: 2, label: "Freshly packed spice jars", gradient: "from-red-300 via-orange-400 to-red-500", emoji: "🌶️", size: "" },
  { id: 3, label: "Farmer harvesting turmeric", gradient: "from-yellow-300 via-amber-400 to-green-500", emoji: "🌾", size: "" },
  { id: 4, label: "Traditional pickle-making", gradient: "from-lime-300 via-green-400 to-emerald-600", emoji: "🫙", size: "" },
  { id: 5, label: "Premium dry fruit arrangement", gradient: "from-amber-300 via-yellow-400 to-orange-500", emoji: "🥜", size: "" },
  { id: 6, label: "Village morning farm life", gradient: "from-emerald-300 via-teal-400 to-green-600", emoji: "🌿", size: "" },
];

export default function SocialGallery() {
  return (
    <section
      id="gallery"
      data-testid="gallery-section"
      className="section-pad bg-background"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <span className="inline-flex items-center gap-2 text-pink-500 text-sm font-semibold tracking-widest uppercase">
            <Instagram className="w-4 h-4" />
            @farmbygaavwala
          </span>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-green-900 mt-3 mb-4">
            Our Farm Life
          </h2>
          <p className="text-stone-500 max-w-lg mx-auto leading-relaxed">
            Follow our journey from field to shelf — every crop, every harvest, every batch of goodness made with love.
          </p>
        </motion.div>

        <div
          className="grid grid-cols-3 grid-rows-2 gap-3 md:gap-4"
          style={{ gridAutoRows: "200px" }}
          data-testid="gallery-grid"
        >
          {gallery.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, scale: 0.93 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: idx * 0.07 }}
              whileHover={{ scale: 1.02 }}
              className={`relative group rounded-2xl md:rounded-3xl overflow-hidden cursor-pointer bg-gradient-to-br ${item.gradient} ${item.size}`}
              data-testid={`gallery-item-${item.id}`}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <span
                  className="opacity-75 group-hover:opacity-90 group-hover:scale-110 transition-all duration-300 select-none"
                  style={{ fontSize: idx === 0 ? "6rem" : "3.5rem" }}
                >
                  {item.emoji}
                </span>
              </div>

              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-all duration-300" />

              <div className="absolute bottom-0 left-0 right-0 p-4 translate-y-2 group-hover:translate-y-0 opacity-0 group-hover:opacity-100 transition-all duration-300">
                <p className="text-white font-semibold text-sm leading-tight">{item.label}</p>
              </div>

              <div className="absolute top-3 right-3 w-8 h-8 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <ExternalLink className="w-3.5 h-3.5 text-white" />
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="text-center mt-10"
        >
          <a
            href="#contact"
            data-testid="gallery-follow-cta"
            className="inline-flex items-center gap-2.5 bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold px-8 py-4 rounded-full hover:scale-105 active:scale-95 transition-transform duration-200 shadow-lg shadow-pink-900/20"
          >
            <Instagram className="w-4.5 h-4.5" />
            Follow Us on Instagram
          </a>
        </motion.div>
      </div>
    </section>
  );
}
