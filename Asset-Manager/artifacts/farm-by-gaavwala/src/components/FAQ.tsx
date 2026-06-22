import { motion } from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    q: "Where do your products come from?",
    a: "All our products are sourced directly from our network of 50+ partner farmers spread across India — Kerala for banana chips, Rajasthan for spices, Kashmir for dry fruits, and Andhra Pradesh for pickles. We visit every farm personally and build long-term relationships with our farmers.",
  },
  {
    q: "Are your products free from preservatives and artificial ingredients?",
    a: "Absolutely. We use zero artificial preservatives, colours, or flavours across our entire range. Our products stay fresh through traditional methods like sun-drying, cold-pressing, and natural salt curing — the same techniques Indian households have used for centuries.",
  },
  {
    q: "How fresh are the products when they arrive?",
    a: "We process in small, frequent batches to ensure maximum freshness. Most products have a shelf life of 3–12 months depending on the category, and we ship within 48 hours of your order. You'll always receive products with at least 60% of their shelf life remaining.",
  },
  {
    q: "Do you offer bulk or wholesale orders?",
    a: "Yes! We work with retailers, gift hamper businesses, corporate gifting teams, and restaurants. Bulk discounts start at orders of ₹5,000 and above. Contact us via WhatsApp or the inquiry form and our team will get back to you within 24 hours.",
  },
  {
    q: "What is your return and refund policy?",
    a: "If you receive a damaged or incorrect product, we'll replace it or issue a full refund — no questions asked. Simply contact us within 7 days of delivery with a photo of the product. We take quality seriously and stand behind every package we send.",
  },
  {
    q: "Do you ship outside India?",
    a: "Currently we ship across all major cities and towns in India via our courier partners. International shipping to select countries (USA, UAE, UK, Canada, Singapore) is available for dry, non-perishable products. Contact us for shipping rates and timelines.",
  },
  {
    q: "How do I track my order?",
    a: "Once your order is dispatched, you'll receive an SMS and email with a tracking link. We partner with reputable logistics providers like DTDC, Blue Dart, and Delhivery. Most metro city orders arrive within 3–4 business days; other areas within 5–7 days.",
  },
  {
    q: "Are your products suitable for children and elderly?",
    a: "Yes — because we use no artificial additives, our products are suitable for all age groups. Our organic ghee and dry fruits are especially popular with families with young children and senior members. Please check individual product pages for allergen information.",
  },
];

export default function FAQ() {
  return (
    <section
      id="faq"
      data-testid="faq-section"
      className="section-pad bg-background"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-14"
        >
          <span className="inline-flex items-center gap-2 text-amber-600 text-sm font-semibold tracking-widest uppercase">
            <span className="w-8 h-px bg-amber-400 inline-block" />
            Got Questions?
            <span className="w-8 h-px bg-amber-400 inline-block" />
          </span>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-green-900 mt-3 mb-4">
            Frequently Asked
          </h2>
          <p className="text-stone-500 max-w-lg mx-auto leading-relaxed">
            Everything you need to know about our products, delivery, and sourcing practices.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.15 }}
          data-testid="faq-accordion"
        >
          <Accordion type="single" collapsible className="space-y-3">
            {faqs.map((faq, idx) => (
              <AccordionItem
                key={idx}
                value={`item-${idx}`}
                className="border border-stone-200 rounded-2xl px-5 bg-white shadow-sm overflow-hidden data-[state=open]:border-amber-300 data-[state=open]:shadow-md transition-all duration-200"
                data-testid={`faq-item-${idx}`}
              >
                <AccordionTrigger className="text-left font-bold text-green-900 text-sm md:text-base py-5 hover:no-underline hover:text-amber-700 transition-colors [&>svg]:text-amber-500">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="text-stone-500 text-sm leading-relaxed pb-5">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="mt-10 text-center rounded-3xl overflow-hidden"
          style={{ background: "linear-gradient(135deg, #1B4332 0%, #2d6a4f 50%, #1B4332 100%)" }}
          data-testid="faq-contact-cta"
        >
          <div className="px-8 py-10">
            <div className="text-3xl mb-3">💬</div>
            <p className="text-white font-bold text-lg mb-1">Still have questions?</p>
            <p className="text-white/60 text-sm mb-6">
              We're happy to help — reach out via WhatsApp or the contact form below.
            </p>
            <a
              href="#contact"
              className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-white font-semibold px-8 py-3.5 rounded-full text-sm transition-all hover:scale-105 active:scale-95 shadow-lg shadow-black/20"
            >
              Contact Us
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
